import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bold, GripVertical, Sparkles, Trash2 } from 'lucide-react';
import {
  drawPaperTemplate,
  drawShape,
  drawStroke,
  getStrokeBounds,
  isPointInPolygon,
} from '../lib/paperTemplates';
import { getPdfPageAsset } from '../lib/pdfCache';
import { makeSafeId } from '../lib/notebookService';
import {
  BLUEPRINT_LIMITS,
  type NotebookPage,
  type PenStyle,
  type ShapeData,
  type ShapeKind,
  type StrokeData,
  type TextBoxData,
  type ToolType,
} from '../types/notebook';
import type { Translations } from '../i18n/translations';

interface Props {
  notebookId: string;
  page: NotebookPage;
  tool: ToolType;
  penStyle: PenStyle;
  inkColor: string;
  strokeWidth: number;
  highlighterColor: string;
  highlighterWidth: number;
  eraserMode: 'stroke' | 'precision';
  eraserSize: number;
  shapeKind: ShapeKind;
  palmRejection: boolean;
  zoom: number;
  pan: { x: number; y: number };
  t: Translations;
  onZoomPanChange: (zoom: number, pan: { x: number; y: number }) => void;
  onCommitChange: (next: {
    strokes: StrokeData[];
    shapes: ShapeData[];
    textBoxes: TextBoxData[];
  }) => void;
  onOcrSelectedStrokes: (strokes: StrokeData[]) => void;
}

const LASSO_RECOLOR_SWATCHES = ['#1E1D1A', '#1F4E46', '#1D4ED8', '#B91C1C', '#A9793B', '#F2EFE9'];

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

export const NotebookCanvas: React.FC<Props> = ({
  notebookId,
  page,
  tool,
  penStyle,
  inkColor,
  strokeWidth,
  highlighterColor,
  highlighterWidth,
  eraserMode,
  eraserSize,
  shapeKind,
  palmRejection,
  zoom,
  pan,
  t,
  onZoomPanChange,
  onCommitChange,
  onOcrSelectedStrokes,
}) => {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const bgCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const inkCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [pdfResolvedUrl, setPdfResolvedUrl] = useState<string>('');
  const [selectedStrokeIds, setSelectedStrokeIds] = useState<Set<string>>(new Set());
  const [selectedShapeIds, setSelectedShapeIds] = useState<Set<string>>(new Set());
  const [activeTextId, setActiveTextId] = useState<string | null>(null);

  // Live mutable interaction refs for 60fps responsiveness
  const activeStrokeRef = useRef<StrokeData | null>(null);
  const activeShapeRef = useRef<ShapeData | null>(null);
  const lassoPolygonRef = useRef<{ x: number; y: number }[]>([]);
  const draggingSelectionRef = useRef<{
    startX: number;
    startY: number;
    dx: number;
    dy: number;
  } | null>(null);
  const eraserDirtyRef = useRef(false);
  const workingStrokesRef = useRef<StrokeData[]>(page.strokes);
  const workingShapesRef = useRef<ShapeData[]>(page.shapes);

  // Multi-touch pinch/pan tracking
  const pointersRef = useRef<Map<number, { clientX: number; clientY: number; pointerType: string }>>(
    new Map(),
  );
  const pinchStartRef = useRef<{
    dist: number;
    zoom: number;
    midX: number;
    midY: number;
    panX: number;
    panY: number;
  } | null>(null);
  const panStartRef = useRef<{ clientX: number; clientY: number; panX: number; panY: number } | null>(
    null,
  );
  const drawingPointerIdRef = useRef<number | null>(null);

  // Text box drag tracking
  const draggingTextRef = useRef<{
    id: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
  } | null>(null);

  // Clear selection when switching page or leaving lasso tool
  useEffect(() => {
    setSelectedStrokeIds(new Set());
    setSelectedShapeIds(new Set());
    setActiveTextId(null);
  }, [page.id]);

  useEffect(() => {
    if (tool !== 'lasso') {
      setSelectedStrokeIds(new Set());
      setSelectedShapeIds(new Set());
    }
    if (tool !== 'text') {
      setActiveTextId(null);
    }
  }, [tool]);

  useEffect(() => {
    workingStrokesRef.current = page.strokes;
    workingShapesRef.current = page.shapes;
  }, [page.strokes, page.shapes]);

  // Resolve high-definition local PDF page image from IndexedDB, falling back to Firestore cloud preview
  useEffect(() => {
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
  }, [notebookId, page.id, page.pdfPageIndex, page.pdfBgDataUrl]);

  // Render background canvas (paper template + optional PDF page)
  useEffect(() => {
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
  }, [page.width, page.height, page.template, page.paperColor, pdfResolvedUrl]);

  // Render foreground ink, shapes, and live lasso/preview layer
  const renderInkLayer = useCallback(() => {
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

    if (activeStrokeRef.current) {
      drawStroke(ctx, activeStrokeRef.current);
    }

    if (activeShapeRef.current) {
      drawShape(ctx, activeShapeRef.current);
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

    ctx.restore();
  }, [page.width, page.height, selectedStrokeIds, selectedShapeIds]);

  useEffect(() => {
    renderInkLayer();
  }, [page.strokes, page.shapes, renderInkLayer]);

  const clientToPage = useCallback(
    (clientX: number, clientY: number) => {
      const canvas = inkCanvasRef.current;
      if (!canvas) return { x: 0, y: 0 };
      const rect = canvas.getBoundingClientRect();
      const x = ((clientX - rect.left) / Math.max(1, rect.width)) * page.width;
      const y = ((clientY - rect.top) / Math.max(1, rect.height)) * page.height;
      return {
        x: Math.round(x * 10) / 10,
        y: Math.round(y * 10) / 10,
      };
    },
    [page.width, page.height],
  );

  // Compute selection bounding box for lasso drag & floating toolbar placement
  const selectionBounds = useMemo(() => {
    if (selectedStrokeIds.size === 0 && selectedShapeIds.size === 0) return null;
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

    if (!Number.isFinite(minX)) return null;
    return { minX: minX - 10, minY: minY - 10, maxX: maxX + 10, maxY: maxY + 10 };
  }, [page.strokes, page.shapes, selectedStrokeIds, selectedShapeIds]);

  const eraseAt = (x: number, y: number) => {
    const r = eraserSize;
    if (eraserMode === 'stroke') {
      const prevLen = workingStrokesRef.current.length + workingShapesRef.current.length;
      workingStrokesRef.current = workingStrokesRef.current.filter(
        (s) => !hitTestStroke(s, x, y, r),
      );
      workingShapesRef.current = workingShapesRef.current.filter(
        (sh) => !hitTestShape(sh, x, y, r),
      );
      if (workingStrokesRef.current.length + workingShapesRef.current.length !== prevLen) {
        eraserDirtyRef.current = true;
        renderInkLayer();
      }
      return;
    }

    // Precision point-splitting eraser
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

    if (modified) {
      workingStrokesRef.current = nextStrokes.slice(0, BLUEPRINT_LIMITS.MAX_STROKES);
      workingShapesRef.current = nextShapes;
      eraserDirtyRef.current = true;
      renderInkLayer();
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, {
      clientX: e.clientX,
      clientY: e.clientY,
      pointerType: e.pointerType,
    });

    // Two-finger pinch-to-zoom & pan takes immediate priority over any drawing
    if (pointersRef.current.size === 2) {
      activeStrokeRef.current = null;
      activeShapeRef.current = null;
      lassoPolygonRef.current = [];
      drawingPointerIdRef.current = null;
      panStartRef.current = null;
      renderInkLayer();

      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].clientX - pts[0].clientX, pts[1].clientY - pts[0].clientY);
      const midX = (pts[0].clientX + pts[1].clientX) / 2;
      const midY = (pts[0].clientY + pts[1].clientY) / 2;
      pinchStartRef.current = { dist: Math.max(10, dist), zoom, midX, midY, panX: pan.x, panY: pan.y };
      return;
    }

    // Palm rejection: touch input pans while stylus/pen writes
    const isTouchBlockedByPalmRejection = palmRejection && e.pointerType === 'touch';
    if (tool === 'pan' || isTouchBlockedByPalmRejection || e.button === 1) {
      panStartRef.current = {
        clientX: e.clientX,
        clientY: e.clientY,
        panX: pan.x,
        panY: pan.y,
      };
      return;
    }

    const { x, y } = clientToPage(e.clientX, e.clientY);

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
      const updatedBoxes = [...page.textBoxes, newBox];
      onCommitChange({ strokes: page.strokes, shapes: page.shapes, textBoxes: updatedBoxes });
      setActiveTextId(newBox.id);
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
        fill: 'transparent',
        x1: x,
        y1: y,
        x2: x,
        y2: y,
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
      setSelectedStrokeIds(new Set());
      setSelectedShapeIds(new Set());
      lassoPolygonRef.current = [{ x, y }];
      renderInkLayer();
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (pointersRef.current.has(e.pointerId)) {
      pointersRef.current.set(e.pointerId, {
        clientX: e.clientX,
        clientY: e.clientY,
        pointerType: e.pointerType,
      });
    }

    // Pinch zoom + 2-finger pan
    if (pointersRef.current.size === 2 && pinchStartRef.current) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].clientX - pts[0].clientX, pts[1].clientY - pts[0].clientY);
      const midX = (pts[0].clientX + pts[1].clientX) / 2;
      const midY = (pts[0].clientY + pts[1].clientY) / 2;
      const ratio = dist / pinchStartRef.current.dist;
      const nextZoom = Math.max(0.45, Math.min(3.0, Math.round(pinchStartRef.current.zoom * ratio * 100) / 100));
      const nextPanX = pinchStartRef.current.panX + (midX - pinchStartRef.current.midX);
      const nextPanY = pinchStartRef.current.panY + (midY - pinchStartRef.current.midY);
      onZoomPanChange(nextZoom, { x: nextPanX, y: nextPanY });
      return;
    }

    if (panStartRef.current) {
      const dx = e.clientX - panStartRef.current.clientX;
      const dy = e.clientY - panStartRef.current.clientY;
      onZoomPanChange(zoom, {
        x: panStartRef.current.panX + dx,
        y: panStartRef.current.panY + dy,
      });
      return;
    }

    if (drawingPointerIdRef.current !== e.pointerId) return;
    const { x, y } = clientToPage(e.clientX, e.clientY);

    if (activeStrokeRef.current) {
      const pts = activeStrokeRef.current.points;
      const lastX = pts[pts.length - 3];
      const lastY = pts[pts.length - 2];
      // Decimate sub-pixel noise to keep strokes smooth and compact in Firestore
      if (Math.hypot(x - lastX, y - lastY) < 1.8) return;
      const rawPressure = e.pointerType === 'pen' && e.pressure > 0 ? e.pressure : 0.52;
      const pressure = Math.round(rawPressure * 100) / 100;
      pts.push(x, y, pressure);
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

    if (draggingSelectionRef.current) {
      draggingSelectionRef.current.dx = Math.round((x - draggingSelectionRef.current.startX) * 10) / 10;
      draggingSelectionRef.current.dy = Math.round((y - draggingSelectionRef.current.startY) * 10) / 10;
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
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) {
      pinchStartRef.current = null;
    }
    panStartRef.current = null;

    if (drawingPointerIdRef.current !== e.pointerId) return;
    drawingPointerIdRef.current = null;

    if (activeStrokeRef.current) {
      const finished = activeStrokeRef.current;
      activeStrokeRef.current = null;
      const nextStrokes = [...workingStrokesRef.current, finished].slice(-BLUEPRINT_LIMITS.MAX_STROKES);
      workingStrokesRef.current = nextStrokes;
      onCommitChange({
        strokes: nextStrokes,
        shapes: workingShapesRef.current,
        textBoxes: page.textBoxes,
      });
      renderInkLayer();
      return;
    }

    if (tool === 'eraser' && eraserDirtyRef.current) {
      eraserDirtyRef.current = false;
      onCommitChange({
        strokes: workingStrokesRef.current,
        shapes: workingShapesRef.current,
        textBoxes: page.textBoxes,
      });
      return;
    }

    if (activeShapeRef.current) {
      const finishedShape = activeShapeRef.current;
      activeShapeRef.current = null;
      if (Math.hypot(finishedShape.x2 - finishedShape.x1, finishedShape.y2 - finishedShape.y1) >= 6) {
        const nextShapes = [...workingShapesRef.current, finishedShape].slice(-BLUEPRINT_LIMITS.MAX_SHAPES);
        workingShapesRef.current = nextShapes;
        onCommitChange({
          strokes: workingStrokesRef.current,
          shapes: nextShapes,
          textBoxes: page.textBoxes,
        });
      }
      renderInkLayer();
      return;
    }

    if (draggingSelectionRef.current) {
      const { dx, dy } = draggingSelectionRef.current;
      draggingSelectionRef.current = null;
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
        workingStrokesRef.current = movedStrokes;
        workingShapesRef.current = movedShapes;
        onCommitChange({
          strokes: movedStrokes,
          shapes: movedShapes,
          textBoxes: page.textBoxes,
        });
      }
      renderInkLayer();
      return;
    }

    if (lassoPolygonRef.current.length > 2) {
      const poly = lassoPolygonRef.current;
      lassoPolygonRef.current = [];
      const nextStrokeSel = new Set<string>();
      const nextShapeSel = new Set<string>();

      for (const s of workingStrokesRef.current) {
        for (let i = 0; i < s.points.length; i += 3) {
          if (isPointInPolygon(s.points[i], s.points[i + 1], poly)) {
            nextStrokeSel.add(s.id);
            break;
          }
        }
      }
      for (const sh of workingShapesRef.current) {
        const cx = (sh.x1 + sh.x2) / 2;
        const cy = (sh.y1 + sh.y2) / 2;
        if (isPointInPolygon(cx, cy, poly)) {
          nextShapeSel.add(sh.id);
        }
      }
      setSelectedStrokeIds(nextStrokeSel);
      setSelectedShapeIds(nextShapeSel);
      renderInkLayer();
    } else {
      lassoPolygonRef.current = [];
      renderInkLayer();
    }
  };

  // Wheel zoom with Ctrl/Cmd + smooth scroll pan on desktop/trackpad
  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const delta = e.deltaY > 0 ? -0.1 : 0.1;
      const nextZoom = Math.max(0.45, Math.min(3.0, Math.round((zoom + delta) * 100) / 100));
      onZoomPanChange(nextZoom, pan);
    } else {
      onZoomPanChange(zoom, { x: pan.x - e.deltaX, y: pan.y - e.deltaY });
    }
  };

  // Lasso actions
  const handleLassoRecolor = (color: string) => {
    const updatedStrokes = page.strokes.map((s) =>
      selectedStrokeIds.has(s.id) ? { ...s, color } : s,
    );
    const updatedShapes = page.shapes.map((sh) =>
      selectedShapeIds.has(sh.id) ? { ...sh, color } : sh,
    );
    onCommitChange({ strokes: updatedStrokes, shapes: updatedShapes, textBoxes: page.textBoxes });
  };

  const handleLassoDelete = () => {
    const remainingStrokes = page.strokes.filter((s) => !selectedStrokeIds.has(s.id));
    const remainingShapes = page.shapes.filter((sh) => !selectedShapeIds.has(sh.id));
    setSelectedStrokeIds(new Set());
    setSelectedShapeIds(new Set());
    onCommitChange({ strokes: remainingStrokes, shapes: remainingShapes, textBoxes: page.textBoxes });
  };

  const handleLassoOcr = () => {
    const selected = page.strokes.filter((s) => selectedStrokeIds.has(s.id));
    if (selected.length > 0) {
      onOcrSelectedStrokes(selected);
    }
  };

  // Text Box mutations
  const updateTextBox = (id: string, patch: Partial<TextBoxData>) => {
    const next = page.textBoxes.map((b) => (b.id === id ? { ...b, ...patch } : b));
    onCommitChange({ strokes: page.strokes, shapes: page.shapes, textBoxes: next });
  };

  const deleteTextBox = (id: string) => {
    const next = page.textBoxes.filter((b) => b.id !== id);
    if (activeTextId === id) setActiveTextId(null);
    onCommitChange({ strokes: page.strokes, shapes: page.shapes, textBoxes: next });
  };

  const startDragTextBox = (e: React.PointerEvent, box: TextBoxData) => {
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    draggingTextRef.current = {
      id: box.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: box.x,
      origY: box.y,
    };
  };

  const moveDragTextBox = (e: React.PointerEvent, boxId: string) => {
    const drag = draggingTextRef.current;
    if (!drag || drag.id !== boxId) return;
    e.stopPropagation();
    const dx = (e.clientX - drag.startClientX) / zoom;
    const dy = (e.clientY - drag.startClientY) / zoom;
    const nx = Math.max(8, Math.min(page.width - 120, Math.round(drag.origX + dx)));
    const ny = Math.max(8, Math.min(page.height - 40, Math.round(drag.origY + dy)));
    updateTextBox(boxId, { x: nx, y: ny });
  };

  const endDragTextBox = (e: React.PointerEvent) => {
    if (!draggingTextRef.current) return;
    e.stopPropagation();
    draggingTextRef.current = null;
  };

  const cursorClass =
    tool === 'pan'
      ? 'cursor-grab active:cursor-grabbing'
      : tool === 'text'
        ? 'cursor-text'
        : tool === 'eraser'
          ? 'cursor-cell'
          : 'cursor-crosshair';

  return (
    <div
      ref={viewportRef}
      onWheel={handleWheel}
      className="relative flex-1 overflow-hidden bg-[#E7E3DA] dark:bg-[#0E0E0D] flex items-center justify-center canvas-touch-none"
    >
      {/* Zoomed & Panned Paper Sheet */}
      <div
        className="relative shrink-0 origin-center transition-shadow"
        style={{
          width: `${page.width}px`,
          height: `${page.height}px`,
          transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
        }}
      >
        {/* Paper Elevation Shadow */}
        <div
          className="relative w-full h-full rounded-[3px] shadow-[0_8px_30px_rgba(0,0,0,0.14)] dark:shadow-[0_12px_36px_rgba(0,0,0,0.55)] overflow-hidden border border-black/8 dark:border-white/8"
        >
          {/* Layer 1: Template / PDF Background */}
          <canvas
            ref={bgCanvasRef}
            className="absolute inset-0 w-full h-full block pointer-events-none"
          />

          {/* Layer 2: Interactive Stylus Vector Ink & Shapes */}
          <canvas
            ref={inkCanvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={finishPointer}
            onPointerCancel={finishPointer}
            className={`absolute inset-0 w-full h-full block canvas-touch-none ${cursorClass}`}
          />

          {/* Layer 3: Typed Text Boxes */}
          <div className="absolute inset-0 pointer-events-none">
            {page.textBoxes.map((box) => {
              const isActive = activeTextId === box.id;
              return (
                <div
                  key={box.id}
                  style={{
                    left: `${box.x}px`,
                    top: `${box.y}px`,
                    width: `${box.width}px`,
                  }}
                  className={`absolute pointer-events-auto rounded-lg transition-colors ${
                    isActive || tool === 'text'
                      ? 'border border-dashed border-[#1F4E46]/65 dark:border-[#52A696]/70 bg-black/[0.02] dark:bg-white/[0.04]'
                      : 'border border-transparent hover:border-black/15'
                  }`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveTextId(box.id);
                  }}
                >
                  {isActive && (
                    <div className="absolute -top-9 left-0 flex items-center gap-1 rounded-lg border border-[#E4E0D6] dark:border-[#2E2C28] bg-[#FDFCF9] dark:bg-[#1E1D1B] px-1.5 py-1 shadow-md z-20">
                      <button
                        type="button"
                        onPointerDown={(e) => startDragTextBox(e, box)}
                        onPointerMove={(e) => moveDragTextBox(e, box.id)}
                        onPointerUp={endDragTextBox}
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
                    onChange={(e) => updateTextBox(box.id, { text: e.target.value })}
                    onFocus={() => setActiveTextId(box.id)}
                    placeholder={t.textPlaceholder}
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

          {/* Floating Lasso Selection Menu */}
          {selectionBounds && (
            <div
              style={{
                left: `${Math.max(12, Math.min(page.width - 310, selectionBounds.minX))}px`,
                top: `${Math.max(12, selectionBounds.minY - 52)}px`,
              }}
              className="absolute z-30 flex items-center gap-1.5 rounded-xl border border-[#E4E0D6] dark:border-[#2E2C28] bg-[#FDFCF9] dark:bg-[#1E1D1B] px-2.5 py-1.5 shadow-lg"
            >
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
      </div>

      {/* Subtle contextual tool hint on bottom-left (quiet unboxed text) */}
      {(tool === 'lasso' || tool === 'text' || palmRejection) && (
        <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded-xl bg-[#FDFCF9]/90 dark:bg-[#1E1D1B]/90 border border-[#E4E0D6] dark:border-[#2E2C28] text-[11px] font-medium text-[#5A564D] dark:text-[#B5B0A4] backdrop-blur-sm max-w-[90vw] truncate">
          {tool === 'lasso'
            ? t.lassoHint
            : tool === 'text'
              ? t.textTapHint
              : t.stylusOnlyHint}
        </div>
      )}
    </div>
  );
};
