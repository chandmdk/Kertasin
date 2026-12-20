import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  CalendarClock,
  FileText,
  FileUp,
  Folder,
  FolderPlus,
  Globe,
  LogOut,
  Moon,
  Plus,
  Search,
  Star,
  Sun,
  Trash2,
  Edit3,
  ChevronRight,
  Users,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { NotebookCoverCard } from './NotebookCoverCard';
import { CreateNotebookModal } from './CreateNotebookModal';
import { CreateFolderModal } from './CreateFolderModal';
import { ImportPdfModal } from './ImportPdfModal';
import { ShareNotebookModal } from './ShareNotebookModal';
import { TimelineView } from './TimelineView';
import { ConfirmDialog } from './ConfirmDialog';
import { PWAInstallButton } from './PWAInstallButton';
import {
  createFolder,
  createNotebook,
  deleteFolder,
  deleteNotebook,
  toggleNotebookFavorite,
  updateFolder,
  updateNotebookDetails,
} from '../lib/notebookService';
import { removeCollaborator } from '../lib/sharingService';
import {
  createTask,
  deleteTask,
  toggleTaskCompleted,
  updateTask,
  type TaskFormInput,
} from '../lib/taskService';
import type { Translations } from '../i18n/translations';
import {
  COVER_PRESETS,
  type CollaborationRecord,
  type FolderItem,
  type LanguageCode,
  type NotebookItem,
  type TaskItem,
  type ThemeMode,
} from '../types/notebook';

type NavSection = 'all' | 'timeline' | 'folders' | 'shared' | 'favorites' | 'search';

interface Props {
  user: User;
  folders: FolderItem[];
  notebooks: NotebookItem[];
  tasks: TaskItem[];
  sharedCollaborations: CollaborationRecord[];
  loading: boolean;
  theme: ThemeMode;
  language: LanguageCode;
  t: Translations;
  onToggleTheme: () => void;
  onToggleLanguage: () => void;
  onSignOut: () => void;
  onOpenNotebook: (notebook: NotebookItem) => void;
  onOpenSharedNotebook: (collab: CollaborationRecord) => void;
}

export const LibraryView: React.FC<Props> = ({
  user,
  folders,
  notebooks,
  tasks,
  sharedCollaborations,
  loading,
  theme,
  language,
  t,
  onToggleTheme,
  onToggleLanguage,
  onSignOut,
  onOpenNotebook,
  onOpenSharedNotebook,
}) => {
  const [section, setSection] = useState<NavSection>('all');
  const [activeFolderId, setActiveFolderId] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'updated' | 'title'>('updated');

  const [notebookModalOpen, setNotebookModalOpen] = useState(false);
  const [editingNotebook, setEditingNotebook] = useState<NotebookItem | null>(null);
  const [sharingNotebook, setSharingNotebook] = useState<NotebookItem | null>(null);

  const [folderModalOpen, setFolderModalOpen] = useState(false);
  const [editingFolder, setEditingFolder] = useState<FolderItem | null>(null);

  const [pendingDeleteNotebook, setPendingDeleteNotebook] = useState<NotebookItem | null>(null);
  const [pendingDeleteFolder, setPendingDeleteFolder] = useState<FolderItem | null>(null);
  const [pendingLeaveCollab, setPendingLeaveCollab] = useState<CollaborationRecord | null>(null);

  const [importModalOpen, setImportModalOpen] = useState(false);
  const [toastNotice, setToastNotice] = useState('');

  const showToast = (msg: string) => {
    setToastNotice(msg);
    setTimeout(() => {
      setToastNotice((prev) => (prev === msg ? '' : prev));
    }, 2400);
  };

  const activeFolder = useMemo(
    () => folders.find((f) => f.id === activeFolderId) || null,
    [folders, activeFolderId],
  );

  const folderCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const nb of notebooks) {
      if (nb.folderId) {
        map[nb.folderId] = (map[nb.folderId] || 0) + 1;
      }
    }
    return map;
  }, [notebooks]);

  const filteredNotebooks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = [...notebooks];

    if (section === 'favorites') {
      list = list.filter((nb) => nb.isFavorite);
    } else if (activeFolderId && section !== 'search') {
      list = list.filter((nb) => nb.folderId === activeFolderId);
    }

    if (q) {
      list = list.filter((nb) => {
        const folderName = folders.find((f) => f.id === nb.folderId)?.name.toLowerCase() || '';
        return (
          nb.title.toLowerCase().includes(q) ||
          folderName.includes(q) ||
          (nb.searchPreview || '').toLowerCase().includes(q)
        );
      });
    }

    if (sortBy === 'title') {
      list.sort((a, b) => a.title.localeCompare(b.title));
    }

    return list;
  }, [notebooks, folders, section, activeFolderId, searchQuery, sortBy]);

  const handleSaveNotebook = async (data: {
    title: string;
    folderId: string;
    coverStyle: string;
    coverColor: string;
    coverPattern: NotebookItem['coverPattern'];
    defaultTemplate: NotebookItem['defaultTemplate'];
    defaultPaperColor: NotebookItem['defaultPaperColor'];
  }) => {
    if (editingNotebook) {
      await updateNotebookDetails(user.uid, editingNotebook.id, data);
    } else {
      const created = await createNotebook(user.uid, data);
      onOpenNotebook(created);
    }
  };

  const handleSaveFolder = async (data: { name: string; color: string }) => {
    if (editingFolder) {
      await updateFolder(user.uid, editingFolder.id, {
        name: data.name,
        color: data.color,
        parentId: editingFolder.parentId,
      });
    } else {
      await createFolder(user.uid, data.name, data.color, '');
    }
  };

  const filteredShared = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = [...sharedCollaborations];
    if (q) {
      list = list.filter(
        (c) =>
          c.notebookTitle.toLowerCase().includes(q) ||
          c.ownerName.toLowerCase().includes(q),
      );
    }
    if (sortBy === 'title') {
      list.sort((a, b) => a.notebookTitle.localeCompare(b.notebookTitle));
    }
    return list;
  }, [sharedCollaborations, searchQuery, sortBy]);

  const activeTasksCount = useMemo(
    () => tasks.filter((tk) => !tk.completed).length,
    [tasks],
  );

  const handleCreateTask = async (input: TaskFormInput) => {
    await createTask(user.uid, input);
    showToast(t.taskAddedNotice);
  };

  const handleUpdateTask = async (taskId: string, input: TaskFormInput) => {
    await updateTask(user.uid, taskId, input);
    showToast(t.taskUpdatedNotice);
  };

  const handleToggleTask = async (task: TaskItem) => {
    const nextDone = !task.completed;
    await toggleTaskCompleted(user.uid, task.id, nextDone);
    showToast(nextDone ? t.taskCompletedNotice : t.taskReopenedNotice);
  };

  const handleDeleteTask = async (task: TaskItem) => {
    await deleteTask(user.uid, task.id);
    showToast(t.taskDeletedNotice);
  };

  const currentHeading = useMemo(() => {
    if (section === 'timeline') return t.timelineTitle;
    if (section === 'shared') return t.navShared;
    if (section === 'favorites') return t.navFavorites;
    if (section === 'search') return t.navSearch;
    if (section === 'folders' && !activeFolder) return t.navFolders;
    if (activeFolder) return activeFolder.name;
    return t.rootLibrary;
  }, [section, activeFolder, t]);

  return (
    <div className="min-h-screen flex bg-[#F6F4EF] dark:bg-[#141413] text-[#1E1D1A] dark:text-[#F2EFE9]">

      {/* Desktop / Tablet / iPad Sidebar */}
      <aside className="hidden md:flex md:w-64 lg:w-68 shrink-0 flex-col border-r border-[#E4E0D6] dark:border-[#262522] bg-[#FDFCF9] dark:bg-[#1A1917]">
        <div className="h-16 px-6 flex items-center justify-between border-b border-[#EAE6DC] dark:border-[#262522]">
          <span className="font-display text-xl font-semibold tracking-tight whitespace-nowrap">
            {t.appName}
          </span>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => {
                setSection('all');
                setActiveFolderId('');
              }}
              className={`w-full min-h-[42px] px-3 rounded-xl flex items-center justify-between text-sm font-medium transition-colors ${
                section === 'all' && !activeFolderId
                  ? 'bg-[#1F4E46]/10 dark:bg-[#52A696]/15 text-[#1F4E46] dark:text-[#78C7B8]'
                  : 'text-[#4D4941] dark:text-[#B5B0A4] hover:bg-[#F2EFE8] dark:hover:bg-[#242320]'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <BookOpen className="w-4 h-4 shrink-0" />
                <span className="truncate">{t.navAllDocs}</span>
              </span>
              <span className="font-mono-num text-xs opacity-70">{notebooks.length}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSection('timeline');
                setActiveFolderId('');
              }}
              className={`w-full min-h-[42px] px-3 rounded-xl flex items-center justify-between text-sm font-medium transition-colors ${
                section === 'timeline'
                  ? 'bg-[#1F4E46]/10 dark:bg-[#52A696]/15 text-[#1F4E46] dark:text-[#78C7B8]'
                  : 'text-[#4D4941] dark:text-[#B5B0A4] hover:bg-[#F2EFE8] dark:hover:bg-[#242320]'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <CalendarClock className="w-4 h-4 shrink-0" />
                <span className="truncate">{t.navTimeline}</span>
              </span>
              <span className="font-mono-num text-xs opacity-70">{activeTasksCount}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSection('shared');
                setActiveFolderId('');
              }}
              className={`w-full min-h-[42px] px-3 rounded-xl flex items-center justify-between text-sm font-medium transition-colors ${
                section === 'shared'
                  ? 'bg-[#1F4E46]/10 dark:bg-[#52A696]/15 text-[#1F4E46] dark:text-[#78C7B8]'
                  : 'text-[#4D4941] dark:text-[#B5B0A4] hover:bg-[#F2EFE8] dark:hover:bg-[#242320]'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Users className="w-4 h-4 shrink-0" />
                <span className="truncate">{t.navShared}</span>
              </span>
              <span className="font-mono-num text-xs opacity-70">
                {sharedCollaborations.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSection('favorites');
                setActiveFolderId('');
              }}
              className={`w-full min-h-[42px] px-3 rounded-xl flex items-center justify-between text-sm font-medium transition-colors ${
                section === 'favorites'
                  ? 'bg-[#1F4E46]/10 dark:bg-[#52A696]/15 text-[#1F4E46] dark:text-[#78C7B8]'
                  : 'text-[#4D4941] dark:text-[#B5B0A4] hover:bg-[#F2EFE8] dark:hover:bg-[#242320]'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Star className="w-4 h-4 shrink-0" />
                <span className="truncate">{t.navFavorites}</span>
              </span>
              <span className="font-mono-num text-xs opacity-70">
                {notebooks.filter((n) => n.isFavorite).length}
              </span>
            </button>
          </div>

          {/* Folders section */}
          <div>
            <div className="px-3 mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-[#787368] dark:text-[#918C81]">
                {t.navFolders}
              </span>
              <button
                type="button"
                onClick={() => {
                  setEditingFolder(null);
                  setFolderModalOpen(true);
                }}
                aria-label={t.newFolder}
                className="min-h-[32px] min-w-[32px] -mr-1.5 flex items-center justify-center rounded-lg text-[#5A564D] dark:text-[#A09B90] hover:bg-[#EFEBE2] dark:hover:bg-[#2A2825]"
              >
                <FolderPlus className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-0.5">
              {folders.map((folder) => {
                const active =
                  activeFolderId === folder.id &&
                  section !== 'favorites' &&
                  section !== 'shared' &&
                  section !== 'timeline';
                return (
                  <div
                    key={folder.id}
                    className={`group flex items-center rounded-xl transition-colors ${
                      active
                        ? 'bg-[#1F4E46]/10 dark:bg-[#52A696]/15 text-[#1F4E46] dark:text-[#78C7B8]'
                        : 'text-[#4D4941] dark:text-[#B5B0A4] hover:bg-[#F2EFE8] dark:hover:bg-[#242320]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSection('all');
                        setActiveFolderId(folder.id);
                      }}
                      className="flex-1 min-h-[40px] px-3 flex items-center gap-2.5 text-sm font-medium min-w-0 text-left"
                    >
                      <Folder
                        className="w-4 h-4 shrink-0"
                        style={{ color: folder.color }}
                      />
                      <span className="truncate">{folder.name}</span>
                    </button>
                    <span className="font-mono-num text-xs opacity-60 pr-2 group-hover:hidden">
                      {folderCounts[folder.id] || 0}
                    </span>
                    <div className="hidden group-hover:flex items-center pr-1.5 gap-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingFolder(folder);
                          setFolderModalOpen(true);
                        }}
                        aria-label={t.rename}
                        className="p-1.5 rounded-md hover:bg-black/8 dark:hover:bg-white/10"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDeleteFolder(folder)}
                        aria-label={t.delete}
                        className="p-1.5 rounded-md text-red-700 dark:text-red-400 hover:bg-red-500/10"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </nav>

        {/* Bottom Sidebar Utilities & Account */}
        <div className="p-3 border-t border-[#EAE6DC] dark:border-[#262522] space-y-2.5">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleLanguage}
              className="flex-1 min-h-[38px] px-2.5 rounded-xl border border-[#E4E0D6] dark:border-[#2E2C28] text-xs font-medium text-[#4D4941] dark:text-[#C4BFB4] hover:bg-[#F2EFE8] dark:hover:bg-[#242320] flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{language === 'id' ? 'Indonesia' : 'English'}</span>
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? t.themeLight : t.themeDark}
              className="min-h-[38px] min-w-[38px] rounded-xl border border-[#E4E0D6] dark:border-[#2E2C28] text-[#4D4941] dark:text-[#C4BFB4] hover:bg-[#F2EFE8] dark:hover:bg-[#242320] flex items-center justify-center"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>

          <PWAInstallButton t={t} compact />

          <div className="pt-2 border-t border-[#EAE6DC] dark:border-[#262522] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'User'}
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-full object-cover shrink-0 border border-black/10"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-[#1F4E46] text-white text-xs font-semibold flex items-center justify-center shrink-0">
                  {(user.displayName || user.email || 'U')[0].toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-xs font-semibold truncate text-[#1E1D1A] dark:text-[#F2EFE9]">
                  {user.displayName || user.email}
                </p>
                <p className="text-[11px] text-[#757065] dark:text-[#969186] truncate">
                  {t.syncSynced}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              title={t.signOut}
              aria-label={t.signOut}
              className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-[#666258] dark:text-[#A09B90] hover:bg-[#EFEBE2] dark:hover:bg-[#2A2825] shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Shelf Content */}
      <div className="flex-1 flex flex-col min-w-0 pb-20 md:pb-0">
        {/* Compact Sticky Top Bar (Mobile + Desktop) */}
        <header className="sticky top-0 z-20 h-14 md:h-16 px-4 sm:px-8 border-b border-[#E4E0D6] dark:border-[#262522] bg-[#F6F4EF]/90 dark:bg-[#141413]/90 backdrop-blur-md flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 min-w-0">
            <span className="md:hidden font-display text-lg font-semibold tracking-tight whitespace-nowrap shrink-0">
              {t.appName}
            </span>
            <span className="hidden md:flex items-center gap-1.5 text-sm font-medium text-[#6E6A60] dark:text-[#9E988D] truncate">
              <button
                type="button"
                onClick={() => {
                  setSection('all');
                  setActiveFolderId('');
                }}
                className="hover:text-[#1E1D1A] dark:hover:text-[#F2EFE9] transition-colors whitespace-nowrap"
              >
                {t.rootLibrary}
              </button>
              {activeFolder &&
                section !== 'favorites' &&
                section !== 'shared' &&
                section !== 'timeline' && (
                  <>
                    <ChevronRight className="w-4 h-4 shrink-0 opacity-60" />
                    <span className="text-[#1E1D1A] dark:text-[#F2EFE9] font-semibold truncate">
                      {activeFolder.name}
                    </span>
                  </>
                )}
              {section === 'timeline' && (
                <>
                  <ChevronRight className="w-4 h-4 shrink-0 opacity-60" />
                  <span className="text-[#1E1D1A] dark:text-[#F2EFE9] font-semibold">
                    {t.navTimeline}
                  </span>
                </>
              )}
              {section === 'shared' && (
                <>
                  <ChevronRight className="w-4 h-4 shrink-0 opacity-60" />
                  <span className="text-[#1E1D1A] dark:text-[#F2EFE9] font-semibold">
                    {t.navShared}
                  </span>
                </>
              )}
              {section === 'favorites' && (
                <>
                  <ChevronRight className="w-4 h-4 shrink-0 opacity-60" />
                  <span className="text-[#1E1D1A] dark:text-[#F2EFE9] font-semibold">
                    {t.navFavorites}
                  </span>
                </>
              )}
            </span>
          </div>

          {/* Desktop Search + Primary Actions */}
          <div className="hidden md:flex items-center gap-3 shrink-0">
            <div className="relative w-60 lg:w-72">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#7D786D] dark:text-[#969186]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.searchPlaceholder}
                className="w-full h-10 pl-9 pr-8 rounded-xl border border-[#DDD8CC] dark:border-[#2E2C28] bg-[#FDFCF9] dark:bg-[#1E1D1B] text-xs text-[#1E1D1A] dark:text-[#F2EFE9] placeholder:text-[#8E897E] focus:outline-none focus:border-[#1F4E46] dark:focus:border-[#52A696]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label={t.close}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#7D786D] hover:text-[#1E1D1A] dark:hover:text-[#F2EFE9]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setImportModalOpen(true)}
              className="min-h-[40px] px-3.5 rounded-xl border border-[#D8D2C5] dark:border-[#34322E] bg-[#FDFCF9] dark:bg-[#1E1D1B] text-xs font-semibold text-[#1E1D1A] dark:text-[#F2EFE9] hover:bg-[#EFEBE2] dark:hover:bg-[#2A2825] transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <FileUp className="w-4 h-4 text-[#1F4E46] dark:text-[#52A696]" />
              <span>{t.importPdf}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setEditingNotebook(null);
                setNotebookModalOpen(true);
              }}
              className="min-h-[40px] px-4 rounded-xl bg-[#1F4E46] dark:bg-[#52A696] text-[#F6F4EF] dark:text-[#121917] text-xs font-semibold hover:opacity-92 transition-opacity inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>{t.newNotebook}</span>
            </button>
          </div>

          {/* Mobile Compact Top Utilities */}
          <div className="flex md:hidden items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setSection((prev) => (prev === 'search' ? 'all' : 'search'));
                setActiveFolderId('');
              }}
              className={`min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center transition-colors ${
                section === 'search'
                  ? 'text-[#1F4E46] dark:text-[#52A696] bg-[#1F4E46]/10 dark:bg-[#52A696]/15'
                  : 'text-[#5A564D] dark:text-[#B5B0A4]'
              }`}
              aria-label={t.navSearch}
            >
              <Search className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={onToggleLanguage}
              className="min-h-[44px] min-w-[44px] rounded-xl text-xs font-semibold text-[#5A564D] dark:text-[#B5B0A4] flex items-center justify-center"
              aria-label={t.languageSwitch}
            >
              {language.toUpperCase()}
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              className="min-h-[44px] min-w-[44px] rounded-xl text-[#5A564D] dark:text-[#B5B0A4] flex items-center justify-center"
              aria-label={theme === 'dark' ? t.themeLight : t.themeDark}
            >
              {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="min-h-[44px] min-w-[44px] rounded-xl text-[#5A564D] dark:text-[#B5B0A4] flex items-center justify-center"
              aria-label={t.signOut}
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* Main Scrollable Shelf Workspace */}
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-6">

          {/* Mobile Search Input when Search Tab is Active */}
          {section === 'search' && (
            <div className="md:hidden relative">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#7D786D]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.searchPlaceholder}
                autoFocus
                className="w-full min-h-[46px] pl-10 pr-9 rounded-xl border border-[#DDD8CC] dark:border-[#2E2C28] bg-[#FDFCF9] dark:bg-[#1E1D1B] text-sm text-[#1E1D1A] dark:text-[#F2EFE9] focus:outline-none focus:border-[#1F4E46] dark:focus:border-[#52A696]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-[#7D786D]"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          )}

          {/* Section Title Row + Mobile Quick Actions */}
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#1E1D1A] dark:text-[#F2EFE9]">
                {currentHeading}
              </h1>
              <p className="mt-1 text-xs text-[#6E6A60] dark:text-[#9C978C] font-mono-num">
                {section === 'timeline'
                  ? `${activeTasksCount} ${
                      language === 'id'
                        ? 'tugas aktif'
                        : activeTasksCount === 1
                          ? 'active task'
                          : 'active tasks'
                    }`
                  : `${section === 'shared' ? filteredShared.length : filteredNotebooks.length} ${
                      language === 'id'
                        ? 'dokumen'
                        : (section === 'shared' ? filteredShared.length : filteredNotebooks.length) === 1
                          ? 'document'
                          : 'documents'
                    }`}
              </p>
            </div>

            {section !== 'timeline' && (
              <div className="flex items-center gap-2">
                <div className="inline-flex items-center rounded-xl border border-[#E4E0D6] dark:border-[#2E2C28] bg-[#FDFCF9] dark:bg-[#1E1D1B] p-1">
                  <button
                    type="button"
                    onClick={() => setSortBy('updated')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                      sortBy === 'updated'
                        ? 'bg-[#1F4E46] dark:bg-[#52A696] text-[#F6F4EF] dark:text-[#121917]'
                        : 'text-[#666258] dark:text-[#A09B90]'
                    }`}
                  >
                    {t.sortUpdated}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSortBy('title')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                      sortBy === 'title'
                        ? 'bg-[#1F4E46] dark:bg-[#52A696] text-[#F6F4EF] dark:text-[#121917]'
                        : 'text-[#666258] dark:text-[#A09B90]'
                    }`}
                  >
                    {t.sortTitle}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Mobile Action Bar (New Notebook / Import PDF / New Folder / Install PWA) */}
          {section !== 'timeline' && (
            <div className="flex md:hidden items-center gap-2 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => {
                  setEditingNotebook(null);
                  setNotebookModalOpen(true);
                }}
                className="min-h-[44px] px-4 rounded-xl bg-[#1F4E46] dark:bg-[#52A696] text-[#F6F4EF] dark:text-[#121917] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>{t.newNotebook}</span>
              </button>
              <button
                type="button"
                onClick={() => setImportModalOpen(true)}
                className="min-h-[44px] px-3.5 rounded-xl border border-[#D8D2C5] dark:border-[#34322E] bg-[#FDFCF9] dark:bg-[#1E1D1B] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <FileUp className="w-4 h-4 text-[#1F4E46] dark:text-[#52A696]" />
                <span>{t.importPdf}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingFolder(null);
                  setFolderModalOpen(true);
                }}
                className="min-h-[44px] px-3.5 rounded-xl border border-[#D8D2C5] dark:border-[#34322E] bg-[#FDFCF9] dark:bg-[#1E1D1B] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <FolderPlus className="w-4 h-4 text-[#1F4E46] dark:text-[#52A696]" />
                <span>{t.newFolder}</span>
              </button>
              <PWAInstallButton t={t} compact />
            </div>
          )}

          {/* Timeline & Deadlines Workspace */}
          {section === 'timeline' && (
            <TimelineView
              tasks={tasks}
              notebooks={notebooks}
              folders={folders}
              loading={loading}
              language={language}
              t={t}
              onCreateTask={handleCreateTask}
              onUpdateTask={handleUpdateTask}
              onToggleTask={handleToggleTask}
              onDeleteTask={handleDeleteTask}
              onOpenNotebook={onOpenNotebook}
              onOpenFolder={(folderId) => {
                setActiveFolderId(folderId);
                setSection('all');
              }}
            />
          )}

          {/* Mobile Folders View */}
          {section === 'folders' && (
            <div className="space-y-3">
              {activeFolder && (
                <button
                  type="button"
                  onClick={() => setActiveFolderId('')}
                  className="text-xs font-medium text-[#1F4E46] dark:text-[#52A696] inline-flex items-center gap-1"
                >
                  ← {t.allFolders}
                </button>
              )}

              {!activeFolder && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {folders.map((folder) => (
                    <div
                      key={folder.id}
                      className="rounded-xl border border-[#E4E0D6] dark:border-[#2E2C28] bg-[#FDFCF9] dark:bg-[#1E1D1B] p-4 flex flex-col justify-between gap-3"
                    >
                      <button
                        type="button"
                        onClick={() => setActiveFolderId(folder.id)}
                        className="text-left space-y-2"
                      >
                        <Folder className="w-7 h-7" style={{ color: folder.color }} />
                        <div>
                          <p className="font-semibold text-sm truncate">{folder.name}</p>
                          <p className="text-xs text-[#6E6A60] dark:text-[#9C978C] font-mono-num">
                            {folderCounts[folder.id] || 0}
                          </p>
                        </div>
                      </button>
                      <div className="flex items-center justify-end gap-1 pt-2 border-t border-[#EFECE4] dark:border-[#2A2825]">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingFolder(folder);
                            setFolderModalOpen(true);
                          }}
                          className="p-2 rounded-lg text-[#666258] dark:text-[#A09B90]"
                          aria-label={t.rename}
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDeleteFolder(folder)}
                          className="p-2 rounded-lg text-red-700 dark:text-red-400"
                          aria-label={t.delete}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Shared With Me Tab Grid */}
          {section === 'shared' && (
            <>
              {filteredShared.length === 0 ? (
                <div className="rounded-2xl border border-[#E4E0D6] dark:border-[#2A2925] bg-[#FDFCF9] dark:bg-[#1A1917] p-10 sm:p-14 text-center max-w-xl mx-auto my-8">
                  <h2 className="font-display text-xl font-semibold text-[#1E1D1A] dark:text-[#F2EFE9]">
                    {searchQuery ? t.noSearchResults : t.emptySharedTitle}
                  </h2>
                  {!searchQuery && (
                    <p className="mt-2 text-sm text-[#666258] dark:text-[#A09B90] leading-relaxed">
                      {t.emptySharedDesc}
                    </p>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-5 sm:gap-7">
                  {filteredShared.map((collab) => {
                    const preset = COVER_PRESETS.find((c) => c.id === collab.coverStyle);
                    const textColor = preset?.textColor || '#F6F4EF';
                    return (
                      <div key={collab.id} className="group relative flex flex-col">
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={() => onOpenSharedNotebook(collab)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              onOpenSharedNotebook(collab);
                            }
                          }}
                          className="relative aspect-[3/4] w-full rounded-r-xl rounded-l-[4px] overflow-hidden border border-black/10 dark:border-white/10 shadow-sm group-hover:shadow-md group-hover:-translate-y-0.5 transition-all duration-150 cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1F4E46] dark:focus-visible:outline-[#52A696]"
                          style={{ backgroundColor: collab.coverColor, color: textColor }}
                        >
                          {preset?.imageUrl && (
                            <>
                              <img
                                src={preset.imageUrl}
                                alt={collab.notebookTitle}
                                referrerPolicy="no-referrer"
                                className="absolute inset-0 w-full h-full object-cover"
                              />
                              <div className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-black/75 via-black/30 to-transparent pointer-events-none" />
                            </>
                          )}
                          <div className="absolute inset-y-0 left-0 w-3.5 bg-gradient-to-r from-black/25 via-black/10 to-transparent pointer-events-none" />
                          <div className="absolute inset-y-0 left-3.5 w-px bg-white/15 pointer-events-none" />

                          <div className="absolute inset-x-0 bottom-0 p-3.5 pl-5 flex flex-col justify-end">
                            {collab.notebookType === 'pdf' && (
                              <div className="flex items-center gap-1 text-[11px] font-medium opacity-85 mb-1 text-white">
                                <FileText className="w-3 h-3" />
                                <span>{t.pdfDocument}</span>
                              </div>
                            )}
                            <h3
                              className={`font-display text-sm sm:text-base font-semibold leading-snug line-clamp-2 ${
                                preset?.imageUrl ? 'text-[#FAF8F4]' : ''
                              }`}
                            >
                              {collab.notebookTitle}
                            </h3>
                          </div>
                        </div>

                        <div className="mt-2.5 flex items-start justify-between gap-2 px-0.5">
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => onOpenSharedNotebook(collab)}
                              className="block text-left text-sm font-medium text-[#1E1D1A] dark:text-[#F2EFE9] truncate hover:underline max-w-full"
                            >
                              {collab.notebookTitle}
                            </button>
                            <div className="mt-0.5 flex items-center gap-1.5 text-xs text-[#6E6A60] dark:text-[#9C978C]">
                              <span className="truncate">{t.sharedByLabel(collab.ownerName)}</span>
                              <span aria-hidden="true">·</span>
                              <span className="shrink-0 font-medium text-[#1F4E46] dark:text-[#78C7B8]">
                                {collab.role === 'editor' ? t.roleEditor : t.roleViewer}
                              </span>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => setPendingLeaveCollab(collab)}
                            title={t.leaveSharedNote}
                            aria-label={t.leaveSharedNote}
                            className="min-h-[36px] min-w-[36px] -mr-1.5 flex items-center justify-center rounded-lg text-[#6E6A60] dark:text-[#9C978C] hover:text-red-700 dark:hover:text-red-400 hover:bg-red-500/10 transition-colors shrink-0"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {/* Owned Notebooks Grid */}
          {section !== 'shared' &&
            section !== 'timeline' &&
            (section !== 'folders' || !!activeFolder) && (
            <>
              {loading ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-5 sm:gap-7">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <div key={i} className="space-y-2.5 animate-pulse">
                      <div className="aspect-[3/4] rounded-xl bg-[#EAE6DC] dark:bg-[#242320]" />
                      <div className="h-4 w-3/4 rounded bg-[#EAE6DC] dark:bg-[#242320]" />
                      <div className="h-3 w-1/2 rounded bg-[#EAE6DC] dark:bg-[#242320]" />
                    </div>
                  ))}
                </div>
              ) : filteredNotebooks.length === 0 ? (
                <div className="rounded-2xl border border-[#E4E0D6] dark:border-[#2A2925] bg-[#FDFCF9] dark:bg-[#1A1917] p-10 sm:p-14 text-center max-w-xl mx-auto my-8">
                  <h2 className="font-display text-xl font-semibold text-[#1E1D1A] dark:text-[#F2EFE9]">
                    {searchQuery
                      ? t.noSearchResults
                      : section === 'favorites'
                        ? t.emptyFavoritesTitle
                        : activeFolder
                          ? t.emptyFolderTitle
                          : t.emptyLibraryTitle}
                  </h2>
                  <p className="mt-2 text-sm text-[#666258] dark:text-[#A09B90] leading-relaxed">
                    {searchQuery
                      ? ''
                      : section === 'favorites'
                        ? t.emptyFavoritesDesc
                        : activeFolder
                          ? t.emptyFolderDesc
                          : t.emptyLibraryDesc}
                  </p>
                  {!searchQuery && section !== 'favorites' && (
                    <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingNotebook(null);
                          setNotebookModalOpen(true);
                        }}
                        className="min-h-[44px] px-5 rounded-xl bg-[#1F4E46] dark:bg-[#52A696] text-[#F6F4EF] dark:text-[#121917] text-sm font-semibold inline-flex items-center gap-2 hover:opacity-92"
                      >
                        <Plus className="w-4 h-4" />
                        <span>{t.newNotebook}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setImportModalOpen(true)}
                        className="min-h-[44px] px-4 rounded-xl border border-[#D8D2C5] dark:border-[#34322E] text-sm font-semibold inline-flex items-center gap-2 hover:bg-[#EFEBE2] dark:hover:bg-[#2A2825]"
                      >
                        <FileUp className="w-4 h-4 text-[#1F4E46] dark:text-[#52A696]" />
                        <span>{t.importPdf}</span>
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-5 sm:gap-7">
                  {filteredNotebooks.map((nb) => (
                    <NotebookCoverCard
                      key={nb.id}
                      notebook={nb}
                      t={t}
                      onOpen={onOpenNotebook}
                      onToggleFavorite={(item) =>
                        void toggleNotebookFavorite(user.uid, item.id, !item.isFavorite)
                      }
                      onShare={(item) => setSharingNotebook(item)}
                      onEdit={(item) => {
                        setEditingNotebook(item);
                        setNotebookModalOpen(true);
                      }}
                      onDelete={(item) => setPendingDeleteNotebook(item)}
                    />
                  ))}
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* Transient toast notice */}
      {toastNotice && (
        <div className="pointer-events-none fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-xl bg-[#1E1D1A] dark:bg-[#F2EFE9] text-[#F6F4EF] dark:text-[#141413] text-xs font-medium shadow-lg">
          {toastNotice}
        </div>
      )}

      {/* Mobile Fixed Thumb-Zone Bottom Navigation Bar (5 evenly distributed destinations) */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-30 border-t border-[#E4E0D6] dark:border-[#262522] bg-[#FDFCF9]/95 dark:bg-[#1A1917]/95 backdrop-blur-md pb-safe">
        <div className="grid grid-cols-5 h-15 items-center">
          {(
            [
              { id: 'all', label: t.navAllDocs, Icon: BookOpen },
              { id: 'timeline', label: t.navTimeline, Icon: CalendarClock },
              { id: 'folders', label: t.navFolders, Icon: Folder },
              { id: 'shared', label: t.navShared, Icon: Users },
              { id: 'favorites', label: t.navFavorites, Icon: Star },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = section === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setSection(id);
                  if (id !== 'folders') setActiveFolderId('');
                }}
                className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
                  active
                    ? 'text-[#1F4E46] dark:text-[#52A696]'
                    : 'text-[#6E6A60] dark:text-[#969186]'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-medium leading-none truncate max-w-[68px]">
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals */}
      <CreateNotebookModal
        open={notebookModalOpen}
        editingNotebook={editingNotebook}
        defaultFolderId={activeFolderId}
        folders={folders}
        language={language}
        t={t}
        onClose={() => setNotebookModalOpen(false)}
        onSubmit={handleSaveNotebook}
      />

      <CreateFolderModal
        open={folderModalOpen}
        editingFolder={editingFolder}
        t={t}
        onClose={() => setFolderModalOpen(false)}
        onSubmit={handleSaveFolder}
      />

      <ImportPdfModal
        open={importModalOpen}
        uid={user.uid}
        defaultFolderId={activeFolderId}
        t={t}
        onClose={() => setImportModalOpen(false)}
        onImported={onOpenNotebook}
      />

      <ConfirmDialog
        open={!!pendingDeleteNotebook}
        title={t.delete}
        message={t.deleteNotebookConfirm}
        confirmLabel={t.delete}
        t={t}
        onCancel={() => setPendingDeleteNotebook(null)}
        onConfirm={async () => {
          if (!pendingDeleteNotebook) return;
          const target = pendingDeleteNotebook;
          setPendingDeleteNotebook(null);
          await deleteNotebook(user.uid, target.id);
        }}
      />

      {sharingNotebook && (
        <ShareNotebookModal
          open={!!sharingNotebook}
          user={user}
          notebook={
            notebooks.find((n) => n.id === sharingNotebook.id) || sharingNotebook
          }
          t={t}
          onClose={() => setSharingNotebook(null)}
          onNotice={showToast}
        />
      )}

      <ConfirmDialog
        open={!!pendingDeleteFolder}
        title={t.delete}
        message={t.deleteFolderConfirm}
        confirmLabel={t.delete}
        t={t}
        onCancel={() => setPendingDeleteFolder(null)}
        onConfirm={async () => {
          if (!pendingDeleteFolder) return;
          const target = pendingDeleteFolder;
          setPendingDeleteFolder(null);
          const inside = notebooks.filter((nb) => nb.folderId === target.id);
          await deleteFolder(user.uid, target.id, inside);
          if (activeFolderId === target.id) setActiveFolderId('');
        }}
      />

      <ConfirmDialog
        open={!!pendingLeaveCollab}
        title={t.leaveSharedNote}
        message={t.leaveSharedConfirm}
        confirmLabel={t.confirm}
        t={t}
        onCancel={() => setPendingLeaveCollab(null)}
        onConfirm={async () => {
          if (!pendingLeaveCollab) return;
          const target = pendingLeaveCollab;
          setPendingLeaveCollab(null);
          await removeCollaborator(target.id);
        }}
      />
    </div>
  );
};
