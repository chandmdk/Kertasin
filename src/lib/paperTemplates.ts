import type {
  PageImageData,
  PageRotation,
  PaperColor,
  PaperTemplate,
  ShapeData,
  StickyNoteData,
  StrokeData,
  StudyTapeData,
  TextBoxData,
} from '../types/notebook';

export interface PaperPalette {
  bg: string;
  line: string;
  margin: string;
  accent: string;
  dot: string;
  inkDefault: string;
}

export function getPaperPalette(paperColor: PaperColor): PaperPalette {
  if (paperColor === 'dark') {
    return {
      bg: '#1C1B19',
      line: 'rgba(242, 239, 233, 0.11)',
      margin: 'rgba(218, 122, 114, 0.32)',
      accent: 'rgba(242, 239, 233, 0.30)',
      dot: 'rgba(242, 239, 233, 0.22)',
      inkDefault: '#F2EFE9',
    };
  }
  if (paperColor === 'warm') {
    return {
      bg: '#FBF8F1',
      line: 'rgba(122, 112, 96, 0.22)',
      margin: 'rgba(196, 102, 92, 0.34)',
      accent: 'rgba(90, 82, 70, 0.42)',
      dot: 'rgba(110, 101, 88, 0.34)',
      inkDefault: '#1E1D1A',
    };
  }
  return {
    bg: '#FFFFFF',
    line: 'rgba(130, 140, 154, 0.22)',
    margin: 'rgba(208, 106, 106, 0.35)',
    accent: 'rgba(92, 100, 112, 0.40)',
    dot: 'rgba(120, 130, 144, 0.36)',
    inkDefault: '#1E1D1A',
  };
}

/** Render crisp procedural vector paper template on a 2D canvas */
export function drawPaperTemplate(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  template: PaperTemplate,
  paperColor: PaperColor,
) {
  const p = getPaperPalette(paperColor);
  ctx.save();
  ctx.fillStyle = p.bg;
  ctx.fillRect(0, 0, width, height);

  if (template === 'blank') {
    ctx.restore();
    return;
  }

  ctx.strokeStyle = p.line;
  ctx.lineWidth = 1;

  if (template === 'ruled-wide' || template === 'ruled-narrow') {
    const step = template === 'ruled-wide' ? 36 : 26;
    const topMargin = 88;
    const leftMargin = 84;

    ctx.beginPath();
    for (let y = topMargin; y < height - 48; y += step) {
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(width, y + 0.5);
    }
    ctx.stroke();

    // Subtle top header double line
    ctx.strokeStyle = p.accent;
    ctx.beginPath();
    ctx.moveTo(0, topMargin - 8.5);
    ctx.lineTo(width, topMargin - 8.5);
    ctx.stroke();

    // Left vertical margin line
    ctx.strokeStyle = p.margin;
    ctx.beginPath();
    ctx.moveTo(leftMargin + 0.5, 0);
    ctx.lineTo(leftMargin + 0.5, height);
    ctx.stroke();
  } else if (template === 'grid') {
    const step = 28;
    ctx.beginPath();
    for (let x = step; x < width; x += step) {
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, height);
    }
    for (let y = step; y < height; y += step) {
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(width, y + 0.5);
    }
    ctx.stroke();
  } else if (template === 'dotted') {
    const step = 28;
    ctx.fillStyle = p.dot;
    for (let y = step; y < height; y += step) {
      for (let x = step; x < width; x += step) {
        ctx.beginPath();
        ctx.arc(x, y, 1.35, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (template === 'cornell') {
    const headerY = 104;
    const summaryY = height - 180;
    const cueX = Math.round(width * 0.28);
    const step = 32;

    // Horizontal note lines in right column & summary area
    ctx.beginPath();
    for (let y = headerY + step; y < summaryY; y += step) {
      ctx.moveTo(cueX, y + 0.5);
      ctx.lineTo(width - 28, y + 0.5);
    }
    for (let y = summaryY + step; y < height - 28; y += step) {
      ctx.moveTo(28, y + 0.5);
      ctx.lineTo(width - 28, y + 0.5);
    }
    ctx.stroke();

    // Structural Cornell dividers
    ctx.strokeStyle = p.accent;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(28, headerY);
    ctx.lineTo(width - 28, headerY);
    ctx.moveTo(28, summaryY);
    ctx.lineTo(width - 28, summaryY);
    ctx.moveTo(cueX, headerY);
    ctx.lineTo(cueX, summaryY);
    ctx.stroke();

    // Quiet section labels
    ctx.fillStyle = p.accent;
    ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('TOPIC / DATE', 36, 48);
    ctx.fillText('CUES & QUESTIONS', 36, headerY + 22);
    ctx.fillText('NOTES', cueX + 16, headerY + 22);
    ctx.fillText('SUMMARY', 36, summaryY + 22);
  } else if (template === 'planner') {
    const pad = 42;
    const headerY = 112;
    const splitX = Math.round(width * 0.54);

    ctx.strokeStyle = p.accent;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(pad, headerY);
    ctx.lineTo(width - pad, headerY);
    ctx.moveTo(splitX, headerY + 18);
    ctx.lineTo(splitX, height - pad);
    ctx.stroke();

    ctx.fillStyle = p.accent;
    ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('DAILY PLANNER', pad, 56);
    ctx.fillText('DATE', width - pad - 140, 56);
    ctx.fillText('SCHEDULE', pad, headerY + 34);
    ctx.fillText('PRIORITIES & TASKS', splitX + 20, headerY + 34);

    // Hourly schedule rows on left
    ctx.strokeStyle = p.line;
    ctx.lineWidth = 1;
    ctx.font = '500 11px "JetBrains Mono", monospace';
    const startHour = 7;
    const rowH = 54;
    for (let i = 0; i < 15; i++) {
      const y = headerY + 58 + i * rowH;
      if (y > height - pad) break;
      const hr = `${String(startHour + i).padStart(2, '0')}:00`;
      ctx.fillText(hr, pad, y - 6);
      ctx.beginPath();
      ctx.moveTo(pad + 48, y + 0.5);
      ctx.lineTo(splitX - 18, y + 0.5);
      ctx.stroke();
    }

    // Checkboxes & notes on right
    for (let i = 0; i < 10; i++) {
      const y = headerY + 62 + i * 38;
      ctx.strokeStyle = p.accent;
      ctx.strokeRect(splitX + 20, y - 13, 14, 14);
      ctx.strokeStyle = p.line;
      ctx.beginPath();
      ctx.moveTo(splitX + 44, y + 0.5);
      ctx.lineTo(width - pad, y + 0.5);
      ctx.stroke();
    }

    const notesTop = headerY + 62 + 10 * 38 + 26;
    ctx.fillStyle = p.accent;
    ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('NOTES', splitX + 20, notesTop);
    ctx.strokeStyle = p.line;
    ctx.beginPath();
    for (let y = notesTop + 32; y < height - pad; y += 32) {
      ctx.moveTo(splitX + 20, y + 0.5);
      ctx.lineTo(width - pad, y + 0.5);
    }
    ctx.stroke();
  } else if (template === 'music') {
    const padX = 56;
    const lineGap = 11;
    const staffGap = 52;
    const topStart = 96;
    let y = topStart;
    ctx.strokeStyle = p.accent;
    ctx.lineWidth = 1;

    while (y + lineGap * 4 < height - 64) {
      ctx.beginPath();
      for (let l = 0; l < 5; l++) {
        const ly = y + l * lineGap + 0.5;
        ctx.moveTo(padX, ly);
        ctx.lineTo(width - padX, ly);
      }
      ctx.stroke();
      y += lineGap * 4 + staffGap;
    }
  }

  ctx.restore();
}

/** Render a single pressure-sensitive vector stroke */
export function drawStroke(ctx: CanvasRenderingContext2D, stroke: StrokeData, isSelected = false) {
  const pts = stroke.points;
  if (!pts || pts.length < 3) return;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = stroke.color;
  ctx.fillStyle = stroke.color;
  ctx.globalAlpha = stroke.opacity;

  if (stroke.tool === 'highlighter') {
    ctx.globalCompositeOperation = 'multiply';
    ctx.lineCap = 'butt';
  }

  if (pts.length === 3) {
    const x = pts[0];
    const y = pts[1];
    const p = pts[2] || 0.5;
    const r = Math.max(0.8, getEffectiveWidth(stroke, p) / 2);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (stroke.tool === 'highlighter' || stroke.penType === 'ballpoint') {
    // Smooth uniform quadratic curve for highlighter & ballpoint
    ctx.lineWidth = stroke.width;
    ctx.beginPath();
    ctx.moveTo(pts[0], pts[1]);
    for (let i = 3; i < pts.length - 3; i += 3) {
      const xc = (pts[i] + pts[i + 3]) / 2;
      const yc = (pts[i + 1] + pts[i + 4]) / 2;
      ctx.quadraticCurveTo(pts[i], pts[i + 1], xc, yc);
    }
    const lastIdx = pts.length - 3;
    ctx.lineTo(pts[lastIdx], pts[lastIdx + 1]);
    ctx.stroke();
  } else {
    // Pressure-sensitive variable-width segments for fountain & brush pens
    for (let i = 0; i < pts.length - 3; i += 3) {
      const x0 = pts[i];
      const y0 = pts[i + 1];
      const p0 = pts[i + 2] || 0.5;
      const x1 = pts[i + 3];
      const y1 = pts[i + 4];
      const p1 = pts[i + 5] || 0.5;
      const avgP = (p0 + p1) / 2;

      ctx.lineWidth = getEffectiveWidth(stroke, avgP);
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }
  }

  if (isSelected) {
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 0.85;
    ctx.strokeStyle = '#1F4E46';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    const bounds = getStrokeBounds(stroke);
    ctx.strokeRect(bounds.minX - 6, bounds.minY - 6, bounds.maxX - bounds.minX + 12, bounds.maxY - bounds.minY + 12);
  }

  ctx.restore();
}

function getEffectiveWidth(stroke: StrokeData, pressure: number): number {
  const clampedP = Math.max(0.15, Math.min(1, pressure));
  if (stroke.penType === 'brush') {
    return Math.max(1.2, stroke.width * (0.35 + clampedP * 1.45));
  }
  // Fountain pen: subtle expressive taper
  return Math.max(1, stroke.width * (0.55 + clampedP * 0.85));
}

export function getStrokeBounds(stroke: StrokeData) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < stroke.points.length; i += 3) {
    const x = stroke.points[i];
    const y = stroke.points[i + 1];
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  return { minX, minY, maxX, maxY };
}

/** Render geometric smart shapes */
export function drawShape(ctx: CanvasRenderingContext2D, shape: ShapeData, isSelected = false) {
  ctx.save();
  ctx.strokeStyle = shape.color;
  ctx.lineWidth = shape.strokeWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (shape.fill && shape.fill !== 'transparent') {
    ctx.fillStyle = shape.fill;
  }

  const { x1, y1, x2, y2, kind } = shape;
  const minX = Math.min(x1, x2);
  const minY = Math.min(y1, y2);
  const w = Math.abs(x2 - x1);
  const h = Math.abs(y2 - y1);

  ctx.beginPath();
  if (kind === 'line') {
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  } else if (kind === 'arrow') {
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const headLen = Math.max(12, shape.strokeWidth * 4);
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - headLen * Math.cos(angle - Math.PI / 6), y2 - headLen * Math.sin(angle - Math.PI / 6));
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - headLen * Math.cos(angle + Math.PI / 6), y2 - headLen * Math.sin(angle + Math.PI / 6));
    ctx.stroke();
  } else if (kind === 'rectangle') {
    ctx.rect(minX, minY, w, h);
    if (shape.fill && shape.fill !== 'transparent') ctx.fill();
    ctx.stroke();
  } else if (kind === 'ellipse') {
    ctx.ellipse(minX + w / 2, minY + h / 2, Math.max(1, w / 2), Math.max(1, h / 2), 0, 0, Math.PI * 2);
    if (shape.fill && shape.fill !== 'transparent') ctx.fill();
    ctx.stroke();
  } else if (kind === 'triangle') {
    ctx.moveTo(minX + w / 2, minY);
    ctx.lineTo(minX + w, minY + h);
    ctx.lineTo(minX, minY + h);
    ctx.closePath();
    if (shape.fill && shape.fill !== 'transparent') ctx.fill();
    ctx.stroke();
  }

  if (isSelected) {
    ctx.strokeStyle = '#1F4E46';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.strokeRect(minX - 6, minY - 6, w + 12, h + 12);
  }

  ctx.restore();
}

/** Draw wrapped text boxes onto a canvas (used for export & thumbnails) */
export function drawTextBoxOnCanvas(ctx: CanvasRenderingContext2D, box: TextBoxData) {
  if (!box.text.trim()) return;
  ctx.save();
  ctx.fillStyle = box.color;
  ctx.font = `${box.bold ? '600' : '400'} ${box.fontSize}px "Plus Jakarta Sans", sans-serif`;
  ctx.textBaseline = 'top';
  const lineHeight = box.fontSize * 1.42;
  const maxWidth = Math.max(60, box.width);
  const paragraphs = box.text.split('\n');
  let cursorY = box.y + 4;

  for (const para of paragraphs) {
    const words = para.split(' ');
    let line = '';
    for (const word of words) {
      const testLine = line ? `${line} ${word}` : word;
      if (ctx.measureText(testLine).width > maxWidth && line) {
        ctx.fillText(line, box.x + 4, cursorY);
        line = word;
        cursorY += lineHeight;
      } else {
        line = testLine;
      }
    }
    ctx.fillText(line, box.x + 4, cursorY);
    cursorY += lineHeight;
  }
  ctx.restore();
}

/** Draw a Study Tape strip (opaque patterned tape when hidden, subtle dashed frame when revealed) */
export function drawStudyTapeOnCanvas(
  ctx: CanvasRenderingContext2D,
  tape: StudyTapeData,
  isSelected = false,
) {
  const { x, y, width: w, height: h, color, pattern, revealed } = tape;
  if (w <= 2 || h <= 2) return;
  const r = Math.min(5, w / 2, h / 2);

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);

  if (revealed) {
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.14;
    ctx.fill();
    ctx.globalAlpha = 0.65;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.4;
    ctx.setLineDash([4, 3]);
    ctx.stroke();
  } else {
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.96;
    ctx.fill();

    // Subtle texture pattern inside tape strip
    ctx.save();
    ctx.clip();
    if (pattern === 'stripes') {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
      ctx.lineWidth = 3;
      const step = 12;
      for (let dx = -h; dx < w + h; dx += step) {
        ctx.beginPath();
        ctx.moveTo(x + dx, y + h);
        ctx.lineTo(x + dx + h, y);
        ctx.stroke();
      }
    } else if (pattern === 'dots') {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
      const step = 10;
      for (let py = y + 5; py < y + h; py += step) {
        for (let px = x + 5; px < x + w; px += step) {
          ctx.beginPath();
          ctx.arc(px, py, 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.restore();

    ctx.strokeStyle = 'rgba(0, 0, 0, 0.14)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  if (isSelected) {
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = '#1F4E46';
    ctx.lineWidth = 1.6;
    ctx.globalAlpha = 0.9;
    ctx.strokeRect(x - 4, y - 4, w + 8, h + 8);
  }
  ctx.restore();
}

/** Draw a colored sticky note card with folded corner and wrapped text (for export & thumbnails) */
export function drawStickyNoteOnCanvas(ctx: CanvasRenderingContext2D, note: StickyNoteData) {
  const { x, y, width: w, height: h, color, text } = note;
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.14)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 4;

  // Card body with folded bottom-right corner
  const fold = 14;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + h - fold);
  ctx.lineTo(x + w - fold, y + h);
  ctx.lineTo(x, y + h);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();

  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.08)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Top tint bar
  ctx.fillStyle = 'rgba(0, 0, 0, 0.06)';
  ctx.fillRect(x, y, w, 18);

  // Folded corner flap
  ctx.beginPath();
  ctx.moveTo(x + w - fold, y + h);
  ctx.lineTo(x + w - fold, y + h - fold);
  ctx.lineTo(x + w, y + h - fold);
  ctx.closePath();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.1)';
  ctx.fill();

  if (text.trim()) {
    ctx.fillStyle = '#24221E';
    ctx.font = '500 13px "Plus Jakarta Sans", sans-serif';
    ctx.textBaseline = 'top';
    const maxWidth = Math.max(40, w - 20);
    const lineHeight = 18;
    let cursorY = y + 26;
    const paragraphs = text.split('\n');
    for (const para of paragraphs) {
      const words = para.split(' ');
      let line = '';
      for (const word of words) {
        const testLine = line ? `${line} ${word}` : word;
        if (ctx.measureText(testLine).width > maxWidth && line) {
          if (cursorY + lineHeight <= y + h - 8) {
            ctx.fillText(line, x + 10, cursorY);
          }
          line = word;
          cursorY += lineHeight;
        } else {
          line = testLine;
        }
      }
      if (cursorY + lineHeight <= y + h - 8) {
        ctx.fillText(line, x + 10, cursorY);
      }
      cursorY += lineHeight;
    }
  }

  ctx.restore();
}

/** Composite an entire page (template/PDF + images + strokes + shapes + tapes + text boxes + sticky notes) into a PNG data URL */
export async function renderPageToDataUrl(
  page: {
    width: number;
    height: number;
    template: PaperTemplate;
    paperColor: PaperColor;
    rotation?: PageRotation;
    strokes: StrokeData[];
    shapes: ShapeData[];
    textBoxes: TextBoxData[];
    tapes?: StudyTapeData[];
    stickyNotes?: StickyNoteData[];
    images?: PageImageData[];
    pdfBgDataUrl?: string;
  },
  pdfOverrideUrl?: string | null,
  scale = 2,
): Promise<string> {
  const rot = page.rotation ?? 0;
  const swapped = rot === 90 || rot === 270;
  const outW = swapped ? page.height : page.width;
  const outH = swapped ? page.width : page.height;

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(outW * scale);
  canvas.height = Math.round(outH * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.save();
  ctx.scale(scale, scale);
  if (rot === 90) {
    ctx.translate(outW, 0);
    ctx.rotate(Math.PI / 2);
  } else if (rot === 180) {
    ctx.translate(outW, outH);
    ctx.rotate(Math.PI);
  } else if (rot === 270) {
    ctx.translate(0, outH);
    ctx.rotate(-Math.PI / 2);
  }
  drawPaperTemplate(ctx, page.width, page.height, page.template, page.paperColor);

  const bgUrl = pdfOverrideUrl || page.pdfBgDataUrl;
  if (bgUrl) {
    await new Promise<void>((resolve) => {
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, 0, 0, page.width, page.height);
        resolve();
      };
      img.onerror = () => resolve();
      img.src = bgUrl;
    });
  }

  for (const pageImg of page.images ?? []) {
    await new Promise<void>((resolve) => {
      const el = new Image();
      el.onload = () => {
        ctx.save();
        ctx.translate(pageImg.x + pageImg.width / 2, pageImg.y + pageImg.height / 2);
        if (pageImg.rotation) {
          ctx.rotate((pageImg.rotation * Math.PI) / 180);
        }
        if (pageImg.flipX || pageImg.flipY) {
          ctx.scale(pageImg.flipX ? -1 : 1, pageImg.flipY ? -1 : 1);
        }
        ctx.drawImage(el, -pageImg.width / 2, -pageImg.height / 2, pageImg.width, pageImg.height);
        ctx.restore();
        resolve();
      };
      el.onerror = () => resolve();
      el.src = pageImg.dataUrl;
    });
  }

  for (const stroke of page.strokes) {
    drawStroke(ctx, stroke);
  }
  for (const shape of page.shapes) {
    drawShape(ctx, shape);
  }
  for (const tape of page.tapes ?? []) {
    drawStudyTapeOnCanvas(ctx, tape);
  }
  for (const box of page.textBoxes) {
    drawTextBoxOnCanvas(ctx, box);
  }
  for (const note of page.stickyNotes ?? []) {
    drawStickyNoteOnCanvas(ctx, note);
  }

  return canvas.toDataURL('image/png');
}

/** Render high-contrast strokes-only image on crisp white canvas for maximum Gemini OCR accuracy */
export function renderStrokesForOcr(
  strokes: StrokeData[],
  width: number,
  height: number,
): string {
  const penStrokes = strokes.filter((s) => s.tool === 'pen');
  if (penStrokes.length === 0) return '';

  // Compute tight bounding box around selected strokes for high resolution OCR
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const s of penStrokes) {
    const b = getStrokeBounds(s);
    if (b.minX < minX) minX = b.minX;
    if (b.minY < minY) minY = b.minY;
    if (b.maxX > maxX) maxX = b.maxX;
    if (b.maxY > maxY) maxY = b.maxY;
  }

  const pad = 36;
  const cropX = Math.max(0, minX - pad);
  const cropY = Math.max(0, minY - pad);
  const cropW = Math.max(120, Math.min(width - cropX, maxX - cropX + pad));
  const cropH = Math.max(80, Math.min(height - cropY, maxY - cropY + pad));

  const targetMax = 1400;
  const scale = Math.min(2, targetMax / Math.max(cropW, cropH));

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(cropW * scale);
  canvas.height = Math.round(cropH * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.scale(scale, scale);
  ctx.translate(-cropX, -cropY);

  // Convert light ink (used on dark paper) to dark ink on white OCR canvas so contrast is always optimal
  for (const s of penStrokes) {
    const isLightInk = isColorLight(s.color);
    drawStroke(ctx, isLightInk ? { ...s, color: '#111111' } : s);
  }

  return canvas.toDataURL('image/png');
}

function isColorLight(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.72;
}

/** Point-in-polygon helper for Lasso selection */
export function isPointInPolygon(x: number, y: number, polygon: { x: number; y: number }[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x;
    const yi = polygon[i].y;
    const xj = polygon[j].x;
    const yj = polygon[j].y;
    const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 0.00001) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}
