import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Link2Off, Loader2 } from 'lucide-react';
import { auth, logoutUser, signInWithGoogle } from './lib/firebase';
import {
  ensureUserProfile,
  subscribeFolders,
  subscribeNotebooks,
  updateUserPreferences,
} from './lib/notebookService';
import {
  resolveShareLink,
  subscribeSharedWithMe,
  subscribeSingleNotebook,
} from './lib/sharingService';
import { subscribeTasks } from './lib/taskService';
import { translations } from './i18n/translations';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SignInScreen } from './components/SignInScreen';
import { LibraryView } from './components/LibraryView';
import { NotebookEditor } from './components/NotebookEditor';
import { OfflineBanner } from './components/OfflineBanner';
import type {
  AccessRole,
  CollaborationRecord,
  FolderItem,
  LanguageCode,
  NotebookItem,
  ShareLinkRecord,
  TaskItem,
  ThemeMode,
} from './types/notebook';

const THEME_STORAGE_KEY = 'kertas-theme';
const LANG_STORAGE_KEY = 'kertas-lang';

function getInitialTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // ignore storage restriction
  }
  return 'light';
}

function getInitialLanguage(): LanguageCode {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'id' || saved === 'en') return saved;
  } catch {
    // ignore
  }
  return 'id';
}

function getShareTokenFromUrl(): string {
  try {
    const params = new URLSearchParams(window.location.search);
    return (params.get('share') || '').trim();
  } catch {
    return '';
  }
}

function clearShareTokenFromUrl() {
  try {
    const url = new URL(window.location.href);
    url.searchParams.delete('share');
    window.history.replaceState({}, '', url.pathname + url.search + url.hash);
  } catch {
    // ignore
  }
}

interface ActiveSharedTarget {
  ownerId: string;
  notebookId: string;
  viaLink: boolean;
  linkRecord?: ShareLinkRecord;
  collabRecord?: CollaborationRecord;
}

function KertasApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme);
  const [language, setLanguage] = useState<LanguageCode>(getInitialLanguage);

  const [folders, setFolders] = useState<FolderItem[]>([]);
  const [notebooks, setNotebooks] = useState<NotebookItem[]>([]);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [sharedCollaborations, setSharedCollaborations] = useState<CollaborationRecord[]>([]);
  const [loadingLibrary, setLoadingLibrary] = useState(false);

  // Owned notebook selection
  const [activeNotebookId, setActiveNotebookId] = useState<string | null>(null);
  const [openedNotebookFallback, setOpenedNotebookFallback] = useState<NotebookItem | null>(null);

  // Shared / Link notebook session
  const [shareTokenParam, setShareTokenParam] = useState<string>(getShareTokenFromUrl);
  const [resolvingLink, setResolvingLink] = useState<boolean>(() => Boolean(getShareTokenFromUrl()));
  const [shareLinkUnavailable, setShareLinkUnavailable] = useState(false);
  const [sharedTarget, setSharedTarget] = useState<ActiveSharedTarget | null>(null);
  const [liveSharedNotebook, setLiveSharedNotebook] = useState<NotebookItem | null>(null);

  const t = translations[language];

  // Sync Tailwind v4 .dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = language;
    try {
      localStorage.setItem(LANG_STORAGE_KEY, language);
    } catch {
      // ignore
    }
  }, [language]);

  // Auth Readiness Gate
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);

      if (firebaseUser) {
        try {
          const profile = await ensureUserProfile(firebaseUser, theme, language);
          if (profile.theme === 'dark' || profile.theme === 'light') {
            setTheme(profile.theme);
          }
          if (profile.language === 'id' || profile.language === 'en') {
            setLanguage(profile.language);
          }
        } catch (err) {
          console.error('Profile sync failed:', err);
        }
      } else {
        setFolders([]);
        setNotebooks([]);
        setTasks([]);
        setSharedCollaborations([]);
        setActiveNotebookId(null);
        setOpenedNotebookFallback(null);
        // Keep sharedTarget if opened via public share link!
        setSharedTarget((prev) => (prev?.viaLink ? prev : null));
      }
    });
    return unsub;
  }, []);

  // Resolve ?share=<token> link immediately (works even without Google login!)
  useEffect(() => {
    if (!shareTokenParam) {
      setResolvingLink(false);
      setShareLinkUnavailable(false);
      return;
    }

    let cancelled = false;
    setResolvingLink(true);
    setShareLinkUnavailable(false);

    void resolveShareLink(shareTokenParam)
      .then((record) => {
        if (cancelled) return;
        if (!record) {
          setShareLinkUnavailable(true);
          setSharedTarget(null);
        } else {
          setSharedTarget({
            ownerId: record.ownerId,
            notebookId: record.notebookId,
            viaLink: true,
            linkRecord: record,
          });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setShareLinkUnavailable(true);
          setSharedTarget(null);
        }
      })
      .finally(() => {
        if (!cancelled) setResolvingLink(false);
      });

    return () => {
      cancelled = true;
    };
  }, [shareTokenParam]);

  // Subscribe to owned folders, owned notebooks, and shared-with-me collaborations
  const uid = user?.uid;
  const userEmail = user?.email || '';
  useEffect(() => {
    if (!authReady || !uid) return;
    setLoadingLibrary(true);
    let foldersLoaded = false;
    let notebooksLoaded = false;
    const maybeStopLoading = () => {
      if (foldersLoaded && notebooksLoaded) setLoadingLibrary(false);
    };

    const unsubFolders = subscribeFolders(uid, (items) => {
      setFolders(items);
      foldersLoaded = true;
      maybeStopLoading();
    });
    const unsubNotebooks = subscribeNotebooks(uid, (items) => {
      setNotebooks(items);
      notebooksLoaded = true;
      maybeStopLoading();
    });
    const unsubTasks = subscribeTasks(uid, (items) => {
      setTasks(items);
    });
    const unsubShared = userEmail
      ? subscribeSharedWithMe(userEmail, (items) => {
          setSharedCollaborations(items);
        })
      : () => {};

    return () => {
      unsubFolders();
      unsubNotebooks();
      unsubTasks();
      unsubShared();
    };
  }, [authReady, uid, userEmail]);

  // Subscribe live to an active shared / link notebook document
  useEffect(() => {
    if (!sharedTarget) {
      setLiveSharedNotebook(null);
      return;
    }
    const unsub = subscribeSingleNotebook(
      sharedTarget.ownerId,
      sharedTarget.notebookId,
      (nb) => {
        if (!nb) {
          setLiveSharedNotebook(null);
          if (sharedTarget.viaLink) setShareLinkUnavailable(true);
        } else {
          setLiveSharedNotebook(nb);
        }
      },
      () => {
        // Permission revoked or link turned off in real time
        setLiveSharedNotebook(null);
        setShareLinkUnavailable(true);
      },
    );
    return () => unsub();
  }, [sharedTarget]);

  const handleToggleTheme = () => {
    const next: ThemeMode = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    if (user) {
      void updateUserPreferences(user.uid, next, language);
    }
  };

  const handleToggleLanguage = () => {
    const next: LanguageCode = language === 'id' ? 'en' : 'id';
    setLanguage(next);
    if (user) {
      void updateUserPreferences(user.uid, theme, next);
    }
  };

  const handleSignOut = async () => {
    setActiveNotebookId(null);
    setOpenedNotebookFallback(null);
    setSharedTarget(null);
    setShareTokenParam('');
    clearShareTokenFromUrl();
    await logoutUser();
  };

  const handleExitSharedSession = () => {
    setSharedTarget(null);
    setLiveSharedNotebook(null);
    setShareLinkUnavailable(false);
    if (shareTokenParam) {
      setShareTokenParam('');
      clearShareTokenFromUrl();
    }
  };

  const handleRequestSignIn = async () => {
    try {
      await signInWithGoogle();
    } catch {
      // user cancelled popup
    }
  };

  // Compute live accessRole & sign-in-to-edit prompt for shared sessions
  const sharedAccessInfo = useMemo<{
    role: AccessRole;
    canSignInToEdit: boolean;
  }>(() => {
    if (!sharedTarget || !liveSharedNotebook) {
      return { role: 'viewer', canSignInToEdit: false };
    }
    if (user && user.uid === liveSharedNotebook.ownerId) {
      return { role: 'owner', canSignInToEdit: false };
    }

    // Check account-based collaboration grant first
    const liveCollab = sharedCollaborations.find(
      (c) =>
        c.ownerId === liveSharedNotebook.ownerId && c.notebookId === liveSharedNotebook.id,
    );
    const linkPerm = liveSharedNotebook.linkAccess || 'off';

    if (user) {
      if (liveCollab?.role === 'editor' || (sharedTarget.viaLink && linkPerm === 'editor')) {
        return { role: 'editor', canSignInToEdit: false };
      }
      return { role: 'viewer', canSignInToEdit: false };
    }

    // Unauthenticated guest viewing via link: View-Only without login, sign-in prompt if link allows edit
    return {
      role: 'viewer',
      canSignInToEdit: Boolean(sharedTarget.viaLink && linkPerm === 'editor'),
    };
  }, [sharedTarget, liveSharedNotebook, user, sharedCollaborations]);

  const activeOwnedNotebook = activeNotebookId
    ? notebooks.find((n) => n.id === activeNotebookId) ||
      (openedNotebookFallback?.id === activeNotebookId ? openedNotebookFallback : null)
    : null;

  if (!authReady || resolvingLink) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F6F4EF] dark:bg-[#141413]">
        <Loader2 className="w-6 h-6 animate-spin text-[#1F4E46] dark:text-[#52A696]" />
      </div>
    );
  }

  // Unavailable / Revoked Share Link View
  if (shareLinkUnavailable) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-[#F6F4EF] dark:bg-[#141413] text-[#1E1D1A] dark:text-[#F2EFE9]">
        <div className="w-full max-w-md rounded-2xl border border-[#E4E0D6] dark:border-[#2E2C28] bg-[#FDFCF9] dark:bg-[#1E1D1B] p-8 text-center space-y-4 shadow-lg">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-[#EFEBE2] dark:bg-[#2A2825] flex items-center justify-center text-[#666258] dark:text-[#A09B90]">
            <Link2Off className="w-5 h-5" />
          </div>
          <h1 className="font-display text-xl font-semibold">{t.shareLinkNotFoundTitle}</h1>
          <p className="text-sm text-[#666258] dark:text-[#A09B90] leading-relaxed">
            {t.shareLinkNotFoundDesc}
          </p>
          <button
            type="button"
            onClick={handleExitSharedSession}
            className="min-h-[44px] px-5 rounded-xl bg-[#1F4E46] dark:bg-[#52A696] text-[#F6F4EF] dark:text-[#121917] text-sm font-semibold hover:opacity-92 transition-opacity"
          >
            {t.backHomeBtn}
          </button>
        </div>
        <OfflineBanner t={t} />
      </div>
    );
  }

  // Shared or Link-Opened Notebook Session (works for guests on View-Only links!)
  if (sharedTarget) {
    if (!liveSharedNotebook) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F6F4EF] dark:bg-[#141413]">
          <Loader2 className="w-6 h-6 animate-spin text-[#1F4E46] dark:text-[#52A696]" />
        </div>
      );
    }

    return (
      <>
        <NotebookEditor
          user={user}
          notebook={liveSharedNotebook}
          accessRole={sharedAccessInfo.role}
          canSignInToEdit={sharedAccessInfo.canSignInToEdit}
          theme={theme}
          language={language}
          t={t}
          onToggleTheme={handleToggleTheme}
          onBack={handleExitSharedSession}
          onRequestSignIn={handleRequestSignIn}
        />
        <OfflineBanner t={t} />
      </>
    );
  }

  if (!user) {
    return (
      <>
        <SignInScreen
          t={t}
          theme={theme}
          language={language}
          onToggleTheme={handleToggleTheme}
          onToggleLanguage={handleToggleLanguage}
        />
        <OfflineBanner t={t} />
      </>
    );
  }

  if (activeOwnedNotebook) {
    return (
      <>
        <NotebookEditor
          user={user}
          notebook={activeOwnedNotebook}
          accessRole="owner"
          theme={theme}
          language={language}
          t={t}
          onToggleTheme={handleToggleTheme}
          onBack={() => {
            setActiveNotebookId(null);
            setOpenedNotebookFallback(null);
          }}
        />
        <OfflineBanner t={t} />
      </>
    );
  }

  return (
    <>
      <LibraryView
        user={user}
        folders={folders}
        notebooks={notebooks}
        tasks={tasks}
        sharedCollaborations={sharedCollaborations}
        loading={loadingLibrary}
        theme={theme}
        language={language}
        t={t}
        onToggleTheme={handleToggleTheme}
        onToggleLanguage={handleToggleLanguage}
        onSignOut={() => void handleSignOut()}
        onOpenNotebook={(nb) => {
          setOpenedNotebookFallback(nb);
          setActiveNotebookId(nb.id);
        }}
        onOpenSharedNotebook={(collab) => {
          setSharedTarget({
            ownerId: collab.ownerId,
            notebookId: collab.notebookId,
            viaLink: false,
            collabRecord: collab,
          });
        }}
      />
      <OfflineBanner t={t} />
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <KertasApp />
    </ErrorBoundary>
  );
}
