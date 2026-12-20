import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bold, Eye, EyeOff, GripHorizontal, GripVertical, Sparkles, Trash2 } from 'lucide-react';
import {
  drawPaperTemplate,
  drawShape,
  drawStroke,
  drawStudyTapeOnCanvas,
  getStrokeBounds,
  isPointInPolygon,
} from '../lib/paperTemplates';
import { detectSnappedShape } from '../lib/shapeSnap';
import { getPdfPageAsset } from '../lib/pdfCache';
import { makeSafeId } from '../lib/notebookService';
import {
  BLUEPRINT_LIMITS,
  type LassoFilter,
  type LassoMode,
  type NotebookPage,
  type PageImageData,
  type PenStyle,
  type ShapeData,
  type ShapeKind,
  type StickyNoteData,
  type StrokeData,
  type StudyTapeData,
  type TapePattern,
  type TextBoxData,
  type ToolType,
} from '../types/notebook';
import type { Translations } from '../i18n/translations';

export interface PageContentSnapshot {
  strokes: StrokeData[];
  shapes: ShapeData[];
  textBoxes: TextBoxData[];
  tapes: StudyTapeData[];
  stickyNotes: StickyNoteData[];
  images: PageImageData[];
}

export const STICKY_NOTE_COLORS = ['#FEF08A', '#BBF7D0', '#BAE6FD', '#FBCFE8', '#FED7AA'];
const LASSO_RECOLOR_SWATCHES = ['#1E1D1A', '#1F4E46', '#1D4ED8', '#B91C1C', '#A9793B', '#F2EFE9'];

function hexToSoftFill(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return 'rgba(31, 78, 70, 0.14)';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, 0.14)`;
}

function distToSegment(px: number, py: number, x1: number, y1: number, x2: number, y2: number) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function hitTestStroke(stroke: StrokeData, x: number, y: number, radius: number): boolean {
  const pts = stroke.points;
  const threshold = radius + stroke.width / 2;
  if (pts.length === 3) {
    return Math.hypot(x - pts[0], y - pts[1]) <= threshold;
  }
  for (let i = 0; i < pts.length - 3; i += 3) {
    if (distToSegment(x, y, pts[i], pts[i + 1], pts[i + 3], pts[i + 4]) <= threshold) {
      return true;
    }
  }
  return false;
}

function hitTestShape(shape: ShapeData, x: number, y: number, radius: number): boolean {
  const minX = Math.min(shape.x1, shape.x2) - radius;
  const maxX = Math.max(shape.x1, shape.x2) + radius;
  const minY = Math.min(shape.y1, shape.y2) - radius;
  const maxY = Math.max(shape.y1, shape.y2) + radius;
  if (x < minX || x > maxX || y < minY || y > maxY) return false;
  if (shape.kind === 'line' || shape.kind === 'arrow') {
    return distToSegment(x, y, shape.x1, shape.y1, shape.x2, shape.y2) <= radius + shape.strokeWidth;
  }
  return true;
}

function hitTestRect(
  rx: number,
  ry: number,
  rw: number,
  rh: number,
  x: number,
  y: number,
  pad = 0,
): boolean {
  return x >= rx - pad && x <= rx + rw + pad && y >= ry - pad && y <= ry + rh + pad;
}

function isRectInsideSelection(
  rx: number,
  ry: number,
  rw: number,
  rh: number,
  mode: LassoMode,
  poly: { x: number; y: number }[],
  marquee: { x1: number; y1: number; x2: number; y2: number } | null,
): boolean {
  const cx = rx + rw / 2;
  const cy = ry + rh / 2;
  if (mode === 'rectangular' && marquee) {
    const minX = Math.min(marquee.x1, marquee.x2);
    const maxX = Math.max(marquee.x1, marquee.x2);
    const minY = Math.min(marquee.y1, marquee.y2);
    const maxY = Math.max(marquee.y1, marquee.y2);
    return rx + rw >= minX && rx <= maxX && ry + rh >= minY && ry <= maxY;
  }
  return (
    isPointInPolygon(cx, cy, poly) ||
    isPointInPolygon(rx + 4, ry + 4, poly) ||
    isPointInPolygon(rx + rw - 4, ry + rh - 4, poly)
  );
}

interface Props {
  notebookId: string;
  page: NotebookPage;
  isNearViewport: boolean;
  zoom: number;
  tool: ToolType;
  readOnly: boolean;
  alignObjects: boolean;
  showStickyNotes: boolean;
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
  t: Translations;
  registerPageEl: (pageId: string, el: HTMLDivElement | null) => void;
  onActivatePage: (pageId: string) => void;
  onCommitChange: (pageId: string, next: PageContentSnapshot) => void;
  onOcrSelectedStrokes: (pageId: string, strokes: StrokeData[]) => void;
}

export const PageSurface: React.FC<Props> = React.memo(
  ({
    notebookId,
    page,
    isNearViewport,
    zoom,
    tool,
    readOnly,
    alignObjects,
    showStickyNotes,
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
    t,
    registerPageEl,
    onActivatePage,
    onCommitChange,
    onOcrSelectedStrokes,
  }) => {
    const bgCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const inkCanvasRef = useRef<HTMLCanvasElement | null>(null);

    const tapes = useMemo(() => page.tapes ?? [], [page.tapes]);
    const stickyNotes = useMemo(() => page.stickyNotes ?? [], [page.stickyNotes]);
    const images = useMemo(() => page.images ?? [], [page.images]);
    const rotation = page.rotation ?? 0;

    const [pdfResolvedUrl, setPdfResolvedUrl] = useState<string>('');
    const [selectedStrokeIds, setSelectedStrokeIds] = useState<Set<string>>(new Set());
    const [selectedShapeIds, setSelectedShapeIds] = useState<Set<string>>(new Set());
    const [selectedTapeIds, setSelectedTapeIds] = useState<Set<string>>(new Set());
    const [selectedTextIds, setSelectedTextIds] = useState<Set<string>>(new Set());
    const [selectedStickyIds, setSelectedStickyIds] = useState<Set<string>>(new Set());
    const [selectedImageIds, setSelectedImageIds] = useState<Set<string>>(new Set());

    const [lassoDragVisual, setLassoDragVisual] = useState<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
    const [snapGuides, setSnapGuides] = useState<{ x: number | null; y: number | null }>({
      x: null,
      y: null,
    });
    const [activeTextId, setActiveTextId] = useState<string | null>(null);
    const [activeStickyId, setActiveStickyId] = useState<string | null>(null);
    const [activeImageId, setActiveImageId] = useState<string | null>(null);
    const [activeTapeId, setActiveTapeId] = useState<string | null>(null);
    const [snapFlash, setSnapFlash] = useState(false);

    // 60fps mutable refs
    const activeStrokeRef = useRef<StrokeData | null>(null);
    const activeShapeRef = useRef<ShapeData | null>(null);
    const activeTapeRef = useRef<StudyTapeData | null>(null);
    const tapeTapCandidateRef = useRef<{ id: string; startX: number; startY: number } | null>(null);
    const lassoPolygonRef = useRef<{ x: number; y: number }[]>([]);
    const lassoRectRef = useRef<{ x1: number; y1: number; x2: number; y2: number } | null>(null);
    const draggingSelectionRef = useRef<{
      startX: number;
      startY: number;
      dx: number;
      dy: number;
    } | null>(null);
    const eraserDirtyRef = useRef(false);
    const drawingPointerIdRef = useRef<number | null>(null);

    // Draw & Hold shape snap timer
    const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const holdAnchorRef = useRef<{ x: number; y: number } | null>(null);

    const workingStrokesRef = useRef<StrokeData[]>(page.strokes);
    const workingShapesRef = useRef<ShapeData[]>(page.shapes);
    const workingTapesRef = useRef<StudyTapeData[]>(tapes);

    // Overlay dragging refs
    const draggingTextRef = useRef<{
      id: string;
      startClientX: number;
      startClientY: number;
      origX: number;
      origY: number;
    } | null>(null);
    const draggingStickyRef = useRef<{
      id: string;
      startClientX: number;
      startClientY: number;
      origX: number;
      origY: number;
    } | null>(null);
    const imageDragRef = useRef<{
      id: string;
      mode: 'move' | 'resize';
      startClientX: number;
      startClientY: number;
      origX: number;
      origY: number;
      origW: number;
      origH: number;
    } | null>(null);

    const clearHoldTimer = useCallback(() => {
      if (holdTimerRef.current) {
        clearTimeout(holdTimerRef.current);
        holdTimerRef.current = null;
      }
      holdAnchorRef.current = null;
    }, []);

    useEffect(() => {
      return () => clearHoldTimer();
    }, [clearHoldTimer]);

    useEffect(() => {
      workingStrokesRef.current = page.strokes;
      workingShapesRef.current = page.shapes;
      workingTapesRef.current = tapes;
    }, [page.strokes, page.shapes, tapes]);

    const clearLassoSelection = useCallback(() => {
      setSelectedStrokeIds(new Set());
      setSelectedShapeIds(new Set());
      setSelectedTapeIds(new Set());
      setSelectedTextIds(new Set());
      setSelectedStickyIds(new Set());
      setSelectedImageIds(new Set());
      setLassoDragVisual({ dx: 0, dy: 0 });
    }, []);

    useEffect(() => {
      if (readOnly || tool !== 'lasso') clearLassoSelection();
      if (readOnly || tool !== 'text') setActiveTextId(null);
      if (readOnly || tool !== 'sticky') setActiveStickyId(null);
      if (readOnly || tool !== 'tape') setActiveTapeId(null);
      if (readOnly || tool !== 'pan') setActiveImageId(null);
    }, [readOnly, tool, clearLassoSelection]);

    const commitSnapshot = useCallback(
      (patch: Partial<PageContentSnapshot>) => {
        onCommitChange(page.id, {
          strokes: patch.strokes ?? page.strokes,
          shapes: patch.shapes ?? page.shapes,
          textBoxes: patch.textBoxes ?? page.textBoxes,
          tapes: patch.tapes ?? tapes,
          stickyNotes: patch.stickyNotes ?? stickyNotes,
          images: patch.images ?? images,
        });
      },
      [onCommitChange, page.id, page.strokes, page.shapes, page.textBoxes, tapes, stickyNotes, images],
    );

    // Smart magnetic alignment engine for TextBoxes, StickyNotes, and Images
    const snapBoxPosition = useCallback(
      (selfId: string, rawX: number, rawY: number, boxW: number, boxH: number) => {
        if (!alignObjects) {
          return { x: rawX, y: rawY, guideX: null as number | null, guideY: null as number | null };
        }
        const THRESH = 8;
        const xTargets: number[] = [page.width / 2, 48, page.width - 48];
        const yTargets: number[] = [page.height / 2, 48, page.height - 48];

        for (const tb of page.textBoxes) {
          if (tb.id === selfId) continue;
          xTargets.push(tb.x, tb.x + tb.width / 2, tb.x + tb.width);
          yTargets.push(tb.y, tb.y + 20);
        }
        for (const sn of stickyNotes) {
          if (sn.id === selfId) continue;
          xTargets.push(sn.x, sn.x + sn.width / 2, sn.x + sn.width);
          yTargets.push(sn.y, sn.y + sn.height / 2, sn.y + sn.height);
        }
        for (const im of images) {
          if (im.id === selfId) continue;
          xTargets.push(im.x, im.x + im.width / 2, im.x + im.width);
          yTargets.push(im.y, im.y + im.height / 2, im.y + im.height);
        }

        let snappedX = rawX;
        let guideX: number | null = null;
        let bestDx = THRESH + 1;
        const xAnchors = [
          { offset: 0, val: rawX },
          { offset: boxW / 2, val: rawX + boxW / 2 },
          { offset: boxW, val: rawX + boxW },
        ];
        for (const target of xTargets) {
          for (const a of xAnchors) {
            const d = Math.abs(a.val - target);
            if (d < bestDx) {
              bestDx = d;
              snappedX = Math.round(target - a.offset);
              guideX = target;
            }
          }
        }

        let snappedY = rawY;
        let guideY: number | null = null;
        let bestDy = THRESH + 1;
        const yAnchors = [
          { offset: 0, val: rawY },
          { offset: boxH / 2, val: rawY + boxH / 2 },
          { offset: boxH, val: rawY + boxH },
        ];
        for (const target of yTargets) {
          for (const a of yAnchors) {
            const d = Math.abs(a.val - target);
            if (d < bestDy) {
              bestDy = d;
              snappedY = Math.round(target - a.offset);
              guideY = target;
            }
          }
        }

        return { x: snappedX, y: snappedY, guideX, guideY };
      },
      [alignObjects, page.width, page.height, page.textBoxes, stickyNotes, images],
    );

    // Convert screen pointer drag delta into logical page delta accounting for rotation & zoom
    const screenDeltaToPage = useCallback(
      (screenDx: number, screenDy: number) => {
        const dx = screenDx / zoom;
        const dy = screenDy / zoom;
        if (rotation === 90) return { dx: dy, dy: -dx };
        if (rotation === 180) return { dx: -dx, dy: -dy };
        if (rotation === 270) return { dx: -dy, dy: dx };
        return { dx, dy };
      },
      [zoom, rotation],
    );

    // Resolve HD PDF background when page is near viewport
    useEffect(() => {
      if (!isNearViewport) return;
      let cancelled = false;
      const resolvePdfBg = async () => {
        if (page.pdfPageIndex < 0 && !page.pdfBgDataUrl) {
          setPdfResolvedUrl('');
          return;
        }
        const localHd = await getPdfPageAsset(`${notebookId}_${page.id}`);
        if (!cancelled) {
          setPdfResolvedUrl(localHd || page.pdfBgDataUrl || '');
        }
      };
      void resolvePdfBg();
      return () => {
        cancelled = true;
      };
    }, [isNearViewport, notebookId, page.id, page.pdfPageIndex, page.pdfBgDataUrl]);

    // Render background template / PDF canvas
    useEffect(() => {
      if (!isNearViewport) return;
      const canvas = bgCanvasRef.current;
      if (!canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(page.width * dpr);
      canvas.height = Math.round(page.height * dpr);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.save();
      ctx.scale(dpr, dpr);
      drawPaperTemplate(ctx, page.width, page.height, page.template, page.paperColor);

      if (pdfResolvedUrl) {
        let cancelled = false;
        const img = new Image();
        img.onload = () => {
          if (cancelled) return;
          ctx.drawImage(img, 0, 0, page.width, page.height);
        };
        img.src = pdfResolvedUrl;
        ctx.restore();
        return () => {
          cancelled = true;
        };
      }
      ctx.restore();
    }, [isNearViewport, page.width, page.height, page.template, page.paperColor, pdfResolvedUrl]);

    // Render foreground ink, shapes, tapes & lasso preview
    const renderInkLayer = useCallback(() => {
      if (!isNearViewport) return;
      const canvas = inkCanvasRef.current;
      if (!canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.round(page.width * dpr);
      const targetH = Math.round(page.height * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      ctx.save();
      ctx.scale(dpr, dpr);

      const dragOffset = draggingSelectionRef.current;

      for (const s of workingStrokesRef.current) {
        const selected = selectedStrokeIds.has(s.id);
        if (selected && dragOffset && (dragOffset.dx !== 0 || dragOffset.dy !== 0)) {
          ctx.save();
          ctx.translate(dragOffset.dx, dragOffset.dy);
          drawStroke(ctx, s, true);
          ctx.restore();
        } else {
          drawStroke(ctx, s, selected);
        }
      }

      for (const sh of workingShapesRef.current) {
        const selected = selectedShapeIds.has(sh.id);
        if (selected && dragOffset && (dragOffset.dx !== 0 || dragOffset.dy !== 0)) {
          ctx.save();
          ctx.translate(dragOffset.dx, dragOffset.dy);
          drawShape(ctx, sh, true);
          ctx.restore();
        } else {
          drawShape(ctx, sh, selected);
        }
      }

      for (const tp of workingTapesRef.current) {
        const selected = selectedTapeIds.has(tp.id);
        if (selected && dragOffset && (dragOffset.dx !== 0 || dragOffset.dy !== 0)) {
          ctx.save();
          ctx.translate(dragOffset.dx, dragOffset.dy);
          drawStudyTapeOnCanvas(ctx, tp, true);
          ctx.restore();
        } else {
          drawStudyTapeOnCanvas(ctx, tp, selected);
        }
      }

      if (activeStrokeRef.current) {
        drawStroke(ctx, activeStrokeRef.current);
      }
      if (activeShapeRef.current) {
        drawShape(ctx, activeShapeRef.current);
      }
      if (activeTapeRef.current) {
        drawStudyTapeOnCanvas(ctx, activeTapeRef.current);
      }

      if (lassoPolygonRef.current.length > 1) {
        ctx.save();
        ctx.strokeStyle = '#1F4E46';
        ctx.fillStyle = 'rgba(31, 78, 70, 0.08)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(lassoPolygonRef.current[0].x, lassoPolygonRef.current[0].y);
        for (let i = 1; i < lassoPolygonRef.current.length; i++) {
          ctx.lineTo(lassoPolygonRef.current[i].x, lassoPolygonRef.current[i].y);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      if (lassoRectRef.current) {
        const r = lassoRectRef.current;
        const rx = Math.min(r.x1, r.x2);
        const ry = Math.min(r.y1, r.y2);
        const rw = Math.abs(r.x2 - r.x1);
        const rh = Math.abs(r.y2 - r.y1);
        ctx.save();
        ctx.strokeStyle = '#1F4E46';
        ctx.fillStyle = 'rgba(31, 78, 70, 0.08)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([5, 5]);
        ctx.fillRect(rx, ry, rw, rh);
        ctx.strokeRect(rx, ry, rw, rh);
        ctx.restore();
      }

      ctx.restore();
    }, [isNearViewport, page.width, page.height, selectedStrokeIds, selectedShapeIds, selectedTapeIds]);

    useEffect(() => {
      renderInkLayer();
    }, [page.strokes, page.shapes, tapes, renderInkLayer]);

    // Rotation-aware screen pointer -> logical page coordinate conversion
    const clientToPage = useCallback(
      (clientX: number, clientY: number) => {
        const canvas = inkCanvasRef.current;
        if (!canvas) return { x: 0, y: 0 };
        const rect = canvas.getBoundingClientRect();
        const u = (clientX - rect.left) / Math.max(1, rect.width);
        const v = (clientY - rect.top) / Math.max(1, rect.height);

        let x = u * page.width;
        let y = v * page.height;
        if (rotation === 90) {
          x = v * page.width;
          y = (1 - u) * page.height;
        } else if (rotation === 180) {
          x = (1 - u) * page.width;
          y = (1 - v) * page.height;
        } else if (rotation === 270) {
          x = (1 - v) * page.width;
          y = u * page.height;
        }

        return {
          x: Math.round(x * 10) / 10,
          y: Math.round(y * 10) / 10,
        };
      },
      [page.width, page.height, rotation],
    );

    const hasAnySelection =
      selectedStrokeIds.size > 0 ||
      selectedShapeIds.size > 0 ||
      selectedTapeIds.size > 0 ||
      selectedTextIds.size > 0 ||
      selectedStickyIds.size > 0 ||
      selectedImageIds.size > 0;

    const selectionBounds = useMemo(() => {
      if (!hasAnySelection) return null;
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;

      for (const s of page.strokes) {
        if (!selectedStrokeIds.has(s.id)) continue;
        const b = getStrokeBounds(s);
        minX = Math.min(minX, b.minX);
        minY = Math.min(minY, b.minY);
        maxX = Math.max(maxX, b.maxX);
        maxY = Math.max(maxY, b.maxY);
      }
      for (const sh of page.shapes) {
        if (!selectedShapeIds.has(sh.id)) continue;
        minX = Math.min(minX, sh.x1, sh.x2);
        minY = Math.min(minY, sh.y1, sh.y2);
        maxX = Math.max(maxX, sh.x1, sh.x2);
        maxY = Math.max(maxY, sh.y1, sh.y2);
      }
      for (const tp of tapes) {
        if (!selectedTapeIds.has(tp.id)) continue;
        minX = Math.min(minX, tp.x);
        minY = Math.min(minY, tp.y);
        maxX = Math.max(maxX, tp.x + tp.width);
        maxY = Math.max(maxY, tp.y + tp.height);
      }
      for (const tb of page.textBoxes) {
        if (!selectedTextIds.has(tb.id)) continue;
        minX = Math.min(minX, tb.x);
        minY = Math.min(minY, tb.y);
        maxX = Math.max(maxX, tb.x + tb.width);
        maxY = Math.max(maxY, tb.y + 42);
      }
      for (const sn of stickyNotes) {
        if (!selectedStickyIds.has(sn.id)) continue;
        minX = Math.min(minX, sn.x);
        minY = Math.min(minY, sn.y);
        maxX = Math.max(maxX, sn.x + sn.width);
        maxY = Math.max(maxY, sn.y + sn.height);
      }
      for (const im of images) {
        if (!selectedImageIds.has(im.id)) continue;
        minX = Math.min(minX, im.x);
        minY = Math.min(minY, im.y);
        maxX = Math.max(maxX, im.x + im.width);
        maxY = Math.max(maxY, im.y + im.height);
      }

      if (!Number.isFinite(minX)) return null;
      return { minX: minX - 10, minY: minY - 10, maxX: maxX + 10, maxY: maxY + 10 };
    }, [
      hasAnySelection,
      page.strokes,
      page.shapes,
      page.textBoxes,
      tapes,
      stickyNotes,
      images,
      selectedStrokeIds,
      selectedShapeIds,
      selectedTapeIds,
      selectedTextIds,
      selectedStickyIds,
      selectedImageIds,
    ]);

    const eraseAt = (x: number, y: number) => {
      const r = eraserSize;
      if (eraserMode === 'stroke') {
        const prevCount =
          workingStrokesRef.current.length +
          workingShapesRef.current.length +
          workingTapesRef.current.length;
        workingStrokesRef.current = workingStrokesRef.current.filter(
          (s) => !hitTestStroke(s, x, y, r),
        );
        workingShapesRef.current = workingShapesRef.current.filter(
          (sh) => !hitTestShape(sh, x, y, r),
        );
        workingTapesRef.current = workingTapesRef.current.filter(
          (tp) => !hitTestRect(tp.x, tp.y, tp.width, tp.height, x, y, r * 0.5),
        );
        const nextCount =
          workingStrokesRef.current.length +
          workingShapesRef.current.length +
          workingTapesRef.current.length;
        if (nextCount !== prevCount) {
          eraserDirtyRef.current = true;
          renderInkLayer();
        }
        return;
      }

      let modified = false;
      const nextStrokes: StrokeData[] = [];
      for (const s of workingStrokesRef.current) {
        if (!hitTestStroke(s, x, y, r)) {
          nextStrokes.push(s);
          continue;
        }
        modified = true;
        let segment: number[] = [];
        for (let i = 0; i < s.points.length; i += 3) {
          const px = s.points[i];
          const py = s.points[i + 1];
          const pp = s.points[i + 2];
          if (Math.hypot(px - x, py - y) > r + s.width / 2) {
            segment.push(px, py, pp);
          } else {
            if (segment.length >= 6) {
              nextStrokes.push({ ...s, id: makeSafeId('st'), points: segment });
            }
            segment = [];
          }
        }
        if (segment.length >= 6) {
          nextStrokes.push({ ...s, id: makeSafeId('st'), points: segment });
        }
      }

      const nextShapes = workingShapesRef.current.filter((sh) => !hitTestShape(sh, x, y, r));
      if (nextShapes.length !== workingShapesRef.current.length) modified = true;

      const nextTapes = workingTapesRef.current.filter(
        (tp) => !hitTestRect(tp.x, tp.y, tp.width, tp.height, x, y, r * 0.5),
      );
      if (nextTapes.length !== workingTapesRef.current.length) modified = true;

      if (modified) {
        workingStrokesRef.current = nextStrokes.slice(0, BLUEPRINT_LIMITS.MAX_STROKES);
        workingShapesRef.current = nextShapes;
        workingTapesRef.current = nextTapes;
        eraserDirtyRef.current = true;
        renderInkLayer();
      }
    };

    const scheduleHoldSnap = useCallback(
      (anchorX: number, anchorY: number) => {
        clearHoldTimer();
        if (!drawAndHoldEnabled) return;
        holdAnchorRef.current = { x: anchorX, y: anchorY };
        holdTimerRef.current = setTimeout(() => {
          const st = activeStrokeRef.current;
          if (!st || st.tool !== 'pen') return;
          const snapped = detectSnappedShape(
            st.points,
            st.color,
            Math.max(1.5, st.width),
            shapeFillEnabled ? hexToSoftFill(st.color) : 'transparent',
          );
          if (snapped) {
            activeStrokeRef.current = null;
            activeShapeRef.current = snapped;
            setSnapFlash(true);
            setTimeout(() => setSnapFlash(false), 380);
            renderInkLayer();
          }
        }, 500);
      },
      [clearHoldTimer, drawAndHoldEnabled, shapeFillEnabled, renderInkLayer],
    );

    const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
      onActivatePage(page.id);
      if (e.pointerType === 'mouse' && e.button !== 0) return;

      const { x, y } = clientToPage(e.clientX, e.clientY);

      // In Read-Only mode OR Pan mode: Study Tape remains tappable for active recall!
      if (readOnly || tool === 'pan') {
        const hitTape = [...workingTapesRef.current]
          .reverse()
          .find((tp) => hitTestRect(tp.x, tp.y, tp.width, tp.height, x, y, 4));
        if (hitTape) {
          const nextTapes = workingTapesRef.current.map((tp) =>
            tp.id === hitTape.id ? { ...tp, revealed: !tp.revealed } : tp,
          );
          workingTapesRef.current = nextTapes;
          commitSnapshot({ tapes: nextTapes });
        }
        return;
      }

      // Palm rejection: touch input scrolls while stylus writes
      if (palmRejection && e.pointerType === 'touch') return;

      e.currentTarget.setPointerCapture(e.pointerId);

      if (tool === 'text') {
        if (page.textBoxes.length >= BLUEPRINT_LIMITS.MAX_TEXTBOXES) return;
        const newBox: TextBoxData = {
          id: makeSafeId('txt'),
          x: Math.max(20, Math.min(page.width - 220, Math.round(x))),
          y: Math.max(20, Math.min(page.height - 80, Math.round(y))),
          width: 240,
          text: '',
          fontSize: 16,
          color: page.paperColor === 'dark' ? '#F2EFE9' : inkColor,
          bold: false,
        };
        commitSnapshot({ textBoxes: [...page.textBoxes, newBox] });
        setActiveTextId(newBox.id);
        return;
      }

      if (tool === 'sticky') {
        if (stickyNotes.length >= BLUEPRINT_LIMITS.MAX_STICKY_NOTES) return;
        const noteW = 196;
        const noteH = 168;
        const newNote: StickyNoteData = {
          id: makeSafeId('sn'),
          x: Math.max(16, Math.min(page.width - noteW - 16, Math.round(x - noteW / 2))),
          y: Math.max(16, Math.min(page.height - noteH - 16, Math.round(y - 24))),
          width: noteW,
          height: noteH,
          text: '',
          color: stickyColor,
        };
        commitSnapshot({ stickyNotes: [...stickyNotes, newNote] });
        setActiveStickyId(newNote.id);
        return;
      }

      drawingPointerIdRef.current = e.pointerId;

      if (tool === 'pen' || tool === 'highlighter') {
        const rawPressure = e.pointerType === 'pen' && e.pressure > 0 ? e.pressure : 0.52;
        const pressure = Math.round(rawPressure * 100) / 100;
        activeStrokeRef.current = {
          id: makeSafeId('st'),
          tool,
          penType: penStyle,
          color: tool === 'highlighter' ? highlighterColor : inkColor,
          width: tool === 'highlighter' ? highlighterWidth : strokeWidth,
          opacity: tool === 'highlighter' ? 0.36 : 1,
          points: [x, y, pressure],
        };
        if (tool === 'pen' && drawAndHoldEnabled) {
          scheduleHoldSnap(x, y);
        }
        renderInkLayer();
        return;
      }

      if (tool === 'eraser') {
        eraserDirtyRef.current = false;
        eraseAt(x, y);
        return;
      }

      if (tool === 'shape') {
        activeShapeRef.current = {
          id: makeSafeId('sh'),
          kind: shapeKind,
          color: inkColor,
          strokeWidth: Math.max(1.5, strokeWidth),
          fill:
            shapeFillEnabled && shapeKind !== 'line' && shapeKind !== 'arrow'
              ? hexToSoftFill(inkColor)
              : 'transparent',
          x1: x,
          y1: y,
          x2: x,
          y2: y,
        };
        renderInkLayer();
        return;
      }

      if (tool === 'tape') {
        const hitTape = [...workingTapesRef.current]
          .reverse()
          .find((tp) => hitTestRect(tp.x, tp.y, tp.width, tp.height, x, y, 4));
        if (hitTape) {
          tapeTapCandidateRef.current = { id: hitTape.id, startX: x, startY: y };
          return;
        }
        setActiveTapeId(null);
        activeTapeRef.current = {
          id: makeSafeId('tp'),
          x,
          y: Math.max(0, y - 13),
          width: 4,
          height: 26,
          color: tapeColor,
          pattern: tapePattern,
          revealed: false,
        };
        renderInkLayer();
        return;
      }

      if (tool === 'lasso') {
        if (
          selectionBounds &&
          x >= selectionBounds.minX &&
          x <= selectionBounds.maxX &&
          y >= selectionBounds.minY &&
          y <= selectionBounds.maxY
        ) {
          draggingSelectionRef.current = { startX: x, startY: y, dx: 0, dy: 0 };
          return;
        }
        clearLassoSelection();
        if (lassoMode === 'rectangular') {
          lassoRectRef.current = { x1: x, y1: y, x2: x, y2: y };
        } else {
          lassoPolygonRef.current = [{ x, y }];
        }
        renderInkLayer();
      }
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (readOnly || drawingPointerIdRef.current !== e.pointerId) return;
      const { x, y } = clientToPage(e.clientX, e.clientY);

      if (activeStrokeRef.current) {
        const pts = activeStrokeRef.current.points;
        const lastX = pts[pts.length - 3];
        const lastY = pts[pts.length - 2];
        if (Math.hypot(x - lastX, y - lastY) < 1.8) return;
        const rawPressure = e.pointerType === 'pen' && e.pressure > 0 ? e.pressure : 0.52;
        const pressure = Math.round(rawPressure * 100) / 100;
        pts.push(x, y, pressure);

        if (activeStrokeRef.current.tool === 'pen' && drawAndHoldEnabled) {
          const anchor = holdAnchorRef.current;
          if (!anchor || Math.hypot(x - anchor.x, y - anchor.y) > 5) {
            scheduleHoldSnap(x, y);
          }
        }
        renderInkLayer();
        return;
      }

      if (tool === 'eraser') {
        eraseAt(x, y);
        return;
      }

      if (activeShapeRef.current) {
        activeShapeRef.current = { ...activeShapeRef.current, x2: x, y2: y };
        renderInkLayer();
        return;
      }

      if (tapeTapCandidateRef.current) {
        const { startX, startY } = tapeTapCandidateRef.current;
        if (Math.hypot(x - startX, y - startY) >= 12) {
          tapeTapCandidateRef.current = null;
          activeTapeRef.current = {
            id: makeSafeId('tp'),
            x: Math.min(startX, x),
            y: Math.min(startY, y) - 10,
            width: Math.abs(x - startX),
            height: Math.max(26, Math.abs(y - startY)),
            color: tapeColor,
            pattern: tapePattern,
            revealed: false,
          };
          renderInkLayer();
        }
        return;
      }

      if (activeTapeRef.current) {
        const startX = activeTapeRef.current.x;
        const baseY = activeTapeRef.current.y;
        const nextW = Math.max(12, Math.abs(x - startX));
        const nextH = Math.max(26, Math.abs(y - baseY));
        activeTapeRef.current = {
          ...activeTapeRef.current,
          x: x < startX ? x : startX,
          width: nextW,
          height: Math.min(180, nextH),
        };
        renderInkLayer();
        return;
      }

      if (draggingSelectionRef.current) {
        const dx = Math.round((x - draggingSelectionRef.current.startX) * 10) / 10;
        const dy = Math.round((y - draggingSelectionRef.current.startY) * 10) / 10;
        draggingSelectionRef.current.dx = dx;
        draggingSelectionRef.current.dy = dy;
        setLassoDragVisual({ dx, dy });
        renderInkLayer();
        return;
      }

      if (lassoRectRef.current) {
        lassoRectRef.current = { ...lassoRectRef.current, x2: x, y2: y };
        renderInkLayer();
        return;
      }

      if (lassoPolygonRef.current.length > 0) {
        const prev = lassoPolygonRef.current[lassoPolygonRef.current.length - 1];
        if (Math.hypot(x - prev.x, y - prev.y) >= 4) {
          lassoPolygonRef.current.push({ x, y });
          renderInkLayer();
        }
      }
    };

    const finishPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (drawingPointerIdRef.current !== e.pointerId) return;
      drawingPointerIdRef.current = null;
      clearHoldTimer();

      if (activeStrokeRef.current) {
        const finished = activeStrokeRef.current;
        activeStrokeRef.current = null;
        const nextStrokes = [...workingStrokesRef.current, finished].slice(-BLUEPRINT_LIMITS.MAX_STROKES);
        workingStrokesRef.current = nextStrokes;
        commitSnapshot({ strokes: nextStrokes });
        renderInkLayer();
        return;
      }

      if (tool === 'eraser' && eraserDirtyRef.current) {
        eraserDirtyRef.current = false;
        commitSnapshot({
          strokes: workingStrokesRef.current,
          shapes: workingShapesRef.current,
          tapes: workingTapesRef.current,
        });
        return;
      }

      if (activeShapeRef.current) {
        const finishedShape = activeShapeRef.current;
        activeShapeRef.current = null;
        if (Math.hypot(finishedShape.x2 - finishedShape.x1, finishedShape.y2 - finishedShape.y1) >= 8) {
          const nextShapes = [...workingShapesRef.current, finishedShape].slice(-BLUEPRINT_LIMITS.MAX_SHAPES);
          workingShapesRef.current = nextShapes;
          commitSnapshot({ shapes: nextShapes });
        }
        renderInkLayer();
        return;
      }

      if (tapeTapCandidateRef.current) {
        const tappedId = tapeTapCandidateRef.current.id;
        tapeTapCandidateRef.current = null;
        setActiveTapeId(tappedId);
        const nextTapes = workingTapesRef.current.map((tp) =>
          tp.id === tappedId ? { ...tp, revealed: !tp.revealed } : tp,
        );
        workingTapesRef.current = nextTapes;
        commitSnapshot({ tapes: nextTapes });
        renderInkLayer();
        return;
      }

      if (activeTapeRef.current) {
        const finishedTape = activeTapeRef.current;
        activeTapeRef.current = null;
        if (finishedTape.width >= 16) {
          const clampedTape: StudyTapeData = {
            ...finishedTape,
            x: Math.round(finishedTape.x),
            y: Math.round(finishedTape.y),
            width: Math.round(finishedTape.width),
            height: Math.round(finishedTape.height),
          };
          const nextTapes = [...workingTapesRef.current, clampedTape].slice(-BLUEPRINT_LIMITS.MAX_TAPES);
          workingTapesRef.current = nextTapes;
          setActiveTapeId(clampedTape.id);
          commitSnapshot({ tapes: nextTapes });
        }
        renderInkLayer();
        return;
      }

      if (draggingSelectionRef.current) {
        const { dx, dy } = draggingSelectionRef.current;
        draggingSelectionRef.current = null;
        setLassoDragVisual({ dx: 0, dy: 0 });
        if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
          const movedStrokes = workingStrokesRef.current.map((s) => {
            if (!selectedStrokeIds.has(s.id)) return s;
            const shifted: number[] = [];
            for (let i = 0; i < s.points.length; i += 3) {
              shifted.push(
                Math.round((s.points[i] + dx) * 10) / 10,
                Math.round((s.points[i + 1] + dy) * 10) / 10,
                s.points[i + 2],
              );
            }
            return { ...s, points: shifted };
          });
          const movedShapes = workingShapesRef.current.map((sh) => {
            if (!selectedShapeIds.has(sh.id)) return sh;
            return {
              ...sh,
              x1: Math.round((sh.x1 + dx) * 10) / 10,
              y1: Math.round((sh.y1 + dy) * 10) / 10,
              x2: Math.round((sh.x2 + dx) * 10) / 10,
              y2: Math.round((sh.y2 + dy) * 10) / 10,
            };
          });
          const movedTapes = workingTapesRef.current.map((tp) =>
            selectedTapeIds.has(tp.id)
              ? { ...tp, x: Math.round(tp.x + dx), y: Math.round(tp.y + dy) }
              : tp,
          );
          const movedTexts = page.textBoxes.map((tb) =>
            selectedTextIds.has(tb.id)
              ? { ...tb, x: Math.round(tb.x + dx), y: Math.round(tb.y + dy) }
              : tb,
          );
          const movedStickies = stickyNotes.map((sn) =>
            selectedStickyIds.has(sn.id)
              ? { ...sn, x: Math.round(sn.x + dx), y: Math.round(sn.y + dy) }
              : sn,
          );
          const movedImages = images.map((im) =>
            selectedImageIds.has(im.id)
              ? { ...im, x: Math.round(im.x + dx), y: Math.round(im.y + dy) }
              : im,
          );

          workingStrokesRef.current = movedStrokes;
          workingShapesRef.current = movedShapes;
          workingTapesRef.current = movedTapes;
          commitSnapshot({
            strokes: movedStrokes,
            shapes: movedShapes,
            tapes: movedTapes,
            textBoxes: movedTexts,
            stickyNotes: movedStickies,
            images: movedImages,
          });
        }
        renderInkLayer();
        return;
      }

      const marquee = lassoRectRef.current;
      const poly = lassoPolygonRef.current;
      lassoRectRef.current = null;
      lassoPolygonRef.current = [];

      const validSelection =
        (lassoMode === 'rectangular' &&
          marquee &&
          Math.abs(marquee.x2 - marquee.x1) > 6 &&
          Math.abs(marquee.y2 - marquee.y1) > 6) ||
        (lassoMode === 'freehand' && poly.length > 2);

      if (validSelection) {
        const nextStrokeSel = new Set<string>();
        const nextShapeSel = new Set<string>();
        const nextTapeSel = new Set<string>();
        const nextTextSel = new Set<string>();
        const nextStickySel = new Set<string>();
        const nextImageSel = new Set<string>();

        if (lassoFilter.handwriting) {
          for (const s of workingStrokesRef.current) {
            if (lassoMode === 'rectangular' && marquee) {
              const minX = Math.min(marquee.x1, marquee.x2);
              const maxX = Math.max(marquee.x1, marquee.x2);
              const minY = Math.min(marquee.y1, marquee.y2);
              const maxY = Math.max(marquee.y1, marquee.y2);
              for (let i = 0; i < s.points.length; i += 3) {
                if (
                  s.points[i] >= minX &&
                  s.points[i] <= maxX &&
                  s.points[i + 1] >= minY &&
                  s.points[i + 1] <= maxY
                ) {
                  nextStrokeSel.add(s.id);
                  break;
                }
              }
            } else {
              for (let i = 0; i < s.points.length; i += 3) {
                if (isPointInPolygon(s.points[i], s.points[i + 1], poly)) {
                  nextStrokeSel.add(s.id);
                  break;
                }
              }
            }
          }
        }

        if (lassoFilter.shapes) {
          for (const sh of workingShapesRef.current) {
            const minX = Math.min(sh.x1, sh.x2);
            const minY = Math.min(sh.y1, sh.y2);
            const w = Math.max(4, Math.abs(sh.x2 - sh.x1));
            const h = Math.max(4, Math.abs(sh.y2 - sh.y1));
            if (isRectInsideSelection(minX, minY, w, h, lassoMode, poly, marquee)) {
              nextShapeSel.add(sh.id);
            }
          }
        }

        if (lassoFilter.tapes) {
          for (const tp of workingTapesRef.current) {
            if (isRectInsideSelection(tp.x, tp.y, tp.width, tp.height, lassoMode, poly, marquee)) {
              nextTapeSel.add(tp.id);
            }
          }
        }

        if (lassoFilter.textBoxes) {
          for (const tb of page.textBoxes) {
            if (isRectInsideSelection(tb.x, tb.y, tb.width, 40, lassoMode, poly, marquee)) {
              nextTextSel.add(tb.id);
            }
          }
        }

        if (lassoFilter.stickyNotes && showStickyNotes) {
          for (const sn of stickyNotes) {
            if (isRectInsideSelection(sn.x, sn.y, sn.width, sn.height, lassoMode, poly, marquee)) {
              nextStickySel.add(sn.id);
            }
          }
        }

        if (lassoFilter.images) {
          for (const im of images) {
            if (isRectInsideSelection(im.x, im.y, im.width, im.height, lassoMode, poly, marquee)) {
              nextImageSel.add(im.id);
            }
          }
        }

        setSelectedStrokeIds(nextStrokeSel);
        setSelectedShapeIds(nextShapeSel);
        setSelectedTapeIds(nextTapeSel);
        setSelectedTextIds(nextTextSel);
        setSelectedStickyIds(nextStickySel);
        setSelectedImageIds(nextImageSel);
      }

      renderInkLayer();
    };

    const handleLassoRecolor = (color: string) => {
      const updatedStrokes = page.strokes.map((s) =>
        selectedStrokeIds.has(s.id) ? { ...s, color } : s,
      );
      const updatedShapes = page.shapes.map((sh) =>
        selectedShapeIds.has(sh.id) ? { ...sh, color } : sh,
      );
      commitSnapshot({ strokes: updatedStrokes, shapes: updatedShapes });
    };

    const handleLassoDelete = () => {
      const remainingStrokes = page.strokes.filter((s) => !selectedStrokeIds.has(s.id));
      const remainingShapes = page.shapes.filter((sh) => !selectedShapeIds.has(sh.id));
      const remainingTapes = tapes.filter((tp) => !selectedTapeIds.has(tp.id));
      const remainingTexts = page.textBoxes.filter((tb) => !selectedTextIds.has(tb.id));
      const remainingStickies = stickyNotes.filter((sn) => !selectedStickyIds.has(sn.id));
      const remainingImages = images.filter((im) => !selectedImageIds.has(im.id));
      clearLassoSelection();
      commitSnapshot({
        strokes: remainingStrokes,
        shapes: remainingShapes,
        tapes: remainingTapes,
        textBoxes: remainingTexts,
        stickyNotes: remainingStickies,
        images: remainingImages,
      });
    };

    const handleLassoOcr = () => {
      const selected = page.strokes.filter((s) => selectedStrokeIds.has(s.id));
      if (selected.length > 0) {
        onOcrSelectedStrokes(page.id, selected);
      }
    };

    const updateTextBox = (id: string, patch: Partial<TextBoxData>) => {
      commitSnapshot({ textBoxes: page.textBoxes.map((b) => (b.id === id ? { ...b, ...patch } : b)) });
    };
    const deleteTextBox = (id: string) => {
      if (activeTextId === id) setActiveTextId(null);
      commitSnapshot({ textBoxes: page.textBoxes.filter((b) => b.id !== id) });
    };

    const updateStickyNote = (id: string, patch: Partial<StickyNoteData>) => {
      commitSnapshot({
        stickyNotes: stickyNotes.map((sn) => (sn.id === id ? { ...sn, ...patch } : sn)),
      });
    };
    const deleteStickyNote = (id: string) => {
      if (activeStickyId === id) setActiveStickyId(null);
      commitSnapshot({ stickyNotes: stickyNotes.filter((sn) => sn.id !== id) });
    };

    const updateImage = (id: string, patch: Partial<PageImageData>) => {
      commitSnapshot({ images: images.map((im) => (im.id === id ? { ...im, ...patch } : im)) });
    };
    const deleteImage = (id: string) => {
      if (activeImageId === id) setActiveImageId(null);
      commitSnapshot({ images: images.filter((im) => im.id !== id) });
    };

    const activeTapeObj = useMemo(
      () => (activeTapeId ? tapes.find((tp) => tp.id === activeTapeId) || null : null),
      [activeTapeId, tapes],
    );

    const cursorClass = readOnly
      ? 'cursor-default'
      : tool === 'pan'
        ? 'cursor-grab active:cursor-grabbing'
        : tool === 'text'
          ? 'cursor-text'
          : tool === 'eraser'
            ? 'cursor-cell'
            : 'cursor-crosshair';

    const touchBehaviorClass =
      readOnly || tool === 'pan' || palmRejection ? 'touch-pan-x touch-pan-y' : 'canvas-touch-none';

    const swapped = rotation === 90 || rotation === 270;
    const effW = swapped ? page.height : page.width;
    const effH = swapped ? page.width : page.height;
    const scaledW = Math.round(effW * zoom);
    const scaledH = Math.round(effH * zoom);

    const innerTransform =
      rotation === 90
        ? `translate(${scaledW}px, 0px) scale(${zoom}) rotate(90deg)`
        : rotation === 180
          ? `translate(${scaledW}px, ${scaledH}px) scale(${zoom}) rotate(180deg)`
          : rotation === 270
            ? `translate(0px, ${scaledH}px) scale(${zoom}) rotate(270deg)`
            : `scale(${zoom})`;

    return (
      <div
        ref={(el) => registerPageEl(page.id, el)}
        data-page-id={page.id}
        className="relative shrink-0 snap-center flex flex-col items-center"
      >
        {/* Scaled & Rotation-Aware Bounding Container */}
        <div
          style={{ width: `${scaledW}px`, height: `${scaledH}px` }}
          className="relative shrink-0"
        >
          {!isNearViewport ? (
            <div className="w-full h-full rounded-[3px] bg-[#FDFCF9] dark:bg-[#1C1B19] shadow-md border border-black/8 dark:border-white/8" />
          ) : (
            <div
              style={{
                width: `${page.width}px`,
                height: `${page.height}px`,
                transform: innerTransform,
                transformOrigin: 'top left',
              }}
              className="relative rounded-[3px] shadow-[0_8px_28px_rgba(0,0,0,0.14)] dark:shadow-[0_12px_34px_rgba(0,0,0,0.52)] overflow-hidden border border-black/8 dark:border-white/8"
            >
              {/* Layer 1: Paper Template / PDF Background */}
              <canvas
                ref={bgCanvasRef}
                className="absolute inset-0 w-full h-full block pointer-events-none"
              />

              {/* Layer 2: Inserted Page Images */}
              <div className="absolute inset-0 pointer-events-none">
                {images.map((im) => {
                  const isLassoSel = selectedImageIds.has(im.id);
                  const isActive = !readOnly && activeImageId === im.id;
                  const interactive = !readOnly && (tool === 'pan' || isActive);
                  return (
                    <div
                      key={im.id}
                      style={{
                        left: `${im.x + (isLassoSel ? lassoDragVisual.dx : 0)}px`,
                        top: `${im.y + (isLassoSel ? lassoDragVisual.dy : 0)}px`,
                        width: `${im.width}px`,
                        height: `${im.height}px`,
                      }}
                      onClick={(e) => {
                        if (!interactive) return;
                        e.stopPropagation();
                        onActivatePage(page.id);
                        setActiveImageId(im.id);
                      }}
                      className={`absolute rounded-md transition-shadow ${
                        interactive ? 'pointer-events-auto' : 'pointer-events-none'
                      } ${
                        isLassoSel || isActive
                          ? 'ring-2 ring-[#1F4E46] dark:ring-[#52A696] ring-offset-1'
                          : ''
                      }`}
                    >
                      <img
                        src={im.dataUrl}
                        alt=""
                        draggable={false}
                        onPointerDown={(e) => {
                          if (!interactive) return;
                          e.stopPropagation();
                          onActivatePage(page.id);
                          setActiveImageId(im.id);
                          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                          imageDragRef.current = {
                            id: im.id,
                            mode: 'move',
                            startClientX: e.clientX,
                            startClientY: e.clientY,
                            origX: im.x,
                            origY: im.y,
                            origW: im.width,
                            origH: im.height,
                          };
                        }}
                        onPointerMove={(e) => {
                          const drag = imageDragRef.current;
                          if (!drag || drag.id !== im.id || drag.mode !== 'move') return;
                          e.stopPropagation();
                          const { dx, dy } = screenDeltaToPage(
                            e.clientX - drag.startClientX,
                            e.clientY - drag.startClientY,
                          );
                          const rawX = Math.max(0, Math.min(page.width - im.width, Math.round(drag.origX + dx)));
                          const rawY = Math.max(0, Math.min(page.height - im.height, Math.round(drag.origY + dy)));
                          const snapped = snapBoxPosition(im.id, rawX, rawY, im.width, im.height);
                          setSnapGuides({ x: snapped.guideX, y: snapped.guideY });
                          updateImage(im.id, { x: snapped.x, y: snapped.y });
                        }}
                        onPointerUp={() => {
                          imageDragRef.current = null;
                          setSnapGuides({ x: null, y: null });
                        }}
                        className="w-full h-full object-contain rounded-md select-none cursor-move"
                      />

                      {isActive && (
                        <>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              deleteImage(im.id);
                            }}
                            className="absolute -top-3 -right-3 w-7 h-7 rounded-full bg-[#FDFCF9] dark:bg-[#1E1D1B] border border-[#DED9CD] dark:border-[#34322E] text-red-700 dark:text-red-400 shadow-md flex items-center justify-center"
                            aria-label={t.delete}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                          <div
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                              imageDragRef.current = {
                                id: im.id,
                                mode: 'resize',
                                startClientX: e.clientX,
                                startClientY: e.clientY,
                                origX: im.x,
                                origY: im.y,
                                origW: im.width,
                                origH: im.height,
                              };
                            }}
                            onPointerMove={(e) => {
                              const drag = imageDragRef.current;
                              if (!drag || drag.id !== im.id || drag.mode !== 'resize') return;
                              e.stopPropagation();
                              const { dx } = screenDeltaToPage(
                                e.clientX - drag.startClientX,
                                e.clientY - drag.startClientY,
                              );
                              const aspect = drag.origH / Math.max(1, drag.origW);
                              const nextW = Math.max(80, Math.min(page.width - drag.origX, Math.round(drag.origW + dx)));
                              const nextH = Math.max(60, Math.round(nextW * aspect));
                              updateImage(im.id, { width: nextW, height: nextH });
                            }}
                            onPointerUp={() => {
                              imageDragRef.current = null;
                            }}
                            className="absolute -bottom-2 -right-2 w-5 h-5 rounded-md bg-[#1F4E46] dark:bg-[#52A696] border-2 border-white dark:border-[#141413] shadow cursor-nwse-resize"
                          />
                        </>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Layer 3: Interactive Stylus Ink, Shapes, Study Tapes & Lasso Canvas */}
              <canvas
                ref={inkCanvasRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={finishPointer}
                onPointerCancel={finishPointer}
                className={`absolute inset-0 w-full h-full block ${touchBehaviorClass} ${cursorClass}`}
              />

              {/* Smart Object Alignment Magnetic Snap Guides */}
              {(snapGuides.x !== null || snapGuides.y !== null) && (
                <svg
                  viewBox={`0 0 ${page.width} ${page.height}`}
                  className="pointer-events-none absolute inset-0 w-full h-full z-25"
                >
                  {snapGuides.x !== null && (
                    <line
                      x1={snapGuides.x}
                      y1={0}
                      x2={snapGuides.x}
                      y2={page.height}
                      stroke="#1F4E46"
                      strokeWidth="1.2"
                      strokeDasharray="4 4"
                      opacity="0.85"
                    />
                  )}
                  {snapGuides.y !== null && (
                    <line
                      x1={0}
                      y1={snapGuides.y}
                      x2={page.width}
                      y2={snapGuides.y}
                      stroke="#1F4E46"
                      strokeWidth="1.2"
                      strokeDasharray="4 4"
                      opacity="0.85"
                    />
                  )}
                </svg>
              )}

              {/* Subtle visual pulse when Draw & Hold snaps a shape */}
              {snapFlash && (
                <div className="pointer-events-none absolute inset-0 border-2 border-[#1F4E46]/40 dark:border-[#52A696]/50 transition-opacity" />
              )}

              {/* Quick Study Tape action bar when tapped in Tape mode */}
              {!readOnly && tool === 'tape' && activeTapeObj && (
                <div
                  style={{
                    left: `${Math.max(8, Math.min(page.width - 110, activeTapeObj.x))}px`,
                    top: `${Math.max(8, activeTapeObj.y - 38)}px`,
                  }}
                  className="absolute z-20 flex items-center gap-1 rounded-lg border border-[#E4E0D6] dark:border-[#2E2C28] bg-[#FDFCF9] dark:bg-[#1E1D1B] px-1.5 py-1 shadow-md"
                >
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      const nextTapes = tapes.map((tp) =>
                        tp.id === activeTapeObj.id ? { ...tp, revealed: !tp.revealed } : tp,
                      );
                      commitSnapshot({ tapes: nextTapes });
                    }}
                    className="p-1 rounded text-[#4D4941] dark:text-[#C4BFB4] hover:bg-[#EFEBE2] dark:hover:bg-[#2A2825]"
                    aria-label={activeTapeObj.revealed ? t.tapeHideAll : t.tapeRevealAll}
                  >
                    {activeTapeObj.revealed ? (
                      <EyeOff className="w-3.5 h-3.5" />
                    ) : (
                      <Eye className="w-3.5 h-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveTapeId(null);
                      commitSnapshot({ tapes: tapes.filter((tp) => tp.id !== activeTapeObj.id) });
                    }}
                    className="p-1 rounded text-red-700 dark:text-red-400 hover:bg-red-500/10"
                    aria-label={t.delete}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Layer 4: Typed Text Boxes */}
              <div className="absolute inset-0 pointer-events-none">
                {page.textBoxes.map((box) => {
                  const isActive = !readOnly && activeTextId === box.id;
                  const isLassoSel = selectedTextIds.has(box.id);
                  const canInteract = !readOnly && (tool === 'text' || tool === 'pan' || isActive);
                  return (
                    <div
                      key={box.id}
                      style={{
                        left: `${box.x + (isLassoSel ? lassoDragVisual.dx : 0)}px`,
                        top: `${box.y + (isLassoSel ? lassoDragVisual.dy : 0)}px`,
                        width: `${box.width}px`,
                      }}
                      className={`absolute rounded-lg transition-colors ${
                        canInteract ? 'pointer-events-auto' : 'pointer-events-none'
                      } ${
                        isLassoSel
                          ? 'border border-dashed border-[#1F4E46] dark:border-[#52A696] bg-[#1F4E46]/5'
                          : isActive || (!readOnly && tool === 'text')
                            ? 'border border-dashed border-[#1F4E46]/65 dark:border-[#52A696]/70 bg-black/[0.02] dark:bg-white/[0.04]'
                            : 'border border-transparent hover:border-black/15'
                      }`}
                      onClick={(e) => {
                        if (!canInteract) return;
                        e.stopPropagation();
                        onActivatePage(page.id);
                        setActiveTextId(box.id);
                      }}
                    >
                      {isActive && (
                        <div className="absolute -top-9 left-0 flex items-center gap-1 rounded-lg border border-[#E4E0D6] dark:border-[#2E2C28] bg-[#FDFCF9] dark:bg-[#1E1D1B] px-1.5 py-1 shadow-md z-20">
                          <button
                            type="button"
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                              draggingTextRef.current = {
                                id: box.id,
                                startClientX: e.clientX,
                                startClientY: e.clientY,
                                origX: box.x,
                                origY: box.y,
                              };
                            }}
                            onPointerMove={(e) => {
                              const drag = draggingTextRef.current;
                              if (!drag || drag.id !== box.id) return;
                              e.stopPropagation();
                              const { dx, dy } = screenDeltaToPage(
                                e.clientX - drag.startClientX,
                                e.clientY - drag.startClientY,
                              );
                              const rawX = Math.max(8, Math.min(page.width - 120, Math.round(drag.origX + dx)));
                              const rawY = Math.max(8, Math.min(page.height - 40, Math.round(drag.origY + dy)));
                              const snapped = snapBoxPosition(box.id, rawX, rawY, box.width, 40);
                              setSnapGuides({ x: snapped.guideX, y: snapped.guideY });
                              updateTextBox(box.id, { x: snapped.x, y: snapped.y });
                            }}
                            onPointerUp={() => {
                              draggingTextRef.current = null;
                              setSnapGuides({ x: null, y: null });
                            }}
                            className="p-1 rounded text-[#666258] dark:text-[#A09B90] cursor-grab active:cursor-grabbing"
                            title={t.move}
                          >
                            <GripVertical className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => updateTextBox(box.id, { bold: !box.bold })}
                            className={`p-1 rounded ${
                              box.bold
                                ? 'bg-[#1F4E46] text-white dark:bg-[#52A696] dark:text-[#121917]'
                                : 'text-[#5A564D] dark:text-[#B5B0A4]'
                            }`}
                          >
                            <Bold className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateTextBox(box.id, { fontSize: Math.max(12, box.fontSize - 2) })
                            }
                            className="px-1.5 text-xs font-mono-num text-[#5A564D] dark:text-[#B5B0A4]"
                          >
                            A-
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateTextBox(box.id, { fontSize: Math.min(40, box.fontSize + 2) })
                            }
                            className="px-1.5 text-xs font-mono-num text-[#5A564D] dark:text-[#B5B0A4]"
                          >
                            A+
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteTextBox(box.id)}
                            className="p-1 rounded text-red-700 dark:text-red-400 hover:bg-red-500/10"
                            aria-label={t.delete}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}

                      <textarea
                        value={box.text}
                        readOnly={readOnly}
                        onChange={(e) => updateTextBox(box.id, { text: e.target.value })}
                        onFocus={() => {
                          if (readOnly) return;
                          onActivatePage(page.id);
                          setActiveTextId(box.id);
                        }}
                        placeholder={readOnly ? '' : t.textPlaceholder}
                        rows={Math.max(1, box.text.split('\n').length)}
                        style={{
                          fontSize: `${box.fontSize}px`,
                          color: box.color,
                          fontWeight: box.bold ? 600 : 400,
                        }}
                        className="w-full resize-none bg-transparent px-1.5 py-1 leading-snug focus:outline-none placeholder:text-black/30 dark:placeholder:text-white/30"
                      />
                    </div>
                  );
                })}
              </div>

              {/* Layer 5: Colored Sticky Notes (respects Show Sticky Notes setting) */}
              {showStickyNotes && (
                <div className="absolute inset-0 pointer-events-none">
                  {stickyNotes.map((note) => {
                    const isActive = !readOnly && activeStickyId === note.id;
                    const isLassoSel = selectedStickyIds.has(note.id);
                    const canInteract = !readOnly && (tool === 'sticky' || tool === 'pan' || isActive);
                    return (
                      <div
                        key={note.id}
                        style={{
                          left: `${note.x + (isLassoSel ? lassoDragVisual.dx : 0)}px`,
                          top: `${note.y + (isLassoSel ? lassoDragVisual.dy : 0)}px`,
                          width: `${note.width}px`,
                          minHeight: `${note.height}px`,
                          backgroundColor: note.color,
                        }}
                        onClick={(e) => {
                          if (!canInteract) return;
                          e.stopPropagation();
                          onActivatePage(page.id);
                          setActiveStickyId(note.id);
                        }}
                        className={`absolute rounded-md shadow-[0_6px_18px_rgba(0,0,0,0.14)] border border-black/10 flex flex-col overflow-hidden ${
                          canInteract ? 'pointer-events-auto' : 'pointer-events-none'
                        } ${
                          isLassoSel
                            ? 'ring-2 ring-[#1F4E46] dark:ring-[#52A696] ring-offset-1'
                            : isActive
                              ? 'ring-2 ring-black/25'
                              : ''
                        }`}
                      >
                        <div
                          onPointerDown={(e) => {
                            if (!canInteract) return;
                            e.stopPropagation();
                            onActivatePage(page.id);
                            setActiveStickyId(note.id);
                            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                            draggingStickyRef.current = {
                              id: note.id,
                              startClientX: e.clientX,
                              startClientY: e.clientY,
                              origX: note.x,
                              origY: note.y,
                            };
                          }}
                          onPointerMove={(e) => {
                            const drag = draggingStickyRef.current;
                            if (!drag || drag.id !== note.id) return;
                            e.stopPropagation();
                            const { dx, dy } = screenDeltaToPage(
                              e.clientX - drag.startClientX,
                              e.clientY - drag.startClientY,
                            );
                            const rawX = Math.max(8, Math.min(page.width - note.width - 8, Math.round(drag.origX + dx)));
                            const rawY = Math.max(8, Math.min(page.height - note.height - 8, Math.round(drag.origY + dy)));
                            const snapped = snapBoxPosition(note.id, rawX, rawY, note.width, note.height);
                            setSnapGuides({ x: snapped.guideX, y: snapped.guideY });
                            updateStickyNote(note.id, { x: snapped.x, y: snapped.y });
                          }}
                          onPointerUp={() => {
                            draggingStickyRef.current = null;
                            setSnapGuides({ x: null, y: null });
                          }}
                          className="h-6 px-2 bg-black/[0.06] flex items-center justify-between gap-1 cursor-grab active:cursor-grabbing shrink-0"
                        >
                          <GripHorizontal className="w-3.5 h-3.5 text-black/40" />
                          {isActive && (
                            <div className="flex items-center gap-1">
                              {STICKY_NOTE_COLORS.map((c) => (
                                <button
                                  key={c}
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    updateStickyNote(note.id, { color: c });
                                  }}
                                  className={`w-3.5 h-3.5 rounded-full border border-black/20 ${
                                    note.color === c ? 'scale-115 ring-1 ring-black/50' : ''
                                  }`}
                                  style={{ backgroundColor: c }}
                                  aria-label={c}
                                />
                              ))}
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  deleteStickyNote(note.id);
                                }}
                                className="ml-0.5 p-0.5 rounded text-red-800/80 hover:bg-black/10"
                                aria-label={t.delete}
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          )}
                        </div>

                        <textarea
                          value={note.text}
                          readOnly={readOnly}
                          onChange={(e) => updateStickyNote(note.id, { text: e.target.value })}
                          onFocus={() => {
                            if (readOnly) return;
                            onActivatePage(page.id);
                            setActiveStickyId(note.id);
                          }}
                          placeholder={readOnly ? '' : t.stickyPlaceholder}
                          className="flex-1 w-full resize-none bg-transparent px-2.5 py-2 text-[13px] font-medium leading-snug text-[#24221E] placeholder:text-black/35 focus:outline-none"
                        />
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Floating Lasso Selection Action Bar */}
              {!readOnly && selectionBounds && (
                <div
                  style={{
                    left: `${Math.max(12, Math.min(page.width - 310, selectionBounds.minX + lassoDragVisual.dx))}px`,
                    top: `${Math.max(12, selectionBounds.minY + lassoDragVisual.dy - 50)}px`,
                  }}
                  className="absolute z-30 flex items-center gap-1.5 rounded-xl border border-[#E4E0D6] dark:border-[#2E2C28] bg-[#FDFCF9] dark:bg-[#1E1D1B] px-2.5 py-1.5 shadow-lg"
                >
                  {(selectedStrokeIds.size > 0 || selectedShapeIds.size > 0) && (
                    <div className="flex items-center gap-1 pr-1.5 border-r border-[#EAE6DC] dark:border-[#2E2C28]">
                      {LASSO_RECOLOR_SWATCHES.map((sw) => (
                        <button
                          key={sw}
                          type="button"
                          onClick={() => handleLassoRecolor(sw)}
                          className="w-5 h-5 rounded-full border border-black/15 hover:scale-110 transition-transform"
                          style={{ backgroundColor: sw }}
                          aria-label={t.lassoRecolor}
                        />
                      ))}
                    </div>
                  )}
                  {selectedStrokeIds.size > 0 && (
                    <button
                      type="button"
                      onClick={handleLassoOcr}
                      className="px-2.5 py-1 rounded-lg bg-[#1F4E46] dark:bg-[#52A696] text-[#F6F4EF] dark:text-[#121917] text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{t.lassoToText}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleLassoDelete}
                    className="p-1.5 rounded-lg text-red-700 dark:text-red-400 hover:bg-red-500/10"
                    aria-label={t.lassoDelete}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Quiet page number & optional outline caption below each sheet */}
        <span className="mt-2 font-mono-num text-[11px] font-medium text-[#7A756A] dark:text-[#7D7970] select-none flex items-center gap-1.5">
          <span>{page.pageNumber}</span>
          {page.outlineTitle ? (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-sans max-w-[220px] truncate">{page.outlineTitle}</span>
            </>
          ) : null}
        </span>
      </div>
    );
  },
);
