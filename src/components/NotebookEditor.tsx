import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  BookOpen,
  BoxSelect,
  ChevronDown,
  Eraser,
  Eye,
  EyeOff,
  FileDown,
  Hand,
  HandMetal,
  Highlighter,
  Image as ImageIcon,
  ImagePlus,
  Lasso,
  LayoutGrid,
  Loader2,
  LogIn,
  MoreHorizontal,
  Pencil,
  PenTool,
  Plus,
  Search,
  Share,
  Sparkles,
  StickyNote,
  Trash2,
  Type,
  Users,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { NotebookCanvas } from './NotebookCanvas';
import { STICKY_NOTE_COLORS, type PageContentSnapshot } from './PageSurface';
import { PageThumbnail } from './PageThumbnail';
import { TemplatePickerSheet } from './TemplatePickerSheet';
import { OcrResultModal } from './OcrResultModal';
import { ConfirmDialog } from './ConfirmDialog';
import { EditorMoreMenu } from './EditorMoreMenu';
import { ShareNotebookModal } from './ShareNotebookModal';
import {
  DeleteSpecificItemsModal,
  DocumentInfoModal,
  GoToPageModal,
  OutlineTitleModal,
  RenameDocumentModal,
  ToolbarCustomizationModal,
  type SpecificDeleteSelection,
} from './EditorActionModals';
import {
  addNotebookPage,
  deleteNotebookPage,
  makeSafeId,
  renameNotebook,
  savePageContent,
  subscribePages,
  togglePageBookmark,
  updatePageOutlineTitle,
  updatePageRotation,
  updatePageTemplate,
} from '../lib/notebookService';
import {
  removePresence,
  subscribePresence,
  upsertPresence,
} from '../lib/sharingService';
import { renderStrokesForOcr } from '../lib/paperTemplates';
import { compressImageFileForPage } from '../lib/shapeSnap';
import { exportNotebookAsPdf, exportPageAsPng } from '../lib/pdfUtils';
import type { Translations } from '../i18n/translations';
import {
  BLUEPRINT_LIMITS,
  type AccessRole,
  type CustomizableToolId,
  type LanguageCode,
  type LassoFilter,
  type LassoMode,
  type NotebookItem,
  type NotebookPage,
  type PageImageData,
  type PageRotation,
  type PaperColor,
  type PaperTemplate,
  type PenStyle,
  type PresenceRecord,
  type ScrollDirection,
  type ShapeKind,
  type StrokeData,
  type TapePattern,
  type TextBoxData,
  type ThemeMode,
  type ToolbarItemConfig,
  type ToolType,
} from '../types/notebook';

interface Props {
  user: User | null;
  notebook: NotebookItem;
  accessRole: AccessRole;
  canSignInToEdit?: boolean;
  theme: ThemeMode;
  language: LanguageCode;
  t: Translations;
  onToggleTheme: () => void;
  onBack: () => void;
  onRequestSignIn?: () => Promise<void>;
}

const PEN_COLORS = ['#1E1D1A', '#1F4E46', '#1D4ED8', '#B91C1C', '#A9793B', '#F2EFE9'];
const HIGHLIGHTER_COLORS = ['#FDE047', '#86EFAC', '#93C5FD', '#F9A8D4', '#FDBA74'];
const TAPE_COLORS = ['#F59E0B', '#3B82F6', '#10B981', '#EC4899'];
const PEN_WIDTHS = [2, 3.5, 6];
const HIGHLIGHTER_WIDTHS = [14, 22, 32];

const DEFAULT_LASSO_FILTER: LassoFilter = {
  handwriting: true,
  images: true,
  shapes: true,
  textBoxes: true,
  tapes: true,
  stickyNotes: true,
};

const DEFAULT_TOOLBAR_CONFIG: ToolbarItemConfig[] = [
  { id: 'lasso', visible: true },
  { id: 'pen', visible: true },
  { id: 'highlighter', visible: true },
  { id: 'eraser', visible: true },
  { id: 'shape', visible: true },
  { id: 'tape', visible: true },
  { id: 'text', visible: true },
  { id: 'sticky', visible: true },
  { id: 'image', visible: true },
  { id: 'pan', visible: true },
  { id: 'palmRejection', visible: true },
];

interface CopiedPageData {
  template: PaperTemplate;
  paperColor: PaperColor;
  width: number;
  height: number;
  rotation: PageRotation;
  outlineTitle: string;
  snapshot: PageContentSnapshot;
  recognizedText: string;
  pdfBgDataUrl: string;
  pdfPageIndex: number;
}

function loadScrollDirection(): ScrollDirection {
  try {
    return localStorage.getItem('kertas-scroll-dir') === 'horizontal' ? 'horizontal' : 'vertical';
  } catch {
    return 'vertical';
  }
}

function loadBoolPref(key: string, fallback: boolean): boolean {
  try {
    const val = localStorage.getItem(key);
    if (val === 'true') return true;
    if (val === 'false') return false;
    return fallback;
  } catch {
    return fallback;
  }
}

function loadToolbarConfig(): ToolbarItemConfig[] {
  try {
    const raw = localStorage.getItem('kertas-toolbar-config');
    if (!raw) return DEFAULT_TOOLBAR_CONFIG;
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return DEFAULT_TOOLBAR_CONFIG;
    const validIds = new Set<CustomizableToolId>(DEFAULT_TOOLBAR_CONFIG.map((c) => c.id));
    const seen = new Set<CustomizableToolId>();
    const result: ToolbarItemConfig[] = [];
    for (const item of parsed) {
      if (
        item &&
        typeof item === 'object' &&
        'id' in item &&
        validIds.has((item as ToolbarItemConfig).id) &&
        !seen.has((item as ToolbarItemConfig).id)
      ) {
        const id = (item as ToolbarItemConfig).id;
        seen.add(id);
        result.push({ id, visible: Boolean((item as ToolbarItemConfig).visible) });
      }
    }
    for (const def of DEFAULT_TOOLBAR_CONFIG) {
      if (!seen.has(def.id)) result.push(def);
    }
    return result.some((r) => r.visible) ? result : DEFAULT_TOOLBAR_CONFIG;
  } catch {
    return DEFAULT_TOOLBAR_CONFIG;
  }
}

/** Pure geometric SVG symbols for the Shape tool (zero text labels) */
const ShapeSymbol: React.FC<{ kind: ShapeKind; className?: string }> = ({
  kind,
  className = 'w-5 h-5',
}) => {
  if (kind === 'line') {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className={className}>
        <line x1="5" y1="19" x2="19" y2="5" />
      </svg>
    );
  }
  if (kind === 'arrow') {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
        <line x1="5" y1="19" x2="19" y2="5" />
        <polyline points="11 5 19 5 19 13" />
      </svg>
    );
  }
  if (kind === 'rectangle') {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" className={className}>
        <rect x="4" y="6" width="16" height="12" rx="1.5" />
      </svg>
    );
  }
  if (kind === 'ellipse') {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
        <circle cx="12" cy="12" r="7.5" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" className={className}>
      <polygon points="12 5 20 19 4 19" />
    </svg>
  );
};

/** Study Tape icon matching GoodNotes striped tape aesthetic */
const StudyTapeIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <rect x="3" y="7" width="18" height="10" rx="2" />
    <line x1="7" y1="17" x2="11" y2="7" />
    <line x1="13" y1="17" x2="17" y2="7" />
  </svg>
);

const ToggleSwitch: React.FC<{ checked: boolean; onChange: () => void; label: string }> = ({
  checked,
  onChange,
  label,
}) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    onClick={onChange}
    className="w-full flex items-center justify-between gap-3 py-1.5 text-left"
  >
    <span className="text-[13px] font-medium text-[#24221E] dark:text-[#EAE6DC]">{label}</span>
    <span
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
        checked ? 'bg-[#1F4E46] dark:bg-[#52A696]' : 'bg-[#D6D1C6] dark:bg-[#3A3833]'
      }`}
    >
      <span
        className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-5.5' : 'translate-x-0.5'
        }`}
      />
    </span>
  </button>
);

function snapshotFromPage(page: NotebookPage): PageContentSnapshot {
  return {
    strokes: page.strokes,
    shapes: page.shapes,
    textBoxes: page.textBoxes,
    tapes: page.tapes ?? [],
    stickyNotes: page.stickyNotes ?? [],
    images: page.images ?? [],
  };
}

export const NotebookEditor: React.FC<Props> = ({
  user,
  notebook,
  accessRole,
  canSignInToEdit = false,
  theme,
  language,
  t,
  onToggleTheme,
  onBack,
  onRequestSignIn,
}) => {
  const ownerId = notebook.ownerId;
  const isOwner = accessRole === 'owner';
  const canEdit = accessRole === 'owner' || accessRole === 'editor';

  const [pages, setPages] = useState<NotebookPage[]>([]);
  const [loadingPages, setLoadingPages] = useState(true);
  const [activePageId, setActivePageId] = useState<string>('');
  const [scrollRequest, setScrollRequest] = useState<{ pageId: string; nonce: number } | null>(null);
  const [autoSelectImage, setAutoSelectImage] = useState<{
    pageId: string;
    imageId: string;
    nonce: number;
  } | null>(null);
  const [draftsByPageId, setDraftsByPageId] = useState<Record<string, PageContentSnapshot>>({});
  const [syncState, setSyncState] = useState<'synced' | 'saving' | 'error'>('synced');
  const [noticeText, setNoticeText] = useState<string>('');
  const [presenceMembers, setPresenceMembers] = useState<PresenceRecord[]>([]);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [signingInToEdit, setSigningInToEdit] = useState(false);

  // Per-page Undo / Redo stacks
  const [undoByPageId, setUndoByPageId] = useState<Record<string, PageContentSnapshot[]>>({});
  const [redoByPageId, setRedoByPageId] = useState<Record<string, PageContentSnapshot[]>>({});

  // Writing tools state
  const [tool, setTool] = useState<ToolType>('pen');
  const [penStyle, setPenStyle] = useState<PenStyle>('fountain');
  const [inkColor, setInkColor] = useState<string>(
    notebook.defaultPaperColor === 'dark' ? '#F2EFE9' : '#1E1D1A',
  );
  const [strokeWidth, setStrokeWidth] = useState<number>(3.5);
  const [drawAndHoldEnabled, setDrawAndHoldEnabled] = useState<boolean>(true);
  const [highlighterColor, setHighlighterColor] = useState<string>('#FDE047');
  const [highlighterWidth, setHighlighterWidth] = useState<number>(22);
  const [eraserMode, setEraserMode] = useState<'stroke' | 'precision'>('stroke');
  const [eraserSize, setEraserSize] = useState<number>(18);
  const [shapeKind, setShapeKind] = useState<ShapeKind>('rectangle');
  const [shapeFillEnabled, setShapeFillEnabled] = useState<boolean>(false);
  const [lassoMode, setLassoMode] = useState<LassoMode>('freehand');
  const [lassoFilter, setLassoFilter] = useState<LassoFilter>(DEFAULT_LASSO_FILTER);
  const [tapeColor, setTapeColor] = useState<string>(TAPE_COLORS[0]);
  const [tapePattern, setTapePattern] = useState<TapePattern>('stripes');
  const [stickyColor, setStickyColor] = useState<string>(STICKY_NOTE_COLORS[0]);
  const [palmRejection, setPalmRejection] = useState<boolean>(false);

  // Viewport zoom
  const [zoom, setZoom] = useState<number>(1);
  const initializedZoomRef = useRef(false);

  // Editor mode & persisted preferences
  const [readOnly, setReadOnly] = useState(false);
  const [scrollDirection, setScrollDirection] = useState<ScrollDirection>(loadScrollDirection);
  const [alignObjects, setAlignObjects] = useState<boolean>(() =>
    loadBoolPref('kertas-align-objects', true),
  );
  const [showStickyNotes, setShowStickyNotes] = useState<boolean>(() =>
    loadBoolPref('kertas-show-stickies', true),
  );
  const [toolbarConfig, setToolbarConfig] = useState<ToolbarItemConfig[]>(loadToolbarConfig);
  const [copiedPage, setCopiedPage] = useState<CopiedPageData | null>(null);

  // Popovers, drawers & modals
  const [openPopover, setOpenPopover] = useState<
    null | 'lasso' | 'pen' | 'highlighter' | 'eraser' | 'shape' | 'tape' | 'sticky'
  >(null);
  const [pagesDrawerOpen, setPagesDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'all' | 'outline' | 'bookmarks'>('all');
  const [searchDrawerOpen, setSearchDrawerOpen] = useState(false);
  const [bookSearchQuery, setBookSearchQuery] = useState('');
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [docInfoOpen, setDocInfoOpen] = useState(false);
  const [renameOpen, setRenameOpen] = useState(false);
  const [outlineTargetPage, setOutlineTargetPage] = useState<NotebookPage | null>(null);
  const [goToPageOpen, setGoToPageOpen] = useState(false);
  const [deleteSpecificOpen, setDeleteSpecificOpen] = useState(false);
  const [toolbarCustomOpen, setToolbarCustomOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [insertingImage, setInsertingImage] = useState(false);
  const [templateSheet, setTemplateSheet] = useState<{ open: boolean; mode: 'change' | 'add' }>({
    open: false,
    mode: 'change',
  });
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [confirmDeletePage, setConfirmDeletePage] = useState<NotebookPage | null>(null);

  // Persist editor preferences safely
  useEffect(() => {
    try {
      localStorage.setItem('kertas-scroll-dir', scrollDirection);
    } catch {
      // ignore storage errors
    }
  }, [scrollDirection]);

  useEffect(() => {
    try {
      localStorage.setItem('kertas-align-objects', String(alignObjects));
    } catch {
      // ignore storage errors
    }
  }, [alignObjects]);

  useEffect(() => {
    try {
      localStorage.setItem('kertas-show-stickies', String(showStickyNotes));
    } catch {
      // ignore storage errors
    }
  }, [showStickyNotes]);

  useEffect(() => {
    try {
      localStorage.setItem('kertas-toolbar-config', JSON.stringify(toolbarConfig));
    } catch {
      // ignore storage errors
    }
  }, [toolbarConfig]);

  const effectiveReadOnly = !canEdit || readOnly;

  useEffect(() => {
    if (effectiveReadOnly) setOpenPopover(null);
  }, [effectiveReadOnly]);

  // OCR modal state
  const [ocrState, setOcrState] = useState<{
    open: boolean;
    loading: boolean;
    text: string;
    error: string;
  }>({ open: false, loading: false, text: '', error: '' });

  // Multi-page debounced cloud save refs
  const saveTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const pendingSavesRef = useRef<
    Map<string, { snapshot: PageContentSnapshot; recognizedText: string }>
  >(new Map());
  const imageInputRef = useRef<HTMLInputElement | null>(null);

  const showTransientNotice = useCallback((msg: string) => {
    setNoticeText(msg);
    setTimeout(() => {
      setNoticeText((prev) => (prev === msg ? '' : prev));
    }, 2600);
  }, []);

  // Subscribe to pages in real time on canonical ownerId path and reconcile remote updates
  useEffect(() => {
    setLoadingPages(true);
    const unsub = subscribePages(ownerId, notebook.id, (fetched) => {
      setPages(fetched);
      setLoadingPages(false);
      setActivePageId((prev) => {
        if (prev && fetched.some((p) => p.id === prev)) return prev;
        return fetched[0]?.id || '';
      });
      setDraftsByPageId((prev) => {
        const keys = Object.keys(prev);
        if (keys.length === 0) return prev;
        let changed = false;
        const next: Record<string, PageContentSnapshot> = {};
        for (const pid of keys) {
          if (pendingSavesRef.current.has(pid)) {
            next[pid] = prev[pid];
          } else if (!canEdit) {
            const remotePage = fetched.find((fp) => fp.id === pid);
            if (remotePage) {
              const localRevealMap = new Map(prev[pid].tapes.map((tp) => [tp.id, tp.revealed]));
              const mergedTapes = (remotePage.tapes ?? []).map((tp) =>
                localRevealMap.has(tp.id)
                  ? { ...tp, revealed: localRevealMap.get(tp.id)! }
                  : tp,
              );
              next[pid] = { ...snapshotFromPage(remotePage), tapes: mergedTapes };
            }
            changed = true;
          } else {
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    });
    return () => unsub();
  }, [ownerId, notebook.id, canEdit]);

  // Subscribe to live collaborator presence
  useEffect(() => {
    const unsub = subscribePresence(ownerId, notebook.id, setPresenceMembers);
    return () => unsub();
  }, [ownerId, notebook.id]);

  // Merge Firestore pages with any in-memory unsaved drafts
  const mergedPages = useMemo(
    () =>
      pages.map((p) => {
        const draft = draftsByPageId[p.id];
        if (!draft) return p;
        return {
          ...p,
          strokes: draft.strokes,
          shapes: draft.shapes,
          textBoxes: draft.textBoxes,
          tapes: draft.tapes,
          stickyNotes: draft.stickyNotes,
          images: draft.images,
        };
      }),
    [pages, draftsByPageId],
  );

  const activePage = useMemo(
    () => mergedPages.find((p) => p.id === activePageId) || mergedPages[0] || null,
    [mergedPages, activePageId],
  );

  // Heartbeat signed-in user presence (zero unauthenticated writes)
  const activePageNumber = activePage?.pageNumber || 1;
  useEffect(() => {
    if (!user) return;
    void upsertPresence(ownerId, notebook.id, user, accessRole, activePageNumber);
    const interval = setInterval(() => {
      void upsertPresence(ownerId, notebook.id, user, accessRole, activePageNumber);
    }, 25_000);
    const handleUnload = () => {
      void removePresence(ownerId, notebook.id, user.uid);
    };
    window.addEventListener('beforeunload', handleUnload);
    return () => {
      clearInterval(interval);
      window.removeEventListener('beforeunload', handleUnload);
    };
  }, [ownerId, notebook.id, user, accessRole, activePageNumber]);

  // Remove presence cleanly when leaving this notebook
  useEffect(() => {
    if (!user) return;
    const uid = user.uid;
    return () => {
      void removePresence(ownerId, notebook.id, uid);
    };
  }, [ownerId, notebook.id, user]);

  const otherCollaborators = useMemo(
    () => presenceMembers.filter((m) => m.uid !== user?.uid),
    [presenceMembers, user?.uid],
  );

  // Responsive initial zoom fitting page width comfortably
  useEffect(() => {
    if (!activePage || initializedZoomRef.current) return;
    initializedZoomRef.current = true;
    const availW = window.innerWidth - 36;
    const fitW = availW / activePage.width;
    const computed = Math.max(0.45, Math.min(1.05, Math.round(fitW * 100) / 100));
    setZoom(computed);
  }, [activePage]);

  // Automatically flip default black/white ink when scrolling onto dark paper
  useEffect(() => {
    if (!activePage) return;
    if (activePage.paperColor === 'dark' && inkColor === '#1E1D1A') {
      setInkColor('#F2EFE9');
    } else if (activePage.paperColor !== 'dark' && inkColor === '#F2EFE9') {
      setInkColor('#1E1D1A');
    }
  }, [activePage?.paperColor]);

  // Build notebook-wide search preview including textBoxes, stickyNotes, and OCR text
  const buildSearchPreview = useCallback(
    (
      overridePageId?: string,
      overrideSnapshot?: PageContentSnapshot,
      overrideOcr?: string,
    ) => {
      const parts: string[] = [];
      for (const p of mergedPages) {
        const boxes =
          p.id === overridePageId && overrideSnapshot ? overrideSnapshot.textBoxes : p.textBoxes;
        const notes =
          p.id === overridePageId && overrideSnapshot
            ? overrideSnapshot.stickyNotes
            : p.stickyNotes ?? [];
        const ocr =
          p.id === overridePageId && overrideOcr !== undefined ? overrideOcr : p.recognizedText;
        for (const b of boxes) {
          if (b.text.trim()) parts.push(b.text.trim());
        }
        for (const n of notes) {
          if (n.text.trim()) parts.push(n.text.trim());
        }
        if (ocr.trim()) parts.push(ocr.trim());
      }
      return parts.join(' ').slice(0, BLUEPRINT_LIMITS.MAX_SEARCH_PREVIEW);
    },
    [mergedPages],
  );

  const flushPageSave = useCallback(
    async (pageId: string) => {
      const timer = saveTimersRef.current.get(pageId);
      if (timer) {
        clearTimeout(timer);
        saveTimersRef.current.delete(pageId);
      }
      if (!canEdit || !user) {
        pendingSavesRef.current.delete(pageId);
        return;
      }
      const pending = pendingSavesRef.current.get(pageId);
      if (!pending) return;
      pendingSavesRef.current.delete(pageId);
      setSyncState('saving');
      try {
        const preview = buildSearchPreview(pageId, pending.snapshot, pending.recognizedText);
        await savePageContent(
          ownerId,
          notebook.id,
          pageId,
          {
            strokes: pending.snapshot.strokes,
            shapes: pending.snapshot.shapes,
            textBoxes: pending.snapshot.textBoxes,
            tapes: pending.snapshot.tapes,
            stickyNotes: pending.snapshot.stickyNotes,
            images: pending.snapshot.images,
            recognizedText: pending.recognizedText,
          },
          preview,
          pages.length || 1,
        );
        if (!pendingSavesRef.current.has(pageId)) {
          setDraftsByPageId((prev) => {
            if (!(pageId in prev)) return prev;
            const next = { ...prev };
            delete next[pageId];
            return next;
          });
        }
        if (pendingSavesRef.current.size === 0) {
          setSyncState('synced');
        }
      } catch {
        setSyncState('error');
      }
    },
    [canEdit, user, ownerId, notebook.id, pages.length, buildSearchPreview],
  );

  const flushAllPendingSaves = useCallback(async () => {
    const ids = Array.from(pendingSavesRef.current.keys());
    await Promise.all(ids.map((id) => flushPageSave(id)));
  }, [flushPageSave]);

  useEffect(() => {
    return () => {
      void flushAllPendingSaves();
    };
  }, [flushAllPendingSaves]);

  const scheduleCloudSave = useCallback(
    (pageId: string, snapshot: PageContentSnapshot, recognizedText: string) => {
      if (!canEdit || !user) return;
      pendingSavesRef.current.set(pageId, { snapshot, recognizedText });
      setSyncState('saving');
      const existing = saveTimersRef.current.get(pageId);
      if (existing) clearTimeout(existing);
      const nextTimer = setTimeout(() => {
        void flushPageSave(pageId);
      }, 1200);
      saveTimersRef.current.set(pageId, nextTimer);
    },
    [canEdit, user, flushPageSave],
  );

  const handleCommitChange = useCallback(
    (pageId: string, next: PageContentSnapshot) => {
      const targetPage = mergedPages.find((p) => p.id === pageId);
      if (!targetPage) return;
      const prev = snapshotFromPage(targetPage);
      if (!canEdit) {
        // Viewers & guests may toggle Study Tape locally for active recall without writing to Firestore
        setDraftsByPageId((map) => ({
          ...map,
          [pageId]: { ...prev, tapes: next.tapes },
        }));
        return;
      }
      setUndoByPageId((map) => ({
        ...map,
        [pageId]: [...(map[pageId] ?? []).slice(-39), prev],
      }));
      setRedoByPageId((map) => ({ ...map, [pageId]: [] }));
      setDraftsByPageId((map) => ({ ...map, [pageId]: next }));
      scheduleCloudSave(pageId, next, targetPage.recognizedText);
    },
    [mergedPages, canEdit, scheduleCloudSave],
  );

  const activeUndoStack = activePage ? undoByPageId[activePage.id] ?? [] : [];
  const activeRedoStack = activePage ? redoByPageId[activePage.id] ?? [] : [];

  const handleUndo = useCallback(() => {
    if (!canEdit || !activePage) return;
    const stack = undoByPageId[activePage.id] ?? [];
    if (stack.length === 0) return;
    const prev = stack[stack.length - 1];
    const current = snapshotFromPage(activePage);
    setUndoByPageId((map) => ({ ...map, [activePage.id]: stack.slice(0, -1) }));
    setRedoByPageId((map) => ({
      ...map,
      [activePage.id]: [...(map[activePage.id] ?? []).slice(-39), current],
    }));
    setDraftsByPageId((map) => ({ ...map, [activePage.id]: prev }));
    scheduleCloudSave(activePage.id, prev, activePage.recognizedText);
  }, [canEdit, activePage, undoByPageId, scheduleCloudSave]);

  const handleRedo = useCallback(() => {
    if (!canEdit || !activePage) return;
    const stack = redoByPageId[activePage.id] ?? [];
    if (stack.length === 0) return;
    const next = stack[stack.length - 1];
    const current = snapshotFromPage(activePage);
    setRedoByPageId((map) => ({ ...map, [activePage.id]: stack.slice(0, -1) }));
    setUndoByPageId((map) => ({
      ...map,
      [activePage.id]: [...(map[activePage.id] ?? []).slice(-39), current],
    }));
    setDraftsByPageId((map) => ({ ...map, [activePage.id]: next }));
    scheduleCloudSave(activePage.id, next, activePage.recognizedText);
  }, [canEdit, activePage, redoByPageId, scheduleCloudSave]);

  // Keyboard shortcuts for Undo / Redo on desktop & iPad keyboards
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        effectiveReadOnly ||
        document.activeElement?.tagName === 'TEXTAREA' ||
        document.activeElement?.tagName === 'INPUT'
      ) {
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [effectiveReadOnly, handleUndo, handleRedo]);

  const jumpToPage = useCallback((pageId: string) => {
    setActivePageId(pageId);
    setScrollRequest({ pageId, nonce: Date.now() });
  }, []);

  const handleBack = async () => {
    await flushAllPendingSaves();
    onBack();
  };

  const handleAddPage = async (template: PaperTemplate, paperColor: PaperColor) => {
    if (!canEdit || !user) return;
    await flushAllPendingSaves();
    const newPage = await addNotebookPage(
      ownerId,
      notebook.id,
      {
        pageNumber: pages.length + 1,
        template,
        paperColor,
        width: activePage?.width || BLUEPRINT_LIMITS.DEFAULT_PAGE_WIDTH,
        height: activePage?.height || BLUEPRINT_LIMITS.DEFAULT_PAGE_HEIGHT,
      },
      pages.length + 1,
    );
    setTimeout(() => jumpToPage(newPage.id), 120);
  };

  const handleDuplicatePage = async () => {
    if (!canEdit || !user || !activePage) return;
    await flushAllPendingSaves();
    const insertNumber = activePage.pageNumber + 1;
    const dup = await addNotebookPage(
      ownerId,
      notebook.id,
      {
        pageNumber: insertNumber,
        template: activePage.template,
        paperColor: activePage.paperColor,
        width: activePage.width,
        height: activePage.height,
        rotation: activePage.rotation ?? 0,
        outlineTitle: activePage.outlineTitle ?? '',
        strokes: activePage.strokes,
        shapes: activePage.shapes,
        textBoxes: activePage.textBoxes,
        tapes: activePage.tapes ?? [],
        stickyNotes: activePage.stickyNotes ?? [],
        images: activePage.images ?? [],
        recognizedText: activePage.recognizedText,
        pdfBgDataUrl: activePage.pdfBgDataUrl,
        pdfPageIndex: activePage.pdfPageIndex,
      },
      pages.length + 1,
      mergedPages,
    );
    setTimeout(() => jumpToPage(dup.id), 140);
  };

  const handleCopyPage = () => {
    if (!canEdit || !activePage) return;
    setCopiedPage({
      template: activePage.template,
      paperColor: activePage.paperColor,
      width: activePage.width,
      height: activePage.height,
      rotation: activePage.rotation ?? 0,
      outlineTitle: activePage.outlineTitle ?? '',
      snapshot: snapshotFromPage(activePage),
      recognizedText: activePage.recognizedText,
      pdfBgDataUrl: activePage.pdfBgDataUrl,
      pdfPageIndex: activePage.pdfPageIndex,
    });
    showTransientNotice(t.pageCopiedNotice);
  };

  const handlePastePage = async () => {
    if (!canEdit || !user || !activePage || !copiedPage) return;
    await flushAllPendingSaves();
    const insertNumber = activePage.pageNumber + 1;
    const pasted = await addNotebookPage(
      ownerId,
      notebook.id,
      {
        pageNumber: insertNumber,
        template: copiedPage.template,
        paperColor: copiedPage.paperColor,
        width: copiedPage.width,
        height: copiedPage.height,
        rotation: copiedPage.rotation,
        outlineTitle: copiedPage.outlineTitle,
        strokes: copiedPage.snapshot.strokes,
        shapes: copiedPage.snapshot.shapes,
        textBoxes: copiedPage.snapshot.textBoxes,
        tapes: copiedPage.snapshot.tapes,
        stickyNotes: copiedPage.snapshot.stickyNotes,
        images: copiedPage.snapshot.images,
        recognizedText: copiedPage.recognizedText,
        pdfBgDataUrl: copiedPage.pdfBgDataUrl,
        pdfPageIndex: copiedPage.pdfPageIndex,
      },
      pages.length + 1,
      mergedPages,
    );
    showTransientNotice(t.pagePastedNotice);
    setTimeout(() => jumpToPage(pasted.id), 140);
  };

  const handleRenameNotebook = async (nextTitle: string) => {
    if (!isOwner || !user) return;
    await renameNotebook(ownerId, notebook.id, nextTitle);
    showTransientNotice(t.savedNotice);
  };

  const handleRotatePage = async (nextRotation: PageRotation) => {
    if (!canEdit || !user || !activePage) return;
    await updatePageRotation(ownerId, notebook.id, activePage.id, nextRotation);
  };

  const handleSaveOutlineTitle = async (pageId: string, nextOutlineTitle: string) => {
    if (!canEdit || !user) return;
    await updatePageOutlineTitle(ownerId, notebook.id, pageId, nextOutlineTitle);
    showTransientNotice(t.savedNotice);
  };

  const handleGoToPage = (pageNum: number) => {
    const target =
      mergedPages.find((p) => p.pageNumber === pageNum) || mergedPages[pageNum - 1];
    if (target) jumpToPage(target.id);
  };

  const handleDeleteSpecificItems = (sel: SpecificDeleteSelection) => {
    if (!canEdit || !activePage) return;
    const snap = snapshotFromPage(activePage);
    handleCommitChange(activePage.id, {
      strokes: sel.strokes ? [] : snap.strokes,
      shapes: sel.shapes ? [] : snap.shapes,
      textBoxes: sel.textBoxes ? [] : snap.textBoxes,
      tapes: sel.tapes ? [] : snap.tapes,
      stickyNotes: sel.stickyNotes ? [] : snap.stickyNotes,
      images: sel.images ? [] : snap.images,
    });
  };

  const handleChangeTemplate = async (template: PaperTemplate, paperColor: PaperColor) => {
    if (!canEdit || !user || !activePage) return;
    await updatePageTemplate(ownerId, notebook.id, activePage.id, template, paperColor);
  };

  const handleToggleBookmark = async () => {
    if (!canEdit || !user || !activePage) return;
    await togglePageBookmark(ownerId, notebook.id, activePage.id, !activePage.bookmarked);
  };

  const handleDeletePage = async (pageToDelete: NotebookPage) => {
    if (!canEdit || !user || pages.length <= 1) return;
    const remaining = pages.filter((p) => p.id !== pageToDelete.id);
    if (activePageId === pageToDelete.id) {
      setActivePageId(remaining[0]?.id || '');
    }
    await deleteNotebookPage(ownerId, notebook.id, pageToDelete.id, remaining);
  };

  // Insert compressed image onto current active page
  const handleInsertImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!canEdit || !file || !activePage) return;

    const existingImages = activePage.images ?? [];
    if (existingImages.length >= BLUEPRINT_LIMITS.MAX_IMAGES) {
      showTransientNotice(t.imageLimitReached);
      return;
    }

    setInsertingImage(true);
    try {
      const { dataUrl, width, height } = await compressImageFileForPage(file);
      const newImage: PageImageData = {
        id: makeSafeId('img'),
        x: Math.max(24, Math.round((activePage.width - width) / 2)),
        y: Math.max(48, Math.round((activePage.height - height) / 3)),
        width,
        height,
        dataUrl,
      };
      handleCommitChange(activePage.id, {
        ...snapshotFromPage(activePage),
        images: [...existingImages, newImage].slice(0, BLUEPRINT_LIMITS.MAX_IMAGES),
      });
      setTool('pan');
      setAutoSelectImage({ pageId: activePage.id, imageId: newImage.id, nonce: Date.now() });
      setOpenPopover(null);
    } finally {
      setInsertingImage(false);
    }
  };

  // Toggle all study tapes on current page
  const handleSetAllTapesRevealed = (revealed: boolean) => {
    if (!activePage) return;
    const currentTapes = activePage.tapes ?? [];
    if (currentTapes.length === 0) return;
    handleCommitChange(activePage.id, {
      ...snapshotFromPage(activePage),
      tapes: currentTapes.map((tp) => ({ ...tp, revealed })),
    });
  };

  // Handwriting-to-text OCR via server-side Gemini endpoint
  const runHandwritingOcr = async (pageId: string, targetStrokes: StrokeData[]) => {
    const targetPage = mergedPages.find((p) => p.id === pageId) || activePage;
    if (!targetPage) return;
    const imageDataUrl = renderStrokesForOcr(targetStrokes, targetPage.width, targetPage.height);
    if (!imageDataUrl) {
      setOcrState({ open: true, loading: false, text: '', error: '' });
      return;
    }

    setOcrState({ open: true, loading: true, text: '', error: '' });
    try {
      const response = await fetch('/api/recognize-handwriting', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageDataUrl, languageHint: language }),
      });
      const data = (await response.json()) as { text?: string; error?: string };
      if (!response.ok) {
        throw new Error(data.error || t.ocrError);
      }

      const recognized = (data.text || '').trim();
      setOcrState({ open: true, loading: false, text: recognized, error: '' });

      if (recognized) {
        const mergedOcr = targetPage.recognizedText.includes(recognized)
          ? targetPage.recognizedText
          : [targetPage.recognizedText, recognized]
              .filter(Boolean)
              .join('\n')
              .slice(0, BLUEPRINT_LIMITS.MAX_RECOGNIZED_TEXT);
        scheduleCloudSave(targetPage.id, snapshotFromPage(targetPage), mergedOcr);
      }
    } catch (err: unknown) {
      setOcrState({
        open: true,
        loading: false,
        text: '',
        error: err instanceof Error ? err.message : t.ocrError,
      });
    }
  };

  const handleInsertOcrTextBox = (text: string) => {
    if (!activePage || !text.trim()) return;
    const box: TextBoxData = {
      id: makeSafeId('txt'),
      x: 56,
      y: 88,
      width: Math.min(480, activePage.width - 112),
      text: text.trim(),
      fontSize: 16,
      color: activePage.paperColor === 'dark' ? '#F2EFE9' : '#1E1D1A',
      bold: false,
    };
    handleCommitChange(activePage.id, {
      ...snapshotFromPage(activePage),
      textBoxes: [...activePage.textBoxes, box].slice(0, BLUEPRINT_LIMITS.MAX_TEXTBOXES),
    });
    setTool('text');
  };

  const handleExportPng = async () => {
    if (!activePage) return;
    setExportMenuOpen(false);
    setMoreMenuOpen(false);
    setExporting(true);
    try {
      await flushAllPendingSaves();
      await exportPageAsPng(notebook.title, notebook.id, activePage);
    } finally {
      setExporting(false);
    }
  };

  const handleExportPdf = async () => {
    if (mergedPages.length === 0) return;
    setExportMenuOpen(false);
    setMoreMenuOpen(false);
    setExporting(true);
    try {
      await flushAllPendingSaves();
      await exportNotebookAsPdf(notebook.title, notebook.id, mergedPages);
    } finally {
      setExporting(false);
    }
  };

  const currentIdx = mergedPages.findIndex((p) => p.id === activePage?.id);

  const bookSearchMatches = useMemo(() => {
    const q = bookSearchQuery.trim().toLowerCase();
    if (!q) return [];
    return mergedPages
      .map((p) => {
        const textPool = [
          ...p.textBoxes.map((b) => b.text),
          ...(p.stickyNotes ?? []).map((n) => n.text),
          p.recognizedText || '',
        ]
          .join(' ')
          .trim();
        const idx = textPool.toLowerCase().indexOf(q);
        if (idx === -1) return null;
        const start = Math.max(0, idx - 28);
        const snippet = textPool.slice(start, idx + q.length + 48);
        return { page: p, snippet };
      })
      .filter((m): m is { page: NotebookPage; snippet: string } => m !== null);
  }, [mergedPages, bookSearchQuery]);

  const outlinePages = useMemo(
    () => mergedPages.filter((p) => (p.outlineTitle || '').trim().length > 0),
    [mergedPages],
  );

  const drawerPages = useMemo(
    () => (drawerTab === 'bookmarks' ? mergedPages.filter((p) => p.bookmarked) : mergedPages),
    [mergedPages, drawerTab],
  );

  const handleSelectTool = (
    nextTool: ToolType,
    popoverKey?: 'lasso' | 'pen' | 'highlighter' | 'eraser' | 'shape' | 'tape' | 'sticky',
  ) => {
    if (tool === nextTool && popoverKey) {
      setOpenPopover((prev) => (prev === popoverKey ? null : popoverKey));
    } else {
      setTool(nextTool);
      setOpenPopover(null);
    }
  };

  const renderToolbarItem = (id: CustomizableToolId) => {
    switch (id) {
      case 'lasso':
        return (
          <button
            key={id}
            type="button"
            onClick={() => handleSelectTool('lasso', 'lasso')}
            title={t.toolLasso}
            aria-label={t.toolLasso}
            className={`min-h-[40px] px-2 rounded-xl inline-flex items-center justify-center gap-0.5 transition-colors ${
              tool === 'lasso'
                ? 'bg-[#1F4E46] dark:bg-[#52A696] text-[#F6F4EF] dark:text-[#121917] shadow-xs'
                : 'text-[#4D4941] dark:text-[#C4BFB4] hover:bg-[#ECE8DE] dark:hover:bg-[#262522]'
            }`}
          >
            {lassoMode === 'rectangular' ? (
              <BoxSelect className="w-4 h-4" />
            ) : (
              <Lasso className="w-4 h-4" />
            )}
            <ChevronDown className="w-3 h-3 opacity-75" />
          </button>
        );
      case 'pen':
        return (
          <button
            key={id}
            type="button"
            onClick={() => handleSelectTool('pen', 'pen')}
            title={t.toolPen}
            aria-label={t.toolPen}
            className={`relative min-h-[40px] px-2 rounded-xl inline-flex items-center justify-center gap-0.5 transition-colors ${
              tool === 'pen'
                ? 'bg-[#1F4E46] dark:bg-[#52A696] text-[#F6F4EF] dark:text-[#121917] shadow-xs'
                : 'text-[#4D4941] dark:text-[#C4BFB4] hover:bg-[#ECE8DE] dark:hover:bg-[#262522]'
            }`}
          >
            <PenTool className="w-4 h-4" />
            <span
              className="w-2 h-2 rounded-full border border-black/25 shrink-0"
              style={{ backgroundColor: inkColor }}
            />
            <ChevronDown className="w-3 h-3 opacity-75" />
          </button>
        );
      case 'highlighter':
        return (
          <button
            key={id}
            type="button"
            onClick={() => handleSelectTool('highlighter', 'highlighter')}
            title={t.toolHighlighter}
            aria-label={t.toolHighlighter}
            className={`min-h-[40px] px-2 rounded-xl inline-flex items-center justify-center gap-0.5 transition-colors ${
              tool === 'highlighter'
                ? 'bg-[#1F4E46] dark:bg-[#52A696] text-[#F6F4EF] dark:text-[#121917] shadow-xs'
                : 'text-[#4D4941] dark:text-[#C4BFB4] hover:bg-[#ECE8DE] dark:hover:bg-[#262522]'
            }`}
          >
            <Highlighter className="w-4 h-4" />
            <span
              className="w-2 h-2 rounded-full border border-black/20 shrink-0"
              style={{ backgroundColor: highlighterColor }}
            />
            <ChevronDown className="w-3 h-3 opacity-75" />
          </button>
        );
      case 'eraser':
        return (
          <button
            key={id}
            type="button"
            onClick={() => handleSelectTool('eraser', 'eraser')}
            title={t.toolEraser}
            aria-label={t.toolEraser}
            className={`min-h-[40px] px-2 rounded-xl inline-flex items-center justify-center gap-0.5 transition-colors ${
              tool === 'eraser'
                ? 'bg-[#1F4E46] dark:bg-[#52A696] text-[#F6F4EF] dark:text-[#121917] shadow-xs'
                : 'text-[#4D4941] dark:text-[#C4BFB4] hover:bg-[#ECE8DE] dark:hover:bg-[#262522]'
            }`}
          >
            <Eraser className="w-4 h-4" />
            <ChevronDown className="w-3 h-3 opacity-75" />
          </button>
        );
      case 'shape':
        /* Shape — STRICTLY SYMBOL ONLY (no text!) */
        return (
          <button
            key={id}
            type="button"
            onClick={() => handleSelectTool('shape', 'shape')}
            title={t.shapes[shapeKind]}
            aria-label={t.shapes[shapeKind]}
            className={`min-h-[40px] px-2 rounded-xl inline-flex items-center justify-center gap-0.5 transition-colors ${
              tool === 'shape'
                ? 'bg-[#1F4E46] dark:bg-[#52A696] text-[#F6F4EF] dark:text-[#121917] shadow-xs'
                : 'text-[#4D4941] dark:text-[#C4BFB4] hover:bg-[#ECE8DE] dark:hover:bg-[#262522]'
            }`}
          >
            <ShapeSymbol kind={shapeKind} className="w-4 h-4" />
            <ChevronDown className="w-3 h-3 opacity-75" />
          </button>
        );
      case 'tape':
        return (
          <button
            key={id}
            type="button"
            onClick={() => handleSelectTool('tape', 'tape')}
            title={t.toolTape}
            aria-label={t.toolTape}
            className={`min-h-[40px] px-2 rounded-xl inline-flex items-center justify-center gap-0.5 transition-colors ${
              tool === 'tape'
                ? 'bg-[#1F4E46] dark:bg-[#52A696] text-[#F6F4EF] dark:text-[#121917] shadow-xs'
                : 'text-[#4D4941] dark:text-[#C4BFB4] hover:bg-[#ECE8DE] dark:hover:bg-[#262522]'
            }`}
          >
            <StudyTapeIcon className="w-4 h-4" />
            <span
              className="w-2 h-2 rounded-full border border-black/20 shrink-0"
              style={{ backgroundColor: tapeColor }}
            />
            <ChevronDown className="w-3 h-3 opacity-75" />
          </button>
        );
      case 'text':
        return (
          <button
            key={id}
            type="button"
            onClick={() => handleSelectTool('text')}
            title={t.toolText}
            aria-label={t.toolText}
            className={`min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center transition-colors ${
              tool === 'text'
                ? 'bg-[#1F4E46] dark:bg-[#52A696] text-[#F6F4EF] dark:text-[#121917] shadow-xs'
                : 'text-[#4D4941] dark:text-[#C4BFB4] hover:bg-[#ECE8DE] dark:hover:bg-[#262522]'
            }`}
          >
            <Type className="w-4 h-4" />
          </button>
        );
      case 'sticky':
        return (
          <button
            key={id}
            type="button"
            onClick={() => handleSelectTool('sticky', 'sticky')}
            title={t.toolSticky}
            aria-label={t.toolSticky}
            className={`min-h-[40px] px-2 rounded-xl inline-flex items-center justify-center gap-0.5 transition-colors ${
              tool === 'sticky'
                ? 'bg-[#1F4E46] dark:bg-[#52A696] text-[#F6F4EF] dark:text-[#121917] shadow-xs'
                : 'text-[#4D4941] dark:text-[#C4BFB4] hover:bg-[#ECE8DE] dark:hover:bg-[#262522]'
            }`}
          >
            <StickyNote className="w-4 h-4" />
            <span
              className="w-2 h-2 rounded-full border border-black/20 shrink-0"
              style={{ backgroundColor: stickyColor }}
            />
            <ChevronDown className="w-3 h-3 opacity-75" />
          </button>
        );
      case 'image':
        return (
          <label
            key={id}
            htmlFor="kertas-insert-image-input"
            title={t.toolImage}
            aria-label={t.toolImage}
            className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-[#4D4941] dark:text-[#C4BFB4] hover:bg-[#ECE8DE] dark:hover:bg-[#262522] cursor-pointer transition-colors"
          >
            {insertingImage ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <ImagePlus className="w-4 h-4" />
            )}
          </label>
        );
      case 'pan':
        return (
          <button
            key={id}
            type="button"
            onClick={() => handleSelectTool('pan')}
            title={t.toolPan}
            aria-label={t.toolPan}
            className={`min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center transition-colors ${
              tool === 'pan'
                ? 'bg-[#1F4E46] dark:bg-[#52A696] text-[#F6F4EF] dark:text-[#121917] shadow-xs'
                : 'text-[#4D4941] dark:text-[#C4BFB4] hover:bg-[#ECE8DE] dark:hover:bg-[#262522]'
            }`}
          >
            <Hand className="w-4 h-4" />
          </button>
        );
      case 'palmRejection':
        return (
          <button
            key={id}
            type="button"
            onClick={() => setPalmRejection((v) => !v)}
            title={palmRejection ? t.palmRejectionOn : t.palmRejectionOff}
            aria-label={t.stylusOnlyHint}
            className={`min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center transition-colors ${
              palmRejection
                ? 'bg-[#1F4E46]/15 dark:bg-[#52A696]/20 text-[#1F4E46] dark:text-[#78C7B8]'
                : 'text-[#4D4941] dark:text-[#C4BFB4] hover:bg-[#ECE8DE] dark:hover:bg-[#262522]'
            }`}
          >
            <HandMetal className="w-4 h-4" />
          </button>
        );
    }
  };

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-[#E7E3DA] dark:bg-[#0E0E0D] text-[#1E1D1A] dark:text-[#F2EFE9]">
      {/* Row 1: Compact GoodNotes Document Header */}
      <header className="h-11 shrink-0 px-2 sm:px-3.5 border-b border-[#DED9CD] dark:border-[#262522] bg-[#FDFCF9] dark:bg-[#191816] flex items-center justify-between gap-2 z-30">
        {/* Left: Back + Title + Page Number */}
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <button
            type="button"
            onClick={() => void handleBack()}
            className="min-h-[38px] min-w-[38px] rounded-xl text-[#4D4941] dark:text-[#C4BFB4] hover:bg-[#EFEBE2] dark:hover:bg-[#272522] flex items-center justify-center shrink-0"
            title={t.backToLibrary}
            aria-label={t.backToLibrary}
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          <div className="flex items-baseline gap-2 min-w-0">
            <h1 className="font-display text-sm font-semibold truncate max-w-[150px] sm:max-w-[280px]">
              {notebook.title}
            </h1>
            {activePage && (
              <button
                type="button"
                onClick={() => {
                  setPagesDrawerOpen((v) => !v);
                  setSearchDrawerOpen(false);
                }}
                className="font-mono-num text-[11px] font-medium text-[#757066] dark:text-[#969186] hover:text-[#1F4E46] dark:hover:text-[#52A696] whitespace-nowrap shrink-0"
              >
                {currentIdx + 1} / {mergedPages.length}
              </button>
            )}
            {canEdit && syncState !== 'synced' && (
              <span className="hidden md:inline text-[10px] text-[#787368] dark:text-[#969186]">
                {syncState === 'saving' ? t.syncSaving : t.syncError}
              </span>
            )}
          </div>
        </div>

        {/* Right: Live Presence Avatars + Minimal Document Actions */}
        <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
          {otherCollaborators.length > 0 && (
            <div
              className="hidden sm:flex items-center -space-x-1.5 mr-1"
              title={t.liveActiveNow(otherCollaborators.length + (user ? 1 : 0))}
            >
              {otherCollaborators.slice(0, 3).map((member) => (
                <div
                  key={member.uid}
                  title={`${member.displayName} · ${t.onPageNum(member.activePageNumber)}`}
                  className="w-6 h-6 rounded-full ring-2 bg-[#FDFCF9] dark:bg-[#191816] flex items-center justify-center overflow-hidden text-[10px] font-semibold text-white shrink-0"
                  style={{
                    borderColor: member.color,
                    boxShadow: `0 0 0 2px ${member.color}`,
                    backgroundColor: member.photoURL ? undefined : member.color,
                  }}
                >
                  {member.photoURL ? (
                    <img
                      src={member.photoURL}
                      alt={member.displayName}
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <span>{(member.displayName || 'U').slice(0, 1).toUpperCase()}</span>
                  )}
                </div>
              ))}
              {otherCollaborators.length > 3 && (
                <div className="w-6 h-6 rounded-full bg-[#ECE8DE] dark:bg-[#2E2C28] text-[10px] font-mono-num font-semibold text-[#4D4941] dark:text-[#D5D0C5] flex items-center justify-center ring-2 ring-[#FDFCF9] dark:ring-[#191816]">
                  +{otherCollaborators.length - 3}
                </div>
              )}
            </div>
          )}

          {!user && onRequestSignIn && !canSignInToEdit && (
            <button
              type="button"
              onClick={async () => {
                setSigningInToEdit(true);
                try {
                  await onRequestSignIn();
                } finally {
                  setSigningInToEdit(false);
                }
              }}
              disabled={signingInToEdit}
              className="min-h-[32px] px-2.5 mr-1 rounded-xl border border-[#DDD8CC] dark:border-[#34322E] text-xs font-medium text-[#1F4E46] dark:text-[#78C7B8] hover:bg-[#EFEBE2] dark:hover:bg-[#272522] inline-flex items-center gap-1.5"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>{t.signInShortBtn}</span>
            </button>
          )}

          {activePage && (
            <>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => void handleToggleBookmark()}
                  title={activePage.bookmarked ? t.bookmarked : t.bookmarkPage}
                  aria-label={t.bookmarkPage}
                  className={`min-h-[36px] min-w-[36px] rounded-xl flex items-center justify-center transition-colors ${
                    activePage.bookmarked
                      ? 'text-[#1F4E46] dark:text-[#52A696] bg-[#1F4E46]/10 dark:bg-[#52A696]/15'
                      : 'text-[#5A564D] dark:text-[#B5B0A4] hover:bg-[#EFEBE2] dark:hover:bg-[#272522]'
                  }`}
                >
                  <Bookmark className={`w-4 h-4 ${activePage.bookmarked ? 'fill-current' : ''}`} />
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setSearchDrawerOpen((v) => !v);
                  setPagesDrawerOpen(false);
                }}
                title={t.searchInBook}
                aria-label={t.searchInBook}
                className={`min-h-[36px] min-w-[36px] rounded-xl flex items-center justify-center transition-colors ${
                  searchDrawerOpen
                    ? 'text-[#1F4E46] dark:text-[#52A696] bg-[#1F4E46]/10 dark:bg-[#52A696]/15'
                    : 'text-[#5A564D] dark:text-[#B5B0A4] hover:bg-[#EFEBE2] dark:hover:bg-[#272522]'
                }`}
              >
                <Search className="w-4 h-4" />
              </button>

              {canEdit && (
                <button
                  type="button"
                  onClick={() => setTemplateSheet({ open: true, mode: 'add' })}
                  title={t.addPage}
                  aria-label={t.addPage}
                  className="min-h-[36px] min-w-[36px] rounded-xl flex items-center justify-center text-[#5A564D] dark:text-[#B5B0A4] hover:bg-[#EFEBE2] dark:hover:bg-[#272522]"
                >
                  <Plus className="w-4 h-4" />
                </button>
              )}

              {/* Share, Collaborate & Export Menu */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setExportMenuOpen((v) => !v);
                    setMoreMenuOpen(false);
                  }}
                  disabled={exporting}
                  title={isOwner ? t.shareAndCollaborate : t.exportTitle}
                  aria-label={isOwner ? t.shareAndCollaborate : t.exportTitle}
                  className={`min-h-[36px] min-w-[36px] rounded-xl flex items-center justify-center transition-colors ${
                    exportMenuOpen
                      ? 'text-[#1F4E46] dark:text-[#52A696] bg-[#1F4E46]/10 dark:bg-[#52A696]/15'
                      : 'text-[#5A564D] dark:text-[#B5B0A4] hover:bg-[#EFEBE2] dark:hover:bg-[#272522]'
                  }`}
                >
                  {exporting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Share className="w-4 h-4" />
                  )}
                </button>
                {exportMenuOpen && (
                  <>
                    <div className="fixed inset-0 z-30" onClick={() => setExportMenuOpen(false)} />
                    <div className="absolute right-0 top-10 z-40 w-60 rounded-2xl border border-[#DED9CD] dark:border-[#2E2C28] bg-[#FDFCF9] dark:bg-[#1E1D1B] shadow-2xl py-1.5 text-sm">
                      {isOwner && user && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setExportMenuOpen(false);
                              setShareModalOpen(true);
                            }}
                            className="w-full px-3.5 py-2.5 text-left flex items-center gap-2.5 font-medium text-[#1F4E46] dark:text-[#78C7B8] hover:bg-[#F2EFE7] dark:hover:bg-[#2A2825]"
                          >
                            <Users className="w-4 h-4" />
                            <span>{t.shareAndCollaborate}</span>
                          </button>
                          <div className="my-1 border-t border-[#EAE6DC] dark:border-[#2C2A26]" />
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleExportPng()}
                        className="w-full px-3.5 py-2.5 text-left flex items-center gap-2.5 hover:bg-[#F2EFE7] dark:hover:bg-[#2A2825]"
                      >
                        <ImageIcon className="w-4 h-4 text-[#1F4E46] dark:text-[#52A696]" />
                        <span>{t.exportCurrentPng}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleExportPdf()}
                        className="w-full px-3.5 py-2.5 text-left flex items-center gap-2.5 hover:bg-[#F2EFE7] dark:hover:bg-[#2A2825]"
                      >
                        <FileDown className="w-4 h-4 text-[#1F4E46] dark:text-[#52A696]" />
                        <span>{t.exportFullPdf}</span>
                      </button>
                    </div>
                  </>
                )}
              </div>

              {/* GoodNotes-Style More (...) Document & Page Menu */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setMoreMenuOpen((v) => !v);
                    setExportMenuOpen(false);
                  }}
                  title={t.settingsSection}
                  aria-label={t.settingsSection}
                  className={`min-h-[36px] min-w-[36px] rounded-xl flex items-center justify-center transition-colors ${
                    moreMenuOpen
                      ? 'text-[#1F4E46] dark:text-[#52A696] bg-[#1F4E46]/10 dark:bg-[#52A696]/15'
                      : 'text-[#5A564D] dark:text-[#B5B0A4] hover:bg-[#EFEBE2] dark:hover:bg-[#272522]'
                  }`}
                >
                  <MoreHorizontal className="w-4 h-4" />
                </button>
                <EditorMoreMenu
                  open={moreMenuOpen}
                  notebookTitle={notebook.title}
                  currentPageNumber={currentIdx + 1}
                  totalPages={mergedPages.length}
                  isBookmarked={Boolean(activePage.bookmarked)}
                  hasOutlineTitle={Boolean((activePage.outlineTitle || '').trim())}
                  currentRotation={activePage.rotation ?? 0}
                  canDeletePage={mergedPages.length > 1}
                  hasCopiedPage={Boolean(copiedPage)}
                  readOnly={effectiveReadOnly}
                  canEdit={canEdit}
                  canRename={isOwner}
                  alignObjects={alignObjects}
                  showStickyNotes={showStickyNotes}
                  scrollDirection={scrollDirection}
                  theme={theme}
                  t={t}
                  onClose={() => setMoreMenuOpen(false)}
                  onOpenSearch={() => {
                    setSearchDrawerOpen(true);
                    setPagesDrawerOpen(false);
                  }}
                  onToggleReadOnly={() => setReadOnly((v) => !v)}
                  onOpenDocumentInfo={() => setDocInfoOpen(true)}
                  onOpenRename={() => setRenameOpen(true)}
                  onToggleBookmark={() => void handleToggleBookmark()}
                  onCopyPage={handleCopyPage}
                  onPastePage={() => void handlePastePage()}
                  onDuplicatePage={() => void handleDuplicatePage()}
                  onRotatePage={(rot) => void handleRotatePage(rot)}
                  onOpenOutlineModal={() => setOutlineTargetPage(activePage)}
                  onOpenChangeTemplate={() => setTemplateSheet({ open: true, mode: 'change' })}
                  onOpenGoToPage={() => setGoToPageOpen(true)}
                  onOpenDeleteSpecific={() => setDeleteSpecificOpen(true)}
                  onOpenClearPage={() => setConfirmClearOpen(true)}
                  onOpenMoveToTrash={() => setConfirmDeletePage(activePage)}
                  onToggleAlignObjects={() => setAlignObjects((v) => !v)}
                  onToggleShowStickyNotes={() => setShowStickyNotes((v) => !v)}
                  onChangeScrollDirection={setScrollDirection}
                  onOpenToolbarCustomization={() => setToolbarCustomOpen(true)}
                  onToggleTheme={onToggleTheme}
                />
              </div>
            </>
          )}
        </div>
      </header>

      {/* Row 2: Single-Row GoodNotes Compact Icon-Only Writing Toolbar OR Calm Read-Only / Viewer Bar */}
      <div className="relative shrink-0 border-b border-[#DED9CD] dark:border-[#262522] bg-[#F8F6F0] dark:bg-[#151513] z-20">
        {/* Stable native image file input */}
        <input
          ref={imageInputRef}
          id="kertas-insert-image-input"
          type="file"
          accept="image/*"
          onChange={(e) => void handleInsertImageFile(e)}
          className="sr-only"
        />

        {effectiveReadOnly ? (
          <div className="h-12 px-2 sm:px-3.5 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                setPagesDrawerOpen((v) => !v);
                setSearchDrawerOpen(false);
              }}
              title={t.pagesDrawerTitle}
              aria-label={t.pagesDrawerTitle}
              className={`min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center transition-colors shrink-0 ${
                pagesDrawerOpen
                  ? 'bg-[#1F4E46]/12 dark:bg-[#52A696]/20 text-[#1F4E46] dark:text-[#78C7B8]'
                  : 'text-[#4D4941] dark:text-[#C4BFB4] hover:bg-[#ECE8DE] dark:hover:bg-[#262522]'
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-2 min-w-0 text-xs font-medium text-[#1F4E46] dark:text-[#78C7B8]">
              <BookOpen className="w-4 h-4 shrink-0" />
              <span className="truncate">
                {canSignInToEdit && onRequestSignIn
                  ? t.signInToEditBanner
                  : !canEdit
                    ? t.viewerModeBanner
                    : t.readOnlyActiveBanner}
              </span>
            </div>

            {canSignInToEdit && onRequestSignIn ? (
              <button
                type="button"
                disabled={signingInToEdit}
                onClick={async () => {
                  setSigningInToEdit(true);
                  try {
                    await onRequestSignIn();
                  } finally {
                    setSigningInToEdit(false);
                  }
                }}
                className="min-h-[34px] px-3.5 rounded-xl bg-[#1F4E46] dark:bg-[#52A696] text-[#F6F4EF] dark:text-[#121917] text-xs font-semibold shrink-0 hover:opacity-92 disabled:opacity-60 inline-flex items-center gap-1.5 transition-opacity"
              >
                {signingInToEdit ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <LogIn className="w-3.5 h-3.5" />
                )}
                <span>{t.signInToEditBtn}</span>
              </button>
            ) : canEdit ? (
              <button
                type="button"
                onClick={() => setReadOnly(false)}
                className="min-h-[34px] px-3.5 rounded-xl bg-[#1F4E46] dark:bg-[#52A696] text-[#F6F4EF] dark:text-[#121917] text-xs font-semibold shrink-0 hover:opacity-92 transition-opacity"
              >
                {t.exitReadOnly}
              </button>
            ) : (
              <span className="text-[11px] font-medium text-[#757066] dark:text-[#969186] shrink-0 px-2">
                {t.roleViewer}
              </span>
            )}
          </div>
        ) : (
          <div className="h-12 px-2 sm:px-3.5 flex items-center justify-between gap-2 overflow-x-auto no-scrollbar">
            {/* Left: Pages Grid + AI OCR Icon */}
            <div className="flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setPagesDrawerOpen((v) => !v);
                  setSearchDrawerOpen(false);
                }}
                title={t.pagesDrawerTitle}
                aria-label={t.pagesDrawerTitle}
                className={`min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center transition-colors ${
                  pagesDrawerOpen
                    ? 'bg-[#1F4E46]/12 dark:bg-[#52A696]/20 text-[#1F4E46] dark:text-[#78C7B8]'
                    : 'text-[#4D4941] dark:text-[#C4BFB4] hover:bg-[#ECE8DE] dark:hover:bg-[#262522]'
                }`}
              >
                <LayoutGrid className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => activePage && void runHandwritingOcr(activePage.id, activePage.strokes)}
                disabled={!activePage || activePage.strokes.length === 0}
                title={t.ocrPageBtn}
                aria-label={t.ocrPageBtn}
                className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-[#1F4E46] dark:text-[#78C7B8] hover:bg-[#1F4E46]/10 dark:hover:bg-[#52A696]/18 disabled:opacity-35 transition-colors"
              >
                <Sparkles className="w-4 h-4" />
              </button>
            </div>

            {/* Center: Customizable Compact GoodNotes Icon-Only Tool Strip */}
            <div className="flex items-center gap-1 shrink-0">
              {toolbarConfig
                .filter((item) => item.visible && item.id !== 'pan' && item.id !== 'palmRejection')
                .map((item) => renderToolbarItem(item.id))}
            </div>

            {/* Right: Pan + Stylus-Only Palm Rejection (respecting visibility & order) */}
            <div className="flex items-center gap-0.5 shrink-0">
              {toolbarConfig
                .filter((item) => item.visible && (item.id === 'pan' || item.id === 'palmRejection'))
                .map((item) => renderToolbarItem(item.id))}
            </div>
          </div>
        )}

        {/* Contextual Tool Popovers */}
        {openPopover && (
          <>
            <div className="fixed inset-0 z-20" onClick={() => setOpenPopover(null)} />
            <div className="absolute left-1/2 -translate-x-1/2 top-13 z-30 w-[min(92vw,340px)] rounded-2xl border border-[#DED9CD] dark:border-[#2E2C28] bg-[#FDFCF9] dark:bg-[#1E1D1B] shadow-2xl p-4 space-y-3.5">
              {/* 1. GoodNotes-Style Lasso Selection Popover */}
              {openPopover === 'lasso' && (
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold text-[#1E1D1A] dark:text-[#F2EFE9]">
                    {t.lassoSelectionTitle}
                  </h3>
                  <div className="space-y-1.5">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#7A756A] dark:text-[#969186]">
                      {t.lassoTypeLabel}
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setLassoMode('freehand')}
                        className={`py-2.5 px-3 rounded-xl flex flex-col items-center gap-1.5 text-xs font-medium transition-colors border ${
                          lassoMode === 'freehand'
                            ? 'border-[#1F4E46] dark:border-[#52A696] bg-[#1F4E46]/10 dark:bg-[#52A696]/18 text-[#1F4E46] dark:text-[#78C7B8]'
                            : 'border-[#E6E2D8] dark:border-[#2D2B27] bg-[#F5F2EB] dark:bg-[#252420] text-[#5A564D] dark:text-[#B5B0A4]'
                        }`}
                      >
                        <Lasso className="w-5 h-5" />
                        <span>{t.lassoFreehand}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setLassoMode('rectangular')}
                        className={`py-2.5 px-3 rounded-xl flex flex-col items-center gap-1.5 text-xs font-medium transition-colors border ${
                          lassoMode === 'rectangular'
                            ? 'border-[#1F4E46] dark:border-[#52A696] bg-[#1F4E46]/10 dark:bg-[#52A696]/18 text-[#1F4E46] dark:text-[#78C7B8]'
                            : 'border-[#E6E2D8] dark:border-[#2D2B27] bg-[#F5F2EB] dark:bg-[#252420] text-[#5A564D] dark:text-[#B5B0A4]'
                        }`}
                      >
                        <BoxSelect className="w-5 h-5" />
                        <span>{t.lassoRectangular}</span>
                      </button>
                    </div>
                  </div>

                  <div className="pt-1 border-t border-[#EAE6DC] dark:border-[#2C2A26] space-y-0.5">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#7A756A] dark:text-[#969186] mb-1">
                      {t.lassoIncludedLabel}
                    </p>
                    <ToggleSwitch
                      checked={lassoFilter.handwriting}
                      onChange={() =>
                        setLassoFilter((f) => ({ ...f, handwriting: !f.handwriting }))
                      }
                      label={t.lassoFilterHandwriting}
                    />
                    <ToggleSwitch
                      checked={lassoFilter.images}
                      onChange={() => setLassoFilter((f) => ({ ...f, images: !f.images }))}
                      label={t.lassoFilterImages}
                    />
                    <ToggleSwitch
                      checked={lassoFilter.shapes}
                      onChange={() => setLassoFilter((f) => ({ ...f, shapes: !f.shapes }))}
                      label={t.lassoFilterShapes}
                    />
                    <ToggleSwitch
                      checked={lassoFilter.textBoxes}
                      onChange={() =>
                        setLassoFilter((f) => ({ ...f, textBoxes: !f.textBoxes }))
                      }
                      label={t.lassoFilterTextBoxes}
                    />
                    <ToggleSwitch
                      checked={lassoFilter.tapes}
                      onChange={() => setLassoFilter((f) => ({ ...f, tapes: !f.tapes }))}
                      label={t.lassoFilterTape}
                    />
                    <ToggleSwitch
                      checked={lassoFilter.stickyNotes}
                      onChange={() =>
                        setLassoFilter((f) => ({ ...f, stickyNotes: !f.stickyNotes }))
                      }
                      label={t.lassoFilterStickyNotes}
                    />
                  </div>
                </div>
              )}

              {/* 2. Pen Popover (with Draw & Hold Shape Snap toggle) */}
              {openPopover === 'pen' && (
                <div className="space-y-3.5">
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'fountain', label: t.penFountain },
                        { id: 'ballpoint', label: t.penBallpoint },
                        { id: 'brush', label: t.penBrush },
                      ] as const
                    ).map((ps) => (
                      <button
                        key={ps.id}
                        type="button"
                        onClick={() => setPenStyle(ps.id)}
                        className={`min-h-[36px] rounded-xl text-xs font-medium transition-colors ${
                          penStyle === ps.id
                            ? 'bg-[#1F4E46] dark:bg-[#52A696] text-[#F6F4EF] dark:text-[#121917]'
                            : 'bg-[#F2EFE8] dark:bg-[#262522] text-[#4D4941] dark:text-[#C4BFB4]'
                        }`}
                      >
                        {ps.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {PEN_COLORS.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setInkColor(c)}
                          className={`w-7 h-7 rounded-full border border-black/15 ${
                            inkColor.toLowerCase() === c.toLowerCase()
                              ? 'ring-2 ring-[#1F4E46] dark:ring-[#52A696] ring-offset-2 ring-offset-[#FDFCF9] dark:ring-offset-[#1E1D1B]'
                              : ''
                          }`}
                          style={{ backgroundColor: c }}
                          aria-label={c}
                        />
                      ))}
                    </div>
                    <input
                      type="color"
                      value={inkColor}
                      onChange={(e) => setInkColor(e.target.value)}
                      className="w-8 h-8 rounded-lg cursor-pointer bg-transparent border-0"
                    />
                  </div>
                  <div className="flex items-center gap-2.5">
                    {PEN_WIDTHS.map((w) => (
                      <button
                        key={w}
                        type="button"
                        onClick={() => setStrokeWidth(w)}
                        className={`flex-1 min-h-[36px] rounded-xl border flex items-center justify-center ${
                          strokeWidth === w
                            ? 'border-[#1F4E46] dark:border-[#52A696] bg-[#1F4E46]/10'
                            : 'border-[#E4E0D6] dark:border-[#2E2C28]'
                        }`}
                      >
                        <span
                          className="rounded-full bg-current"
                          style={{ width: `${w * 3}px`, height: `${w * 2}px` }}
                        />
                      </button>
                    ))}
                  </div>
                  <div className="pt-2 border-t border-[#EAE6DC] dark:border-[#2C2A26]">
                    <ToggleSwitch
                      checked={drawAndHoldEnabled}
                      onChange={() => setDrawAndHoldEnabled((v) => !v)}
                      label={t.drawAndHoldLabel}
                    />
                  </div>
                </div>
              )}

              {/* 3. Highlighter Popover */}
              {openPopover === 'highlighter' && (
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    {HIGHLIGHTER_COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setHighlighterColor(c)}
                        className={`w-8 h-8 rounded-full border border-black/10 ${
                          highlighterColor === c
                            ? 'ring-2 ring-[#1F4E46] dark:ring-[#52A696] ring-offset-2 ring-offset-[#FDFCF9] dark:ring-offset-[#1E1D1B]'
                            : ''
                        }`}
                        style={{ backgroundColor: c }}
                        aria-label={c}
                      />
                    ))}
                  </div>
                  <div className="flex items-center gap-2">
                    {HIGHLIGHTER_WIDTHS.map((w) => (
                      <button
                        key={w}
                        type="button"
                        onClick={() => setHighlighterWidth(w)}
                        className={`flex-1 min-h-[36px] rounded-xl border flex items-center justify-center ${
                          highlighterWidth === w
                            ? 'border-[#1F4E46] dark:border-[#52A696] bg-[#1F4E46]/10'
                            : 'border-[#E4E0D6] dark:border-[#2E2C28]'
                        }`}
                      >
                        <span
                          className="rounded-full"
                          style={{
                            width: '28px',
                            height: `${Math.round(w / 2.6)}px`,
                            backgroundColor: highlighterColor,
                          }}
                        />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* 4. Eraser Popover */}
              {openPopover === 'eraser' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setEraserMode('stroke')}
                      className={`min-h-[38px] rounded-xl text-xs font-medium ${
                        eraserMode === 'stroke'
                          ? 'bg-[#1F4E46] dark:bg-[#52A696] text-white dark:text-[#121917]'
                          : 'bg-[#F2EFE8] dark:bg-[#262522]'
                      }`}
                    >
                      {t.eraserStroke}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEraserMode('precision')}
                      className={`min-h-[38px] rounded-xl text-xs font-medium ${
                        eraserMode === 'precision'
                          ? 'bg-[#1F4E46] dark:bg-[#52A696] text-white dark:text-[#121917]'
                          : 'bg-[#F2EFE8] dark:bg-[#262522]'
                      }`}
                    >
                      {t.eraserPrecision}
                    </button>
                  </div>
                  <input
                    type="range"
                    min={8}
                    max={44}
                    value={eraserSize}
                    onChange={(e) => setEraserSize(Number(e.target.value))}
                    className="w-full accent-[#1F4E46] dark:accent-[#52A696]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setOpenPopover(null);
                      setConfirmClearOpen(true);
                    }}
                    className="w-full min-h-[40px] rounded-xl border border-red-300 dark:border-red-900 text-red-700 dark:text-red-400 text-xs font-semibold hover:bg-red-50 dark:hover:bg-red-950/30 inline-flex items-center justify-center gap-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{t.clearPage}</span>
                  </button>
                </div>
              )}

              {/* 5. Shape Popover — STRICTLY GEOMETRIC SYMBOLS ONLY (ZERO VISIBLE TEXT LABELS!) */}
              {openPopover === 'shape' && (
                <div className="space-y-3.5">
                  <div className="grid grid-cols-5 gap-1.5">
                    {(['line', 'arrow', 'rectangle', 'ellipse', 'triangle'] as ShapeKind[]).map(
                      (sk) => (
                        <button
                          key={sk}
                          type="button"
                          onClick={() => setShapeKind(sk)}
                          title={t.shapes[sk]}
                          aria-label={t.shapes[sk]}
                          className={`min-h-[44px] rounded-xl flex items-center justify-center transition-colors ${
                            shapeKind === sk
                              ? 'bg-[#1F4E46] dark:bg-[#52A696] text-[#F6F4EF] dark:text-[#121917]'
                              : 'bg-[#F2EFE8] dark:bg-[#262522] text-[#3D3A33] dark:text-[#D5D0C5] hover:bg-[#E7E2D7] dark:hover:bg-[#312F2B]'
                          }`}
                        >
                          <ShapeSymbol kind={sk} className="w-5 h-5" />
                        </button>
                      ),
                    )}
                  </div>

                  {/* Color Swatches */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {PEN_COLORS.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setInkColor(c)}
                          className={`w-7 h-7 rounded-full border border-black/15 ${
                            inkColor.toLowerCase() === c.toLowerCase()
                              ? 'ring-2 ring-[#1F4E46] dark:ring-[#52A696] ring-offset-2 ring-offset-[#FDFCF9] dark:ring-offset-[#1E1D1B]'
                              : ''
                          }`}
                          style={{ backgroundColor: c }}
                          aria-label={c}
                        />
                      ))}
                    </div>
                    {/* Soft Fill icon toggle (symbol only — filled vs outlined square) */}
                    <button
                      type="button"
                      onClick={() => setShapeFillEnabled((v) => !v)}
                      title={t.shapeFillLabel}
                      aria-label={t.shapeFillLabel}
                      className={`min-h-[34px] min-w-[34px] rounded-xl border flex items-center justify-center transition-colors ${
                        shapeFillEnabled
                          ? 'border-[#1F4E46] dark:border-[#52A696] bg-[#1F4E46]/15 dark:bg-[#52A696]/20 text-[#1F4E46] dark:text-[#78C7B8]'
                          : 'border-[#E4E0D6] dark:border-[#2E2C28] text-[#5A564D] dark:text-[#B5B0A4]'
                      }`}
                    >
                      <svg viewBox="0 0 24 24" className="w-4 h-4">
                        <rect
                          x="4"
                          y="4"
                          width="16"
                          height="16"
                          rx="3"
                          fill={shapeFillEnabled ? 'currentColor' : 'none'}
                          fillOpacity={shapeFillEnabled ? '0.35' : '0'}
                          stroke="currentColor"
                          strokeWidth="2"
                        />
                      </svg>
                    </button>
                  </div>

                  {/* Visual Stroke Thickness Dots */}
                  <div className="flex items-center gap-2.5">
                    {PEN_WIDTHS.map((w) => (
                      <button
                        key={w}
                        type="button"
                        onClick={() => setStrokeWidth(w)}
                        aria-label={`${w}px`}
                        className={`flex-1 min-h-[36px] rounded-xl border flex items-center justify-center ${
                          strokeWidth === w
                            ? 'border-[#1F4E46] dark:border-[#52A696] bg-[#1F4E46]/10'
                            : 'border-[#E4E0D6] dark:border-[#2E2C28]'
                        }`}
                      >
                        <span
                          className="rounded-full bg-current"
                          style={{ width: `${w * 3}px`, height: `${w * 2}px` }}
                        />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* 6. Study Tape Popover */}
              {openPopover === 'tape' && (
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    {TAPE_COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setTapeColor(c)}
                        className={`flex-1 h-8 rounded-xl border border-black/10 ${
                          tapeColor === c
                            ? 'ring-2 ring-[#1F4E46] dark:ring-[#52A696] ring-offset-2 ring-offset-[#FDFCF9] dark:ring-offset-[#1E1D1B]'
                            : ''
                        }`}
                        style={{ backgroundColor: c }}
                        aria-label={c}
                      />
                    ))}
                  </div>

                  {/* Tape Pattern Visual Swatches */}
                  <div className="grid grid-cols-3 gap-2">
                    {(['stripes', 'dots', 'solid'] as TapePattern[]).map((pat) => (
                      <button
                        key={pat}
                        type="button"
                        onClick={() => setTapePattern(pat)}
                        aria-label={pat}
                        className={`h-9 rounded-xl border overflow-hidden flex items-center justify-center ${
                          tapePattern === pat
                            ? 'border-[#1F4E46] dark:border-[#52A696] ring-2 ring-[#1F4E46]/30'
                            : 'border-[#E4E0D6] dark:border-[#2E2C28]'
                        }`}
                        style={{
                          backgroundColor: tapeColor,
                          backgroundImage:
                            pat === 'stripes'
                              ? 'repeating-linear-gradient(135deg, rgba(255,255,255,0.35) 0 4px, transparent 4px 10px)'
                              : pat === 'dots'
                                ? 'radial-gradient(rgba(255,255,255,0.5) 1.5px, transparent 1.5px)'
                                : 'none',
                          backgroundSize: pat === 'dots' ? '8px 8px' : undefined,
                        }}
                      />
                    ))}
                  </div>

                  {/* Active Recall Bulk Actions */}
                  <div className="grid grid-cols-2 gap-2 pt-1 border-t border-[#EAE6DC] dark:border-[#2C2A26]">
                    <button
                      type="button"
                      onClick={() => handleSetAllTapesRevealed(false)}
                      className="min-h-[38px] rounded-xl bg-[#F2EFE8] dark:bg-[#262522] hover:bg-[#E7E2D7] dark:hover:bg-[#312F2B] text-xs font-medium inline-flex items-center justify-center gap-1.5"
                    >
                      <EyeOff className="w-3.5 h-3.5" />
                      <span>{t.tapeHideAll}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSetAllTapesRevealed(true)}
                      className="min-h-[38px] rounded-xl bg-[#F2EFE8] dark:bg-[#262522] hover:bg-[#E7E2D7] dark:hover:bg-[#312F2B] text-xs font-medium inline-flex items-center justify-center gap-1.5"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>{t.tapeRevealAll}</span>
                    </button>
                  </div>
                </div>
              )}

              {/* 7. Sticky Note Popover */}
              {openPopover === 'sticky' && (
                <div className="flex items-center justify-between gap-2.5">
                  {STICKY_NOTE_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => {
                        setStickyColor(c);
                        setOpenPopover(null);
                      }}
                      className={`w-10 h-10 rounded-xl border border-black/12 shadow-xs transition-transform ${
                        stickyColor === c
                          ? 'scale-105 ring-2 ring-[#1F4E46] dark:ring-[#52A696] ring-offset-2 ring-offset-[#FDFCF9] dark:ring-offset-[#1E1D1B]'
                          : 'hover:scale-105'
                      }`}
                      style={{ backgroundColor: c }}
                      aria-label={c}
                    />
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* Main Continuous Multi-Page Stage + Slide-Over Drawers */}
      <div className="relative flex-1 flex overflow-hidden">
        {loadingPages || !activePage ? (
          <div className="flex-1 flex items-center justify-center text-sm text-[#666258] dark:text-[#A09B90] gap-2">
            <Loader2 className="w-5 h-5 animate-spin text-[#1F4E46] dark:text-[#52A696]" />
          </div>
        ) : (
          <NotebookCanvas
            notebookId={notebook.id}
            pages={mergedPages}
            activePageId={activePage.id}
            scrollRequest={scrollRequest}
            scrollDirection={scrollDirection}
            readOnly={effectiveReadOnly}
            alignObjects={alignObjects}
            showStickyNotes={showStickyNotes}
            tool={tool}
            penStyle={penStyle}
            inkColor={inkColor}
            strokeWidth={strokeWidth}
            highlighterColor={highlighterColor}
            highlighterWidth={highlighterWidth}
            eraserMode={eraserMode}
            eraserSize={eraserSize}
            shapeKind={shapeKind}
            shapeFillEnabled={shapeFillEnabled}
            drawAndHoldEnabled={drawAndHoldEnabled}
            lassoMode={lassoMode}
            lassoFilter={lassoFilter}
            tapeColor={tapeColor}
            tapePattern={tapePattern}
            stickyColor={stickyColor}
            palmRejection={palmRejection}
            zoom={zoom}
            canUndo={canEdit && activeUndoStack.length > 0}
            canRedo={canEdit && activeRedoStack.length > 0}
            autoSelectImage={autoSelectImage}
            t={t}
            onZoomChange={setZoom}
            onUndo={handleUndo}
            onRedo={handleRedo}
            onActivePageChange={setActivePageId}
            onCommitChange={handleCommitChange}
            onOcrSelectedStrokes={(pageId, selected) => void runHandwritingOcr(pageId, selected)}
            onNotify={showTransientNotice}
          />
        )}

        {/* Transient notice toast */}
        {noticeText && (
          <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-30 px-3.5 py-2 rounded-xl bg-[#1E1D1A] dark:bg-[#F2EFE9] text-[#F6F4EF] dark:text-[#141413] text-xs font-medium shadow-lg">
            {noticeText}
          </div>
        )}

        {/* Slide-Over Pages, Outline (Daftar Isi) & Bookmarks Drawer */}
        {pagesDrawerOpen && (
          <aside className="absolute left-0 inset-y-0 z-30 w-72 sm:w-80 border-r border-[#DED9CD] dark:border-[#262522] bg-[#FDFCF9]/98 dark:bg-[#1A1917]/98 backdrop-blur-md flex flex-col shadow-xl">
            <div className="px-3 py-3 border-b border-[#EAE6DC] dark:border-[#262522] flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-0.5 p-0.5 rounded-lg bg-[#F0ECE3] dark:bg-[#252420] min-w-0">
                <button
                  type="button"
                  onClick={() => setDrawerTab('all')}
                  className={`px-2 py-1 rounded-md text-[11px] font-medium whitespace-nowrap ${
                    drawerTab === 'all'
                      ? 'bg-[#FDFCF9] dark:bg-[#141413] text-[#1E1D1A] dark:text-[#F2EFE9] shadow-xs'
                      : 'text-[#666258] dark:text-[#A09B90]'
                  }`}
                >
                  {t.pagesDrawerTitle} ({mergedPages.length})
                </button>
                <button
                  type="button"
                  onClick={() => setDrawerTab('outline')}
                  className={`px-2 py-1 rounded-md text-[11px] font-medium whitespace-nowrap ${
                    drawerTab === 'outline'
                      ? 'bg-[#FDFCF9] dark:bg-[#141413] text-[#1E1D1A] dark:text-[#F2EFE9] shadow-xs'
                      : 'text-[#666258] dark:text-[#A09B90]'
                  }`}
                >
                  {t.outlineTabLabel}
                  {outlinePages.length > 0 ? ` (${outlinePages.length})` : ''}
                </button>
                <button
                  type="button"
                  onClick={() => setDrawerTab('bookmarks')}
                  className={`px-2 py-1 rounded-md text-[11px] font-medium whitespace-nowrap ${
                    drawerTab === 'bookmarks'
                      ? 'bg-[#FDFCF9] dark:bg-[#141413] text-[#1E1D1A] dark:text-[#F2EFE9] shadow-xs'
                      : 'text-[#666258] dark:text-[#A09B90]'
                  }`}
                >
                  {t.bookmarked}
                </button>
              </div>
              <button
                type="button"
                onClick={() => setPagesDrawerOpen(false)}
                className="p-1.5 rounded-lg text-[#666258] hover:bg-[#EFEBE2] dark:hover:bg-[#2A2825] shrink-0"
                aria-label={t.close}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3.5">
              {drawerTab === 'outline' ? (
                outlinePages.length === 0 ? (
                  <div className="text-center py-8 px-2 space-y-3">
                    <p className="text-xs text-[#6E6A60] dark:text-[#969186]">
                      {t.noOutlineEntries}
                    </p>
                    {canEdit && activePage && (
                      <button
                        type="button"
                        onClick={() => setOutlineTargetPage(activePage)}
                        className="min-h-[36px] px-3.5 rounded-xl border border-[#DED9CD] dark:border-[#34322E] text-xs font-medium text-[#1F4E46] dark:text-[#78C7B8] hover:bg-[#F3EFE6] dark:hover:bg-[#262522]"
                      >
                        + {t.addPageToOutline}
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {outlinePages.map((p) => {
                      const isActive = activePage?.id === p.id;
                      return (
                        <div
                          key={p.id}
                          className={`group rounded-xl border transition-colors flex items-center gap-1.5 px-2.5 py-2 ${
                            isActive
                              ? 'border-[#1F4E46] dark:border-[#52A696] bg-[#1F4E46]/8 dark:bg-[#52A696]/14'
                              : 'border-[#EAE6DC] dark:border-[#2A2825] hover:bg-[#F3EFE6] dark:hover:bg-[#252420]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              jumpToPage(p.id);
                              if (window.innerWidth < 768) setPagesDrawerOpen(false);
                            }}
                            className="flex-1 min-w-0 text-left flex items-center justify-between gap-2"
                          >
                            <span className="text-xs font-medium truncate text-[#1E1D1A] dark:text-[#F2EFE9]">
                              {p.outlineTitle}
                            </span>
                            <span className="font-mono-num text-[11px] font-semibold text-[#1F4E46] dark:text-[#78C7B8] shrink-0">
                              {t.pageLabel} {p.pageNumber}
                            </span>
                          </button>
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => setOutlineTargetPage(p)}
                              title={t.editOutlineEntry}
                              aria-label={t.editOutlineEntry}
                              className="p-1.5 rounded-lg text-[#757066] dark:text-[#969186] hover:bg-[#E7E2D7] dark:hover:bg-[#312F2B] shrink-0"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )
              ) : drawerPages.length === 0 ? (
                <p className="text-xs text-[#6E6A60] dark:text-[#969186] text-center py-8">
                  {t.noBookmarks}
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-4">
                  {drawerPages.map((p) => (
                    <PageThumbnail
                      key={p.id}
                      notebookId={notebook.id}
                      page={p}
                      active={activePage?.id === p.id}
                      canDelete={canEdit && mergedPages.length > 1}
                      onSelect={() => {
                        jumpToPage(p.id);
                        if (window.innerWidth < 768) setPagesDrawerOpen(false);
                      }}
                      onDelete={() => setConfirmDeletePage(p)}
                    />
                  ))}
                </div>
              )}
            </div>

            {canEdit && (
              <div className="p-3 border-t border-[#EAE6DC] dark:border-[#262522]">
                <button
                  type="button"
                  onClick={() => setTemplateSheet({ open: true, mode: 'add' })}
                  className="w-full min-h-[42px] rounded-xl bg-[#1F4E46] dark:bg-[#52A696] text-[#F6F4EF] dark:text-[#121917] text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:opacity-92"
                >
                  <Plus className="w-4 h-4" />
                  <span>{t.addPage}</span>
                </button>
              </div>
            )}
          </aside>
        )}

        {/* Slide-Over In-Book Search Drawer */}
        {searchDrawerOpen && (
          <aside className="absolute right-0 inset-y-0 z-30 w-72 sm:w-80 border-l border-[#DED9CD] dark:border-[#262522] bg-[#FDFCF9]/98 dark:bg-[#1A1917]/98 backdrop-blur-md flex flex-col shadow-xl">
            <div className="px-4 py-3 border-b border-[#EAE6DC] dark:border-[#262522] flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-semibold">{t.searchInBook}</h3>
              <button
                type="button"
                onClick={() => setSearchDrawerOpen(false)}
                className="p-1.5 rounded-lg text-[#666258] hover:bg-[#EFEBE2] dark:hover:bg-[#2A2825]"
                aria-label={t.close}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 border-b border-[#EAE6DC] dark:border-[#262522]">
              <input
                type="text"
                value={bookSearchQuery}
                onChange={(e) => setBookSearchQuery(e.target.value)}
                placeholder={t.searchInBookPlaceholder}
                autoFocus
                className="w-full min-h-[40px] px-3 rounded-xl border border-[#DDD8CC] dark:border-[#34322E] bg-[#F6F4EF] dark:bg-[#141413] text-xs focus:outline-none focus:border-[#1F4E46] dark:focus:border-[#52A696]"
              />
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {bookSearchQuery.trim() && bookSearchMatches.length === 0 ? (
                <p className="text-xs text-[#6E6A60] dark:text-[#969186] text-center py-8">
                  {t.noMatchesInBook}
                </p>
              ) : (
                bookSearchMatches.map((m) => (
                  <button
                    key={m.page.id}
                    type="button"
                    onClick={() => {
                      jumpToPage(m.page.id);
                      if (window.innerWidth < 768) setSearchDrawerOpen(false);
                    }}
                    className="w-full text-left p-3 rounded-xl border border-[#EAE6DC] dark:border-[#2A2825] hover:bg-[#F3EFE6] dark:hover:bg-[#252420] transition-colors space-y-1"
                  >
                    <p className="font-mono-num text-[11px] font-semibold text-[#1F4E46] dark:text-[#52A696]">
                      {t.matchedOnPage(m.page.pageNumber)}
                    </p>
                    <p className="text-xs text-[#4D4941] dark:text-[#C4BFB4] line-clamp-2">
                      …{m.snippet}…
                    </p>
                  </button>
                ))
              )}
            </div>
          </aside>
        )}
      </div>

      {/* Modals & Sheets */}
      {activePage && (
        <TemplatePickerSheet
          open={templateSheet.open}
          mode={templateSheet.mode}
          initialTemplate={activePage.template}
          initialPaperColor={activePage.paperColor}
          t={t}
          onClose={() => setTemplateSheet((s) => ({ ...s, open: false }))}
          onApply={(tpl, color) => {
            if (templateSheet.mode === 'add') void handleAddPage(tpl, color);
            else void handleChangeTemplate(tpl, color);
          }}
        />
      )}

      <OcrResultModal
        open={ocrState.open}
        loading={ocrState.loading}
        text={ocrState.text}
        error={ocrState.error}
        t={t}
        onClose={() => setOcrState((s) => ({ ...s, open: false }))}
        onInsertTextBox={handleInsertOcrTextBox}
      />

      <ConfirmDialog
        open={confirmClearOpen}
        title={t.clearPage}
        message={t.clearPageConfirm}
        confirmLabel={t.clearPage}
        t={t}
        onCancel={() => setConfirmClearOpen(false)}
        onConfirm={() => {
          setConfirmClearOpen(false);
          if (activePage) {
            handleCommitChange(activePage.id, {
              strokes: [],
              shapes: [],
              textBoxes: [],
              tapes: [],
              stickyNotes: [],
              images: [],
            });
          }
        }}
      />

      <ConfirmDialog
        open={!!confirmDeletePage}
        title={t.deletePage}
        message={t.deletePageConfirm}
        confirmLabel={t.delete}
        t={t}
        onCancel={() => setConfirmDeletePage(null)}
        onConfirm={async () => {
          if (!confirmDeletePage) return;
          const target = confirmDeletePage;
          setConfirmDeletePage(null);
          await handleDeletePage(target);
        }}
      />

      {/* GoodNotes More (...) Action Modals */}
      <DocumentInfoModal
        open={docInfoOpen}
        notebook={notebook}
        pages={mergedPages}
        t={t}
        onClose={() => setDocInfoOpen(false)}
      />

      <RenameDocumentModal
        open={renameOpen}
        initialTitle={notebook.title}
        t={t}
        onClose={() => setRenameOpen(false)}
        onSave={handleRenameNotebook}
      />

      {outlineTargetPage && (
        <OutlineTitleModal
          open={!!outlineTargetPage}
          pageNumber={outlineTargetPage.pageNumber}
          initialOutlineTitle={outlineTargetPage.outlineTitle || ''}
          t={t}
          onClose={() => setOutlineTargetPage(null)}
          onSave={(title) => handleSaveOutlineTitle(outlineTargetPage.id, title)}
        />
      )}

      <GoToPageModal
        open={goToPageOpen}
        currentPageNumber={Math.max(1, currentIdx + 1)}
        totalPages={Math.max(1, mergedPages.length)}
        t={t}
        onClose={() => setGoToPageOpen(false)}
        onGoToPage={handleGoToPage}
      />

      {activePage && (
        <DeleteSpecificItemsModal
          open={deleteSpecificOpen}
          page={activePage}
          t={t}
          onClose={() => setDeleteSpecificOpen(false)}
          onConfirmDelete={handleDeleteSpecificItems}
        />
      )}

      <ToolbarCustomizationModal
        open={toolbarCustomOpen}
        config={toolbarConfig}
        t={t}
        onChange={setToolbarConfig}
        onReset={() => setToolbarConfig(DEFAULT_TOOLBAR_CONFIG)}
        onClose={() => setToolbarCustomOpen(false)}
      />

      {isOwner && user && (
        <ShareNotebookModal
          open={shareModalOpen}
          user={user}
          notebook={notebook}
          t={t}
          onClose={() => setShareModalOpen(false)}
          onNotice={showTransientNotice}
        />
      )}
    </div>
  );
};
