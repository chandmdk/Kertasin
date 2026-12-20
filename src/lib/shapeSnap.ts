import { BLUEPRINT_LIMITS, type ShapeData, type ShapeKind } from '../types/notebook';

interface Point2D {
  x: number;
  y: number;
}

function dist(a: Point2D, b: Point2D): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

function perpDistance(pt: Point2D, a: Point2D, b: Point2D): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) return dist(pt, a);
  const t = Math.max(0, Math.min(1, ((pt.x - a.x) * dx + (pt.y - a.y) * dy) / lenSq));
  return Math.hypot(pt.x - (a.x + t * dx), pt.y - (a.y + t * dy));
}

function rdpSimplify(points: Point2D[], epsilon: number): Point2D[] {
  if (points.length <= 2) return points;
  let maxDist = 0;
  let index = 0;
  const first = points[0];
  const last = points[points.length - 1];

  for (let i = 1; i < points.length - 1; i++) {
    const d = perpDistance(points[i], first, last);
    if (d > maxDist) {
      maxDist = d;
      index = i;
    }
  }

  if (maxDist > epsilon) {
    const left = rdpSimplify(points.slice(0, index + 1), epsilon);
    const right = rdpSimplify(points.slice(index), epsilon);
    return left.slice(0, -1).concat(right);
  }
  return [first, last];
}

function makeShapeId(): string {
  return `sh_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Recognizes a freehand pen stroke held still at the endpoint (GoodNotes Draw & Hold)
 * and snaps it to a crisp Line, Ellipse/Circle, Triangle, or Rectangle/Square.
 */
export function detectSnappedShape(
  flatPoints: number[],
  color: string,
  strokeWidth: number,
  fill: string,
): ShapeData | null {
  if (flatPoints.length < 18) return null; // at least 6 samples

  const pts: Point2D[] = [];
  for (let i = 0; i < flatPoints.length; i += 3) {
    pts.push({ x: flatPoints[i], y: flatPoints[i + 1] });
  }

  let pathLen = 0;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
    if (i > 0) pathLen += dist(pts[i - 1], p);
  }

  const w = maxX - minX;
  const h = maxY - minY;
  const diag = Math.hypot(w, h);
  if (pathLen < 28 || diag < 24) return null;

  const start = pts[0];
  const end = pts[pts.length - 1];
  const endToEnd = dist(start, end);

  // 1. Check Straight Line
  if (endToEnd >= 24 && endToEnd / pathLen > 0.84) {
    let maxPerp = 0;
    for (const p of pts) {
      const d = perpDistance(p, start, end);
      if (d > maxPerp) maxPerp = d;
    }
    if (maxPerp / endToEnd < 0.11) {
      let x2 = end.x;
      let y2 = end.y;
      const angle = Math.atan2(y2 - start.y, x2 - start.x);
      const deg = (Math.abs(angle) * 180) / Math.PI;
      // Gently snap nearly-horizontal or nearly-vertical lines
      if (deg < 5 || Math.abs(deg - 180) < 5) {
        y2 = start.y;
      } else if (Math.abs(deg - 90) < 5) {
        x2 = start.x;
      }
      return {
        id: makeShapeId(),
        kind: 'line',
        color,
        strokeWidth,
        fill: 'transparent',
        x1: Math.round(start.x),
        y1: Math.round(start.y),
        x2: Math.round(x2),
        y2: Math.round(y2),
      };
    }
  }

  // 2. Check Closed Shape (Ellipse, Triangle, Rectangle)
  if (w < 18 || h < 18) return null;

  // Measure minimal gap between initial 15% and trailing 15% of the stroke
  const sliceCount = Math.max(2, Math.floor(pts.length * 0.15));
  let minClosureDist = endToEnd;
  for (let i = 0; i < sliceCount; i++) {
    for (let j = pts.length - sliceCount; j < pts.length; j++) {
      const d = dist(pts[i], pts[j]);
      if (d < minClosureDist) minClosureDist = d;
    }
  }

  if (minClosureDist / diag > 0.42) return null;

  // Evaluate radial ellipse fit
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const rx = Math.max(1, w / 2);
  const ry = Math.max(1, h / 2);
  let radialErrSum = 0;
  let edgeDistSum = 0;

  for (const p of pts) {
    const rn = Math.hypot((p.x - cx) / rx, (p.y - cy) / ry);
    radialErrSum += Math.abs(rn - 1);

    const ed = Math.min(
      Math.abs(p.x - minX) / w,
      Math.abs(maxX - p.x) / w,
      Math.abs(p.y - minY) / h,
      Math.abs(maxY - p.y) / h,
    );
    edgeDistSum += ed;
  }

  const meanRadialErr = radialErrSum / pts.length;
  const meanEdgeDist = edgeDistSum / pts.length;

  // Count prominent polygon vertices
  const simplified = rdpSimplify(pts, diag * 0.085);
  const vertices =
    simplified.length > 2 && dist(simplified[0], simplified[simplified.length - 1]) < diag * 0.22
      ? simplified.slice(0, -1)
      : simplified;

  let kind: ShapeKind = 'rectangle';
  let x1 = minX;
  let y1 = minY;
  let x2 = maxX;
  let y2 = maxY;

  if (vertices.length === 3 && meanRadialErr > 0.12) {
    kind = 'triangle';
  } else if (meanRadialErr < 0.138 && meanRadialErr <= meanEdgeDist * 1.25) {
    kind = 'ellipse';
    // Snap near-circles into perfect circles
    if (Math.abs(w - h) / Math.max(w, h) < 0.14) {
      const side = (w + h) / 2;
      x1 = cx - side / 2;
      y1 = cy - side / 2;
      x2 = cx + side / 2;
      y2 = cy + side / 2;
    }
  } else {
    kind = 'rectangle';
    // Snap near-squares into clean squares
    if (Math.abs(w - h) / Math.max(w, h) < 0.12) {
      const side = (w + h) / 2;
      x1 = cx - side / 2;
      y1 = cy - side / 2;
      x2 = cx + side / 2;
      y2 = cy + side / 2;
    }
  }

  return {
    id: makeShapeId(),
    kind,
    color,
    strokeWidth,
    fill,
    x1: Math.round(x1),
    y1: Math.round(y1),
    x2: Math.round(x2),
    y2: Math.round(y2),
  };
}

/**
 * Resizes and compresses a user-selected image file so it fits comfortably
 * inside Firestore's page document budget (<= 140KB dataUrl) while looking sharp.
 */
export async function compressImageFileForPage(
  file: File,
): Promise<{ dataUrl: string; width: number; height: number }> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to load image'));
      el.src = objectUrl;
    });

    const natW = Math.max(1, img.naturalWidth || img.width);
    const natH = Math.max(1, img.naturalHeight || img.height);
    const aspect = natH / natW;

    const maxDims = [960, 760, 560, 420];
    const qualities = [0.82, 0.68, 0.54, 0.42, 0.32];

    let dataUrl = '';
    for (const maxDim of maxDims) {
      const scale = Math.min(1, maxDim / Math.max(natW, natH));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(natW * scale));
      canvas.height = Math.max(1, Math.round(natH * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) continue;

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      for (const q of qualities) {
        const candidate = canvas.toDataURL('image/jpeg', q);
        dataUrl = candidate;
        if (candidate.length <= BLUEPRINT_LIMITS.MAX_IMAGE_DATA_URL) {
          // Compute initial pleasant page placement size
          const displayW = Math.min(340, Math.max(160, Math.round(natW * 0.5)));
          const displayH = Math.max(80, Math.round(displayW * aspect));
          return { dataUrl: candidate, width: displayW, height: displayH };
        }
      }
    }

    const displayW = Math.min(300, Math.max(150, Math.round(natW * 0.45)));
    const displayH = Math.max(80, Math.round(displayW * aspect));
    return { dataUrl, width: displayW, height: displayH };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
