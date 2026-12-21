import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Redo2, Undo2, ZoomIn, ZoomOut } from 'lucide-react';
import { PageSurface, type PageContentSnapshot } from './PageSurface';
import type {
  LassoFilter,
  LassoMode,
  NotebookPage,
  PenStyle,
  ScrollDirection,
  ShapeKind,
  StrokeData,
  TapePattern,
  ToolType,
} from '../types/notebook';
import type { Translations } from '../i18n/translations';

interface Props {
  notebookId: string;
  pages: NotebookPage[];
  activePageId: string;
  scrollRequest: { pageId: string; nonce: number } | null;
  scrollDirection: ScrollDirection;
  readOnly: boolean;
  alignObjects: boolean;
  showStickyNotes: boolean;
  tool: ToolType;
  penStyle: PenStyle;
  inkColor: string;
  strokeWidth: number;
  highlighterColor: string;
  highlighterWidth: number;
  eraserMode: 'stroke' | 'precision';
  eraserSize: number;
  shapeKind: ShapeKind;
  shapeFillEnabled: boolean;
  drawAndHoldEnabled: boolean;
  lassoMode: LassoMode;
  lassoFilter: LassoFilter;
  tapeColor: string;
  tapePattern: TapePattern;
  stickyColor: string;
  palmRejection: boolean;
  zoom: number;
  canUndo: boolean;
  canRedo: boolean;
  autoSelectImage?: { pageId: string; imageId: string; nonce: number } | null;
  t: Translations;
  onZoomChange: (zoom: number) => void;
  onUndo: () => void;
  onRedo: () => void;
  onActivePageChange: (pageId: string) => void;
  onCommitChange: (pageId: string, next: PageContentSnapshot) => void;
  onOcrSelectedStrokes: (pageId: string, strokes: StrokeData[]) => void;
  onNotify?: (message: string) => void;
}

export const NotebookCanvas: React.FC<Props> = ({
  notebookId,
  pages,
  activePageId,
  scrollRequest,
  scrollDirection,
  readOnly,
  alignObjects,
  showStickyNotes,
  tool,
  penStyle,
  inkColor,
  strokeWidth,
  highlighterColor,
  highlighterWidth,
  eraserMode,
  eraserSize,
  shapeKind,
  shapeFillEnabled,
  drawAndHoldEnabled,
  lassoMode,
  lassoFilter,
  tapeColor,
  tapePattern,
  stickyColor,
  palmRejection,
  zoom,
  canUndo,
  canRedo,
  autoSelectImage,
  t,
  onZoomChange,
  onUndo,
  onRedo,
  onActivePageChange,
  onCommitChange,
  onOcrSelectedStrokes,
  onNotify,
}) => {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const pageElsRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const visibleRatiosRef = useRef<Map<string, number>>(new Map());
  const [nearViewportIds, setNearViewportIds] = useState<Set<string>>(() => {
    const initial = new Set<string>();
    for (const p of pages.slice(0, 3)) initial.add(p.id);
    return initial;
  });

  const mousePanRef = useRef<{
    startX: number;
    startY: number;
    scrollLeft: number;
    scrollTop: number;
  } | null>(null);

  const touchPinchRef = useRef<{ dist: number; startZoom: number } | null>(null);

  const registerPageEl = useCallback((pageId: string, el: HTMLDivElement | null) => {
    if (el) {
      pageElsRef.current.set(pageId, el);
    } else {
      pageElsRef.current.delete(pageId);
    }
  }, []);

  // Observe near-viewport pages & active page for both Vertical and Horizontal scroll modes
  useEffect(() => {
    const root = scrollRef.current;
    if (!root || pages.length === 0) return;

    const nearObserver = new IntersectionObserver(
      (entries) => {
        setNearViewportIds((prev) => {
          let changed = false;
          const next = new Set(prev);
          for (const entry of entries) {
            const id = (entry.target as HTMLElement).dataset.pageId;
            if (!id) continue;
            if (entry.isIntersecting) {
              if (!next.has(id)) {
                next.add(id);
                changed = true;
              }
            } else if (next.has(id) && id !== activePageId) {
              next.delete(id);
              changed = true;
            }
          }
          return changed ? next : prev;
        });
      },
      {
        root,
        rootMargin: scrollDirection === 'horizontal' ? '0px 700px' : '700px 0px',
      },
    );

    const activeObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const id = (entry.target as HTMLElement).dataset.pageId;
          if (!id) continue;
          if (entry.isIntersecting) {
            visibleRatiosRef.current.set(id, entry.intersectionRatio);
          } else {
            visibleRatiosRef.current.delete(id);
          }
        }
        let bestId = '';
        let bestRatio = 0;
        for (const [id, ratio] of visibleRatiosRef.current.entries()) {
          if (ratio > bestRatio) {
            bestRatio = ratio;
            bestId = id;
          }
        }
        if (bestId && bestId !== activePageId) {
          onActivePageChange(bestId);
        }
      },
      { root, threshold: [0.15, 0.4, 0.65, 0.85] },
    );

    for (const p of pages) {
      const el = pageElsRef.current.get(p.id);
      if (el) {
        nearObserver.observe(el);
        activeObserver.observe(el);
      }
    }

    return () => {
      nearObserver.disconnect();
      activeObserver.disconnect();
    };
  }, [pages, activePageId, scrollDirection, onActivePageChange]);

  useEffect(() => {
    if (!activePageId) return;
    setNearViewportIds((prev) => {
      if (prev.has(activePageId)) return prev;
      const next = new Set(prev);
      next.add(activePageId);
      return next;
    });
  }, [activePageId]);

  useEffect(() => {
    if (!scrollRequest) return;
    const el = pageElsRef.current.get(scrollRequest.pageId);
    if (el) {
      el.scrollIntoView({
        behavior: 'smooth',
        block: scrollDirection === 'horizontal' ? 'nearest' : 'start',
        inline: scrollDirection === 'horizontal' ? 'center' : 'nearest',
      });
    }
  }, [scrollRequest, scrollDirection]);

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const delta = e.deltaY > 0 ? -0.1 : 0.1;
      onZoomChange(Math.max(0.45, Math.min(2.6, Math.round((zoom + delta) * 100) / 100)));
    }
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2) {
      const dist = Math.hypot(
        e.touches[1].clientX - e.touches[0].clientX,
        e.touches[1].clientY - e.touches[0].clientY,
      );
      touchPinchRef.current = { dist: Math.max(10, dist), startZoom: zoom };
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2 && touchPinchRef.current) {
      const dist = Math.hypot(
        e.touches[1].clientX - e.touches[0].clientX,
        e.touches[1].clientY - e.touches[0].clientY,
      );
      const ratio = dist / touchPinchRef.current.dist;
      const nextZoom = Math.max(
        0.45,
        Math.min(2.6, Math.round(touchPinchRef.current.startZoom * ratio * 100) / 100),
      );
      onZoomChange(nextZoom);
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length < 2) {
      touchPinchRef.current = null;
    }
  };

  const handleContainerPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((!readOnly && tool !== 'pan') || e.pointerType === 'touch') return;
    const container = scrollRef.current;
    if (!container) return;
    mousePanRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      scrollLeft: container.scrollLeft,
      scrollTop: container.scrollTop,
    };
  };

  const handleContainerPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!mousePanRef.current || !scrollRef.current) return;
    scrollRef.current.scrollLeft =
      mousePanRef.current.scrollLeft - (e.clientX - mousePanRef.current.startX);
    scrollRef.current.scrollTop =
      mousePanRef.current.scrollTop - (e.clientY - mousePanRef.current.startY);
  };

  const handleContainerPointerUp = () => {
    mousePanRef.current = null;
  };

  const hintText = readOnly
    ? ''
    : tool === 'lasso'
      ? t.lassoHint
      : tool === 'tape'
        ? t.tapeHint
        : tool === 'sticky'
          ? t.stickyTapHint
          : tool === 'text'
            ? t.textTapHint
            : palmRejection
              ? t.stylusOnlyHint
              : '';

  return (
    <div className="relative flex-1 overflow-hidden bg-[#E7E3DA] dark:bg-[#0E0E0D]">
      {/* Multi-Page Scroll Stage (Vertical Continuous OR Horizontal Snap) */}
      <div
        ref={scrollRef}
        onWheel={handleWheel}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onPointerDown={handleContainerPointerDown}
        onPointerMove={handleContainerPointerMove}
        onPointerUp={handleContainerPointerUp}
        onPointerCancel={handleContainerPointerUp}
        className={`w-full h-full overflow-auto ${
          scrollDirection === 'horizontal' ? 'snap-x snap-mandatory' : ''
        }`}
      >
        <div
          className={
            scrollDirection === 'horizontal'
              ? 'min-h-full w-max px-8 sm:px-16 py-6 flex flex-row items-start gap-8'
              : 'min-w-full w-max mx-auto px-4 sm:px-8 py-6 pb-20 flex flex-col items-center gap-6'
          }
        >
          {pages.map((page) => (
            <PageSurface
              key={page.id}
              notebookId={notebookId}
              page={page}
              isNearViewport={nearViewportIds.has(page.id) || page.id === activePageId}
              zoom={zoom}
              tool={tool}
              readOnly={readOnly}
              alignObjects={alignObjects}
              showStickyNotes={showStickyNotes}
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
              autoSelectImage={autoSelectImage}
              t={t}
              registerPageEl={registerPageEl}
              onActivatePage={onActivePageChange}
              onCommitChange={onCommitChange}
              onOcrSelectedStrokes={onOcrSelectedStrokes}
              onNotify={onNotify}
            />
          ))}
        </div>
      </div>

      {/* GoodNotes-Style Floating Top-Left Undo / Redo Capsule (hidden in Read Only) */}
      {!readOnly && (
        <div className="absolute top-3 left-3 z-20 flex items-center rounded-xl border border-[#DED9CD]/90 dark:border-[#2E2C28]/90 bg-[#FDFCF9]/92 dark:bg-[#1E1D1B]/92 backdrop-blur-md shadow-md p-0.5">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            title={t.undo}
            aria-label={t.undo}
            className="min-h-[38px] min-w-[38px] rounded-lg flex items-center justify-center text-[#3D3A33] dark:text-[#D5D0C5] hover:bg-[#EFEBE2] dark:hover:bg-[#2A2825] disabled:opacity-30 transition-colors"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <div className="w-px h-5 bg-[#E4E0D6] dark:bg-[#2E2C28]" />
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            title={t.redo}
            aria-label={t.redo}
            className="min-h-[38px] min-w-[38px] rounded-lg flex items-center justify-center text-[#3D3A33] dark:text-[#D5D0C5] hover:bg-[#EFEBE2] dark:hover:bg-[#2A2825] disabled:opacity-30 transition-colors"
          >
            <Redo2 className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Compact Floating Bottom-Right Zoom Controls */}
      <div className="hidden sm:flex absolute bottom-3 right-3 z-20 items-center rounded-xl border border-[#DED9CD]/90 dark:border-[#2E2C28]/90 bg-[#FDFCF9]/92 dark:bg-[#1E1D1B]/92 backdrop-blur-md shadow-md p-0.5">
        <button
          type="button"
          onClick={() => onZoomChange(Math.max(0.45, Math.round((zoom - 0.15) * 100) / 100))}
          className="min-h-[34px] min-w-[34px] rounded-lg flex items-center justify-center text-[#4D4941] dark:text-[#C4BFB4] hover:bg-[#EFEBE2] dark:hover:bg-[#2A2825]"
          aria-label="Zoom out"
        >
          <ZoomOut className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onZoomChange(1)}
          title={t.zoomReset}
          className="min-h-[34px] px-2 rounded-lg font-mono-num text-[11px] font-medium text-[#4D4941] dark:text-[#C4BFB4] hover:bg-[#EFEBE2] dark:hover:bg-[#2A2825]"
        >
          {Math.round(zoom * 100)}%
        </button>
        <button
          type="button"
          onClick={() => onZoomChange(Math.min(2.6, Math.round((zoom + 0.15) * 100) / 100))}
          className="min-h-[34px] min-w-[34px] rounded-lg flex items-center justify-center text-[#4D4941] dark:text-[#C4BFB4] hover:bg-[#EFEBE2] dark:hover:bg-[#2A2825]"
          aria-label="Zoom in"
        >
          <ZoomIn className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Quiet contextual tool hint */}
      {hintText && (
        <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 z-10 px-3.5 py-1.5 rounded-xl bg-[#FDFCF9]/90 dark:bg-[#1E1D1B]/90 border border-[#E4E0D6] dark:border-[#2E2C28] text-[11px] font-medium text-[#5A564D] dark:text-[#B5B0A4] backdrop-blur-sm max-w-[90vw] truncate">
          {hintText}
        </div>
      )}
    </div>
  );
};
