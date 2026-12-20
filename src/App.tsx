import { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Loader2 } from 'lucide-react';
import { auth, logoutUser } from './lib/firebase';
import {
  ensureUserProfile,
  subscribeFolders,
  subscribeNotebooks,
  updateUserPreferences,
} from './lib/notebookService';
import { translations } from './i18n/translations';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SignInScreen } from './components/SignInScreen';
import { LibraryView } from './components/LibraryView';
import { NotebookEditor } from './components/NotebookEditor';
import { OfflineBanner } from './components/OfflineBanner';
import type {
  FolderItem,
  LanguageCode,
  NotebookItem,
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

function KertasApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme);
  const [language, setLanguage] = useState<LanguageCode>(getInitialLanguage);

  const [folders, setFolders] = useState<FolderItem[]>([]);
  const [notebooks, setNotebooks] = useState<NotebookItem[]>([]);
  const [loadingLibrary, setLoadingLibrary] = useState(false);
  const [activeNotebookId, setActiveNotebookId] = useState<string | null>(null);
  const [openedNotebookFallback, setOpenedNotebookFallback] = useState<NotebookItem | null>(null);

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
        setActiveNotebookId(null);
        setOpenedNotebookFallback(null);
      }
    });
    return unsub;
  }, []);

  // Subscribe to folders & notebooks only after auth is ready and user is signed in
  const uid = user?.uid;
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

    return () => {
      unsubFolders();
      unsubNotebooks();
    };
  }, [authReady, uid]);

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
    await logoutUser();
  };

  const activeNotebook = activeNotebookId
    ? notebooks.find((n) => n.id === activeNotebookId) ||
      (openedNotebookFallback?.id === activeNotebookId ? openedNotebookFallback : null)
    : null;

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F6F4EF] dark:bg-[#141413]">
        <Loader2 className="w-6 h-6 animate-spin text-[#1F4E46] dark:text-[#52A696]" />
      </div>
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

  if (activeNotebook) {
    return (
      <>
        <NotebookEditor
          user={user}
          notebook={activeNotebook}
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
