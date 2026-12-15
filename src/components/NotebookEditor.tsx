import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  CopyPlus,
  Download,
  Eraser,
  FileDown,
  Hand,
  Highlighter,
  Image as ImageIcon,
  Lasso,
  LayoutGrid,
  Loader2,
  Moon,
  PenTool,
  Plus,
  Redo2,
  Search,
  Shapes,
  Sparkles,
  Sun,
  Trash2,
  Type,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
  FileSpreadsheet,
  HandMetal,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { NotebookCanvas } from './NotebookCanvas';
import { PageThumbnail } from './PageThumbnail';
import { TemplatePickerSheet } from './TemplatePickerSheet';
import { OcrResultModal } from './OcrResultModal';
import { ConfirmDialog } from './ConfirmDialog';
import {
  addNotebookPage,
  deleteNotebookPage,
  makeSafeId,
  savePageContent,
  subscribePages,
  togglePageBookmark,
  updatePageTemplate,
} from '../lib/notebookService';
import { renderStrokesForOcr } from '../lib/paperTemplates';
import { exportNotebookAsPdf, exportPageAsPng } from '../lib/pdfUtils';
import type { Translations } from '../i18n/translations';
import {
  BLUEPRINT_LIMITS,
  type LanguageCode,
  type NotebookItem,
  type NotebookPage,
  type PaperColor,
  type PaperTemplate,
  type PenStyle,
  type ShapeData,
  type ShapeKind,
  type StrokeData,
  type TextBoxData,
  type ThemeMode,
  type ToolType,
} from '../types/notebook';

interface Props {
  user: User;
  notebook: NotebookItem;
  theme: ThemeMode;
  language: LanguageCode;
  t: Translations;
  onToggleTheme: () => void;
  onBack: () => void;
}

interface PageSnapshot {
  strokes: StrokeData[];
  shapes: ShapeData[];
  textBoxes: TextBoxData[];
}

const PEN_COLORS = ['#1E1D1A', '#1F4E46', '#1D4ED8', '#B91C1C', '#A9793B', '#F2EFE9'];
const HIGHLIGHTER_COLORS = ['#FDE047', '#86EFAC', '#93C5FD', '#F9A8D4', '#FDBA74'];
const PEN_WIDTHS = [2, 3.5, 6];
const HIGHLIGHTER_WIDTHS = [14, 22, 32];

export const NotebookEditor: React.FC<Props> = ({
  user,
  notebook,
  theme,
  language,
  t,
  onToggleTheme,
  onBack,
}) => {
  const [pages, setPages] = useState<NotebookPage[]>([]);
  const [loadingPages, setLoadingPages] = useState(true);
  const [activePageId, setActivePageId] = useState<string>('');
  const [localDraft, setLocalDraft] = useState<PageSnapshot | null>(null);
  const [syncState, setSyncState] = useState<'synced' | 'saving' | 'error'>('synced');

  // Undo / Redo per active page
  const [undoStack, setUndoStack] = useState<PageSnapshot[]>([]);
  const [redoStack, setRedoStack] = useState<PageSnapshot[]>([]);

  // Writing tools state
  const [tool, setTool] = useState<ToolType>('pen');
  const [penStyle, setPenStyle] = useState<PenStyle>('fountain');
  const [inkColor, setInkColor] = useState<string>(
    notebook.defaultPaperColor === 'dark' ? '#F2EFE9' : '#1E1D1A',
  );
  const [strokeWidth, setStrokeWidth] = useState<number>(3.5);
  const [highlighterColor, setHighlighterColor] = useState<string>('#FDE047');
  const [highlighterWidth, setHighlighterWidth] = useState<number>(22);
  const [eraserMode, setEraserMode] = useState<'stroke' | 'precision'>('stroke');
  const [eraserSize, setEraserSize] = useState<number>(18);
  const [shapeKind, setShapeKind] = useState<ShapeKind>('rectangle');
  const [palmRejection, setPalmRejection] = useState<boolean>(false);

  // Viewport zoom & pan
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const initializedZoomRef = useRef(false);

  // Panels, popovers & dialogs
  const [toolPopoverOpen, setToolPopoverOpen] = useState(false);
  const [pagesDrawerOpen, setPagesDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'all' | 'bookmarks'>('all');
  const [searchDrawerOpen, setSearchDrawerOpen] = useState(false);
  const [bookSearchQuery, setBookSearchQuery] = useState('');
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [templateSheet, setTemplateSheet] = useState<{ open: boolean; mode: 'change' | 'add' }>({
    open: false,
    mode: 'change',
  });
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [confirmDeletePage, setConfirmDeletePage] = useState<NotebookPage | null>(null);

  // OCR modal state
  const [ocrState, setOcrState] = useState<{
    open: boolean;
    loading: boolean;
    text: string;
    error: string;
  }>({ open: false, loading: false, text: '', error: '' });

  // Debounced autosave timer & dirty ref
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingSaveRef = useRef<{
    pageId: string;
    snapshot: PageSnapshot;
    recognizedText: string;
  } | null>(null);

  // Subscribe to pages in real time
  useEffect(() => {
    setLoadingPages(true);
    const unsub = subscribePages(user.uid, notebook.id, (fetched) => {
      setPages(fetched);
      setLoadingPages(false);
      setActivePageId((prev) => {
        if (prev && fetched.some((p) => p.id === prev)) return prev;
        return fetched[0]?.id || '';
      });
    });
    return () => unsub();
  }, [user.uid, notebook.id]);

  const activePage = useMemo(() => {
    const base = pages.find((p) => p.id === activePageId) || pages[0] || null;
    if (!base) return null;
    if (localDraft) {
      return {
        ...base,
        strokes: localDraft.strokes,
        shapes: localDraft.shapes,
        textBoxes: localDraft.textBoxes,
      };
    }
    return base;
  }, [pages, activePageId, localDraft]);

  // Set comfortable responsive initial zoom on mobile / tablet / desktop
  useEffect(() => {
    if (!activePage || initializedZoomRef.current) return;
    initializedZoomRef.current = true;
    const availW = window.innerWidth - 32;
    const availH = window.innerHeight - 160;
    const fitW = availW / activePage.width;
    const fitH = availH / activePage.height;
    const computed = Math.max(0.45, Math.min(1.05, Math.round(Math.min(fitW, fitH) * 100) / 100));
    setZoom(computed);
    setPan({ x: 0, y: 0 });
  }, [activePage]);

  // Adjust default ink color automatically if switching to dark paper page
  useEffect(() => {
    if (!activePage) return;
    if (activePage.paperColor === 'dark' && inkColor === '#1E1D1A') {
      setInkColor('#F2EFE9');
    } else if (activePage.paperColor !== 'dark' && inkColor === '#F2EFE9') {
      setInkColor('#1E1D1A');
    }
  }, [activePage?.paperColor]);

  // Build search preview across notebook pages
  const buildSearchPreview = useCallback(
    (overridePageId?: string, overrideBoxes?: TextBoxData[], overrideOcr?: string) => {
      const parts: string[] = [];
      for (const p of pages) {
        const boxes = p.id === overridePageId && overrideBoxes ? overrideBoxes : p.textBoxes;
        const ocr = p.id === overridePageId && overrideOcr !== undefined ? overrideOcr : p.recognizedText;
        for (const b of boxes) {
          if (b.text.trim()) parts.push(b.text.trim());
        }
        if (ocr.trim()) parts.push(ocr.trim());
      }
      return parts.join(' ').slice(0, BLUEPRINT_LIMITS.MAX_SEARCH_PREVIEW);
    },
    [pages],
  );

  // Flush any pending debounced cloud save immediately
  const flushPendingSave = useCallback(async () => {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const pending = pendingSaveRef.current;
    if (!pending) return;
    pendingSaveRef.current = null;
    setSyncState('saving');
    try {
      const preview = buildSearchPreview(
        pending.pageId,
        pending.snapshot.textBoxes,
        pending.recognizedText,
      );
      await savePageContent(
        user.uid,
        notebook.id,
        pending.pageId,
        {
          strokes: pending.snapshot.strokes,
          shapes: pending.snapshot.shapes,
          textBoxes: pending.snapshot.textBoxes,
          recognizedText: pending.recognizedText,
        },
        preview,
        pages.length || 1,
      );
      setSyncState('synced');
    } catch {
      setSyncState('error');
    }
  }, [user.uid, notebook.id, pages.length, buildSearchPreview]);

  useEffect(() => {
    return () => {
      void flushPendingSave();
    };
  }, [flushPendingSave]);

  const scheduleCloudSave = useCallback(
    (pageId: string, snapshot: PageSnapshot, recognizedText: string) => {
      pendingSaveRef.current = { pageId, snapshot, recognizedText };
      setSyncState('saving');
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => {
        void flushPendingSave();
      }, 1200);
    },
    [flushPendingSave],
  );

  const handleCommitChange = useCallback(
    (next: PageSnapshot) => {
      if (!activePage) return;
      const prev: PageSnapshot = {
        strokes: activePage.strokes,
        shapes: activePage.shapes,
        textBoxes: activePage.textBoxes,
      };
      setUndoStack((stack) => [...stack.slice(-39), prev]);
      setRedoStack([]);
      setLocalDraft(next);
      scheduleCloudSave(activePage.id, next, activePage.recognizedText);
    },
    [activePage, scheduleCloudSave],
  );

  const handleUndo = useCallback(() => {
    if (!activePage || undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    const current: PageSnapshot = {
      strokes: activePage.strokes,
      shapes: activePage.shapes,
      textBoxes: activePage.textBoxes,
    };
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((r) => [...r.slice(-39), current]);
    setLocalDraft(prev);
    scheduleCloudSave(activePage.id, prev, activePage.recognizedText);
  }, [activePage, undoStack, scheduleCloudSave]);

  const handleRedo = useCallback(() => {
    if (!activePage || redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    const current: PageSnapshot = {
      strokes: activePage.strokes,
      shapes: activePage.shapes,
      textBoxes: activePage.textBoxes,
    };
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((s) => [...s.slice(-39), current]);
    setLocalDraft(next);
    scheduleCloudSave(activePage.id, next, activePage.recognizedText);
  }, [activePage, redoStack, scheduleCloudSave]);

  // Keyboard shortcuts for Undo / Redo on desktop & iPad keyboards
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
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
  }, [handleUndo, handleRedo]);

  const switchToPage = async (nextPageId: string) => {
    if (nextPageId === activePageId) return;
    await flushPendingSave();
    setLocalDraft(null);
    setUndoStack([]);
    setRedoStack([]);
    setActivePageId(nextPageId);
  };

  const handleBack = async () => {
    await flushPendingSave();
    onBack();
  };

  const handleAddPage = async (template: PaperTemplate, paperColor: PaperColor) => {
    await flushPendingSave();
    const newPage = await addNotebookPage(
      user.uid,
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
    setLocalDraft(null);
    setUndoStack([]);
    setRedoStack([]);
    setActivePageId(newPage.id);
  };

  const handleDuplicatePage = async () => {
    if (!activePage) return;
    await flushPendingSave();
    const dup = await addNotebookPage(
      user.uid,
      notebook.id,
      {
        pageNumber: pages.length + 1,
        template: activePage.template,
        paperColor: activePage.paperColor,
        width: activePage.width,
        height: activePage.height,
        strokes: activePage.strokes,
        shapes: activePage.shapes,
        textBoxes: activePage.textBoxes,
        recognizedText: activePage.recognizedText,
        pdfBgDataUrl: activePage.pdfBgDataUrl,
        pdfPageIndex: activePage.pdfPageIndex,
      },
      pages.length + 1,
    );
    setLocalDraft(null);
    setActivePageId(dup.id);
  };

  const handleChangeTemplate = async (template: PaperTemplate, paperColor: PaperColor) => {
    if (!activePage) return;
    await updatePageTemplate(user.uid, notebook.id, activePage.id, template, paperColor);
  };

  const handleToggleBookmark = async () => {
    if (!activePage) return;
    await togglePageBookmark(user.uid, notebook.id, activePage.id, !activePage.bookmarked);
  };

  const handleDeletePage = async (pageToDelete: NotebookPage) => {
    if (pages.length <= 1) return;
    const remaining = pages.filter((p) => p.id !== pageToDelete.id);
    if (activePageId === pageToDelete.id) {
      setLocalDraft(null);
      setActivePageId(remaining[0]?.id || '');
    }
    await deleteNotebookPage(user.uid, notebook.id, pageToDelete.id, remaining);
  };

  // Handwriting-to-text OCR via server-side Gemini endpoint
  const runHandwritingOcr = async (targetStrokes: StrokeData[]) => {
    if (!activePage) return;
    const imageDataUrl = renderStrokesForOcr(targetStrokes, activePage.width, activePage.height);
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

      // Automatically save recognized handwriting to page's searchable index
      if (recognized) {
        const mergedOcr = activePage.recognizedText.includes(recognized)
          ? activePage.recognizedText
          : [activePage.recognizedText, recognized].filter(Boolean).join('\n').slice(0, BLUEPRINT_LIMITS.MAX_RECOGNIZED_TEXT);
        const snap: PageSnapshot = {
          strokes: activePage.strokes,
          shapes: activePage.shapes,
          textBoxes: activePage.textBoxes,
        };
        scheduleCloudSave(activePage.id, snap, mergedOcr);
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
    handleCommitChange({
      strokes: activePage.strokes,
      shapes: activePage.shapes,
      textBoxes: [...activePage.textBoxes, box].slice(0, BLUEPRINT_LIMITS.MAX_TEXTBOXES),
    });
    setTool('text');
  };

  const handleExportPng = async () => {
    if (!activePage) return;
    setExportMenuOpen(false);
    setExporting(true);
    try {
      await flushPendingSave();
      await exportPageAsPng(notebook.title, notebook.id, activePage);
    } finally {
      setExporting(false);
    }
  };

  const handleExportPdf = async () => {
    if (pages.length === 0) return;
    setExportMenuOpen(false);
    setExporting(true);
    try {
      await flushPendingSave();
      const mergedPages = pages.map((p) => (activePage && p.id === activePage.id ? activePage : p));
      await exportNotebookAsPdf(notebook.title, notebook.id, mergedPages);
    } finally {
      setExporting(false);
    }
  };

  const currentIdx = pages.findIndex((p) => p.id === activePage?.id);
  const canPrev = currentIdx > 0;
  const canNext = currentIdx >= 0 && currentIdx < pages.length - 1;

  const bookSearchMatches = useMemo(() => {
    const q = bookSearchQuery.trim().toLowerCase();
    if (!q) return [];
    return pages
      .map((p) => {
        const merged = p.id === activePage?.id ? activePage : p;
        const textPool = [
          ...merged.textBoxes.map((b) => b.text),
          merged.recognizedText || '',
        ]
          .join(' ')
          .trim();
        const idx = textPool.toLowerCase().indexOf(q);
        if (idx === -1) return null;
        const start = Math.max(0, idx - 28);
        const snippet = textPool.slice(start, idx + q.length + 48);
        return { page: merged, snippet };
      })
      .filter((m): m is { page: NotebookPage; snippet: string } => m !== null);
  }, [pages, activePage, bookSearchQuery]);

  const drawerPages = useMemo(
    () => (drawerTab === 'bookmarks' ? pages.filter((p) => p.bookmarked) : pages),
    [pages, drawerTab],
  );

  const selectTool = (nextTool: ToolType) => {
    if (tool === nextTool && (nextTool === 'pen' || nextTool === 'highlighter' || nextTool === 'eraser' || nextTool === 'shape')) {
      setToolPopoverOpen((o) => !o);
    } else {
      setTool(nextTool);
      setToolPopoverOpen(false);
    }
  };

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-[#E7E3DA] dark:bg-[#0E0E0D] text-[#1E1D1A] dark:text-[#F2EFE9]">
      {/* Row 1: Compact Notebook Header Bar */}
      <header className="h-13 shrink-0 px-2 sm:px-4 border-b border-[#DED9CD] dark:border-[#262522] bg-[#FDFCF9] dark:bg-[#1A1917] flex items-center justify-between gap-2 z-30">
        {/* Left: Back + Title + Sync Status */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => void handleBack()}
            className="min-h-[40px] px-2 sm:px-2.5 rounded-xl text-[#4D4941] dark:text-[#C4BFB4] hover:bg-[#EFEBE2] dark:hover:bg-[#272522] inline-flex items-center gap-1 text-xs font-medium shrink-0"
            aria-label={t.backToLibrary}
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">{t.backToLibrary}</span>
          </button>

          <div className="min-w-0">
            <h1 className="font-display text-sm sm:text-base font-semibold truncate max-w-[140px] sm:max-w-[260px]">
              {notebook.title}
            </h1>
            <p className="text-[10px] text-[#787368] dark:text-[#969186] leading-none">
              {syncState === 'saving'
                ? t.syncSaving
                : syncState === 'error'
                  ? t.syncError
                  : t.syncSynced}
            </p>
          </div>
        </div>

        {/* Center: Page Switcher */}
        {activePage && (
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              disabled={!canPrev}
              onClick={() => canPrev && void switchToPage(pages[currentIdx - 1].id)}
              className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-[#5A564D] dark:text-[#B5B0A4] hover:bg-[#EFEBE2] dark:hover:bg-[#272522] disabled:opacity-30"
              aria-label="Previous page"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setPagesDrawerOpen((v) => !v)}
              className="min-h-[36px] px-2.5 rounded-lg hover:bg-[#EFEBE2] dark:hover:bg-[#272522] font-mono-num text-xs font-medium whitespace-nowrap"
            >
              {t.pageLabel} {currentIdx + 1} / {pages.length}
            </button>
            <button
              type="button"
              disabled={!canNext}
              onClick={() => canNext && void switchToPage(pages[currentIdx + 1].id)}
              className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-[#5A564D] dark:text-[#B5B0A4] hover:bg-[#EFEBE2] dark:hover:bg-[#272522] disabled:opacity-30"
              aria-label="Next page"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setTemplateSheet({ open: true, mode: 'add' })}
              title={t.addPage}
              aria-label={t.addPage}
              className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-[#1F4E46] dark:text-[#52A696] hover:bg-[#1F4E46]/10 dark:hover:bg-[#52A696]/15"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Right: Bookmark, Search, Template, Pages Drawer, Export, Theme */}
        <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
          {activePage && (
            <>
              <button
                type="button"
                onClick={() => void handleToggleBookmark()}
                title={activePage.bookmarked ? t.bookmarked : t.bookmarkPage}
                aria-label={t.bookmarkPage}
                className={`min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center transition-colors ${
                  activePage.bookmarked
                    ? 'text-[#1F4E46] dark:text-[#52A696] bg-[#1F4E46]/10 dark:bg-[#52A696]/15'
                    : 'text-[#5A564D] dark:text-[#B5B0A4] hover:bg-[#EFEBE2] dark:hover:bg-[#272522]'
                }`}
              >
                <Bookmark className={`w-4 h-4 ${activePage.bookmarked ? 'fill-current' : ''}`} />
              </button>

              <button
                type="button"
                onClick={() => {
                  setSearchDrawerOpen((v) => !v);
                  setPagesDrawerOpen(false);
                }}
                title={t.searchInBook}
                aria-label={t.searchInBook}
                className={`min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center transition-colors ${
                  searchDrawerOpen
                    ? 'text-[#1F4E46] dark:text-[#52A696] bg-[#1F4E46]/10 dark:bg-[#52A696]/15'
                    : 'text-[#5A564D] dark:text-[#B5B0A4] hover:bg-[#EFEBE2] dark:hover:bg-[#272522]'
                }`}
              >
                <Search className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setTemplateSheet({ open: true, mode: 'change' })}
                title={t.changeTemplate}
                aria-label={t.changeTemplate}
                className="hidden sm:flex min-h-[38px] min-w-[38px] rounded-xl items-center justify-center text-[#5A564D] dark:text-[#B5B0A4] hover:bg-[#EFEBE2] dark:hover:bg-[#272522]"
              >
                <FileSpreadsheet className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setPagesDrawerOpen((v) => !v);
                  setSearchDrawerOpen(false);
                }}
                title={t.pagesDrawerTitle}
                aria-label={t.pagesDrawerTitle}
                className={`min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center transition-colors ${
                  pagesDrawerOpen
                    ? 'text-[#1F4E46] dark:text-[#52A696] bg-[#1F4E46]/10 dark:bg-[#52A696]/15'
                    : 'text-[#5A564D] dark:text-[#B5B0A4] hover:bg-[#EFEBE2] dark:hover:bg-[#272522]'
                }`}
              >
                <LayoutGrid className="w-4 h-4" />
              </button>

              {/* Export Dropdown */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setExportMenuOpen((v) => !v)}
                  disabled={exporting}
                  title={t.exportTitle}
                  aria-label={t.exportTitle}
                  className="min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center text-[#5A564D] dark:text-[#B5B0A4] hover:bg-[#EFEBE2] dark:hover:bg-[#272522]"
                >
                  {exporting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Download className="w-4 h-4" />
                  )}
                </button>
                {exportMenuOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-30"
                      onClick={() => setExportMenuOpen(false)}
                    />
                    <div className="absolute right-0 top-11 z-40 w-56 rounded-xl border border-[#E4E0D6] dark:border-[#2E2C28] bg-[#FDFCF9] dark:bg-[#1E1D1B] shadow-lg py-1.5 text-sm">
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
                      <div className="my-1 border-t border-[#EAE6DC] dark:border-[#2E2C28]" />
                      <button
                        type="button"
                        onClick={() => {
                          setExportMenuOpen(false);
                          setTemplateSheet({ open: true, mode: 'change' });
                        }}
                        className="sm:hidden w-full px-3.5 py-2.5 text-left flex items-center gap-2.5 hover:bg-[#F2EFE7] dark:hover:bg-[#2A2825]"
                      >
                        <FileSpreadsheet className="w-4 h-4 text-[#666258]" />
                        <span>{t.changeTemplate}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setExportMenuOpen(false);
                          void handleDuplicatePage();
                        }}
                        className="w-full px-3.5 py-2.5 text-left flex items-center gap-2.5 hover:bg-[#F2EFE7] dark:hover:bg-[#2A2825]"
                      >
                        <CopyPlus className="w-4 h-4 text-[#666258]" />
                        <span>{t.duplicatePage}</span>
                      </button>
                    </div>
                  </>
                )}
              </div>
            </>
          )}

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? t.themeLight : t.themeDark}
            className="hidden sm:flex min-h-[38px] min-w-[38px] rounded-xl items-center justify-center text-[#5A564D] dark:text-[#B5B0A4] hover:bg-[#EFEBE2] dark:hover:bg-[#272522]"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Row 2: GoodNotes-Inspired Writing & Stylus Toolbar */}
      <div className="relative shrink-0 border-b border-[#DED9CD] dark:border-[#262522] bg-[#F9F7F2] dark:bg-[#161514] z-20">
        <div className="px-2 sm:px-4 h-13 flex items-center justify-between gap-2 overflow-x-auto">
          {/* Undo / Redo */}
          <div className="flex items-center gap-0.5 shrink-0 pr-2 border-r border-[#E4E0D6] dark:border-[#2A2925]">
            <button
              type="button"
              onClick={handleUndo}
              disabled={undoStack.length === 0}
              title={t.undo}
              aria-label={t.undo}
              className="min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center text-[#4D4941] dark:text-[#C4BFB4] hover:bg-[#ECE8DE] dark:hover:bg-[#262522] disabled:opacity-30"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={redoStack.length === 0}
              title={t.redo}
              aria-label={t.redo}
              className="min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center text-[#4D4941] dark:text-[#C4BFB4] hover:bg-[#ECE8DE] dark:hover:bg-[#262522] disabled:opacity-30"
            >
              <Redo2 className="w-4 h-4" />
            </button>
          </div>

          {/* Core Writing Tools */}
          <div className="flex items-center gap-1 shrink-0">
            {(
              [
                { id: 'pen', label: t.toolPen, Icon: PenTool },
                { id: 'highlighter', label: t.toolHighlighter, Icon: Highlighter },
                { id: 'eraser', label: t.toolEraser, Icon: Eraser },
                { id: 'shape', label: t.toolShape, Icon: Shapes },
                { id: 'lasso', label: t.toolLasso, Icon: Lasso },
                { id: 'text', label: t.toolText, Icon: Type },
                { id: 'pan', label: t.toolPan, Icon: Hand },
              ] as const
            ).map(({ id, label, Icon }) => {
              const active = tool === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => selectTool(id)}
                  title={label}
                  aria-label={label}
                  className={`min-h-[38px] px-2.5 rounded-xl inline-flex items-center gap-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#1F4E46] dark:bg-[#52A696] text-[#F6F4EF] dark:text-[#121917]'
                      : 'text-[#4D4941] dark:text-[#C4BFB4] hover:bg-[#ECE8DE] dark:hover:bg-[#262522]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="hidden lg:inline">{label}</span>
                </button>
              );
            })}
          </div>

          {/* Quick Color Swatches + Thickness Trigger */}
          {(tool === 'pen' || tool === 'highlighter' || tool === 'shape') && (
            <div className="flex items-center gap-1.5 shrink-0 pl-2 border-l border-[#E4E0D6] dark:border-[#2A2925]">
              {(tool === 'highlighter' ? HIGHLIGHTER_COLORS : PEN_COLORS.slice(0, 4)).map((sw) => {
                const current = tool === 'highlighter' ? highlighterColor : inkColor;
                const active = current.toLowerCase() === sw.toLowerCase();
                return (
                  <button
                    key={sw}
                    type="button"
                    onClick={() =>
                      tool === 'highlighter' ? setHighlighterColor(sw) : setInkColor(sw)
                    }
                    className={`w-6 h-6 rounded-full border border-black/15 transition-transform shrink-0 ${
                      active ? 'scale-115 ring-2 ring-[#1F4E46] dark:ring-[#52A696] ring-offset-1 ring-offset-[#F9F7F2] dark:ring-offset-[#161514]' : 'hover:scale-105'
                    }`}
                    style={{ backgroundColor: sw }}
                    aria-label={sw}
                  />
                );
              })}

              <button
                type="button"
                onClick={() => setToolPopoverOpen((v) => !v)}
                className="min-h-[34px] px-2 rounded-lg border border-[#DDD8CC] dark:border-[#34322E] text-[11px] font-mono-num font-medium text-[#5A564D] dark:text-[#B5B0A4] hover:bg-[#ECE8DE] dark:hover:bg-[#262522] shrink-0"
                title="Options"
              >
                {tool === 'highlighter' ? `${highlighterWidth}px` : `${strokeWidth}px`}
              </button>
            </div>
          )}

          {/* Right Controls: Palm Rejection + OCR + Zoom */}
          <div className="flex items-center gap-1.5 shrink-0 pl-2 border-l border-[#E4E0D6] dark:border-[#2A2925]">
            <button
              type="button"
              onClick={() => setPalmRejection((v) => !v)}
              title={t.stylusOnlyHint}
              className={`min-h-[36px] px-2.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                palmRejection
                  ? 'border-[#1F4E46] dark:border-[#52A696] bg-[#1F4E46]/12 dark:bg-[#52A696]/18 text-[#1F4E46] dark:text-[#78C7B8]'
                  : 'border-[#DDD8CC] dark:border-[#34322E] text-[#5A564D] dark:text-[#B5B0A4] hover:bg-[#ECE8DE] dark:hover:bg-[#262522]'
              }`}
            >
              <HandMetal className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden md:inline">
                {palmRejection ? t.palmRejectionOn : t.palmRejectionOff}
              </span>
            </button>

            <button
              type="button"
              onClick={() => activePage && void runHandwritingOcr(activePage.strokes)}
              disabled={!activePage || activePage.strokes.length === 0}
              className="min-h-[36px] px-2.5 rounded-xl bg-[#1F4E46]/10 dark:bg-[#52A696]/15 text-[#1F4E46] dark:text-[#78C7B8] hover:bg-[#1F4E46]/18 dark:hover:bg-[#52A696]/25 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-40"
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>{t.ocrPageBtn}</span>
            </button>

            <div className="hidden sm:flex items-center gap-0.5 pl-1">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.45, Math.round((z - 0.15) * 100) / 100))}
                className="min-h-[34px] min-w-[34px] rounded-lg flex items-center justify-center text-[#5A564D] dark:text-[#B5B0A4] hover:bg-[#ECE8DE] dark:hover:bg-[#262522]"
                aria-label="Zoom out"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setZoom(1);
                  setPan({ x: 0, y: 0 });
                }}
                title={t.zoomReset}
                className="min-h-[34px] px-1.5 rounded-lg font-mono-num text-[11px] font-medium text-[#5A564D] dark:text-[#B5B0A4] hover:bg-[#ECE8DE] dark:hover:bg-[#262522]"
              >
                {Math.round(zoom * 100)}%
              </button>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(3, Math.round((z + 0.15) * 100) / 100))}
                className="min-h-[34px] min-w-[34px] rounded-lg flex items-center justify-center text-[#5A564D] dark:text-[#B5B0A4] hover:bg-[#ECE8DE] dark:hover:bg-[#262522]"
                aria-label="Zoom in"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Contextual Tool Settings Popover (Pen Style / Shape / Eraser / Full Palette) */}
        {toolPopoverOpen && (
          <>
            <div className="fixed inset-0 z-20" onClick={() => setToolPopoverOpen(false)} />
            <div className="absolute left-1/2 -translate-x-1/2 top-14 z-30 w-[min(92vw,360px)] rounded-2xl border border-[#E4E0D6] dark:border-[#2E2C28] bg-[#FDFCF9] dark:bg-[#1E1D1B] shadow-xl p-4 space-y-4">
              {tool === 'pen' && (
                <>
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
                        className={`min-h-[38px] rounded-xl text-xs font-medium transition-colors ${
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
                  <div className="flex items-center gap-3">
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
                </>
              )}

              {tool === 'highlighter' && (
                <>
                  <div className="flex items-center gap-2.5">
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
                      />
                    ))}
                  </div>
                  <div className="flex items-center gap-2">
                    {HIGHLIGHTER_WIDTHS.map((w) => (
                      <button
                        key={w}
                        type="button"
                        onClick={() => setHighlighterWidth(w)}
                        className={`flex-1 min-h-[38px] rounded-xl font-mono-num text-xs font-medium border ${
                          highlighterWidth === w
                            ? 'border-[#1F4E46] dark:border-[#52A696] bg-[#1F4E46] dark:bg-[#52A696] text-white dark:text-[#121917]'
                            : 'border-[#E4E0D6] dark:border-[#2E2C28]'
                        }`}
                      >
                        {w}px
                      </button>
                    ))}
                  </div>
                </>
              )}

              {tool === 'eraser' && (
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
                      setToolPopoverOpen(false);
                      setConfirmClearOpen(true);
                    }}
                    className="w-full min-h-[40px] rounded-xl border border-red-300 dark:border-red-900 text-red-700 dark:text-red-400 text-xs font-semibold hover:bg-red-50 dark:hover:bg-red-950/30 inline-flex items-center justify-center gap-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{t.clearPage}</span>
                  </button>
                </div>
              )}

              {tool === 'shape' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['line', 'arrow', 'rectangle', 'ellipse', 'triangle'] as ShapeKind[]).map(
                      (sk) => (
                        <button
                          key={sk}
                          type="button"
                          onClick={() => setShapeKind(sk)}
                          className={`min-h-[38px] px-2 rounded-xl text-xs font-medium ${
                            shapeKind === sk
                              ? 'bg-[#1F4E46] dark:bg-[#52A696] text-white dark:text-[#121917]'
                              : 'bg-[#F2EFE8] dark:bg-[#262522]'
                          }`}
                        >
                          {t.shapes[sk]}
                        </button>
                      ),
                    )}
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* Main Canvas Stage + Slide-Over Drawers */}
      <div className="relative flex-1 flex overflow-hidden">
        {loadingPages || !activePage ? (
          <div className="flex-1 flex items-center justify-center text-sm text-[#666258] dark:text-[#A09B90] gap-2">
            <Loader2 className="w-5 h-5 animate-spin text-[#1F4E46] dark:text-[#52A696]" />
          </div>
        ) : (
          <NotebookCanvas
            notebookId={notebook.id}
            page={activePage}
            tool={tool}
            penStyle={penStyle}
            inkColor={inkColor}
            strokeWidth={strokeWidth}
            highlighterColor={highlighterColor}
            highlighterWidth={highlighterWidth}
            eraserMode={eraserMode}
            eraserSize={eraserSize}
            shapeKind={shapeKind}
            palmRejection={palmRejection}
            zoom={zoom}
            pan={pan}
            t={t}
            onZoomPanChange={(nextZoom, nextPan) => {
              setZoom(nextZoom);
              setPan(nextPan);
            }}
            onCommitChange={handleCommitChange}
            onOcrSelectedStrokes={(selected) => void runHandwritingOcr(selected)}
          />
        )}

        {/* Slide-Over Pages & Bookmarks Drawer */}
        {pagesDrawerOpen && (
          <aside className="absolute right-0 inset-y-0 z-30 w-68 sm:w-76 border-l border-[#DED9CD] dark:border-[#262522] bg-[#FDFCF9]/98 dark:bg-[#1A1917]/98 backdrop-blur-md flex flex-col shadow-xl">
            <div className="px-4 py-3 border-b border-[#EAE6DC] dark:border-[#262522] flex items-center justify-between gap-2">
              <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[#F0ECE3] dark:bg-[#252420]">
                <button
                  type="button"
                  onClick={() => setDrawerTab('all')}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium ${
                    drawerTab === 'all'
                      ? 'bg-[#FDFCF9] dark:bg-[#141413] text-[#1E1D1A] dark:text-[#F2EFE9] shadow-xs'
                      : 'text-[#666258] dark:text-[#A09B90]'
                  }`}
                >
                  {t.pagesDrawerTitle} ({pages.length})
                </button>
                <button
                  type="button"
                  onClick={() => setDrawerTab('bookmarks')}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium ${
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
                className="p-1.5 rounded-lg text-[#666258] hover:bg-[#EFEBE2] dark:hover:bg-[#2A2825]"
                aria-label={t.close}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {drawerPages.length === 0 ? (
                <p className="text-xs text-[#6E6A60] dark:text-[#969186] text-center py-8">
                  {t.noBookmarks}
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-4">
                  {drawerPages.map((p) => (
                    <PageThumbnail
                      key={p.id}
                      notebookId={notebook.id}
                      page={activePage && p.id === activePage.id ? activePage : p}
                      active={activePage?.id === p.id}
                      canDelete={pages.length > 1}
                      onSelect={() => {
                        void switchToPage(p.id);
                        if (window.innerWidth < 768) setPagesDrawerOpen(false);
                      }}
                      onDelete={() => setConfirmDeletePage(p)}
                    />
                  ))}
                </div>
              )}
            </div>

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
                      void switchToPage(m.page.id);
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
          handleCommitChange({ strokes: [], shapes: [], textBoxes: [] });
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
    </div>
  );
};
