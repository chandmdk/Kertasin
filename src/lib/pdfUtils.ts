import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import pdfWorkerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import { jsPDF } from 'jspdf';
import { getPdfPageAsset } from './pdfCache';
import { renderPageToDataUrl } from './paperTemplates';
import type { ImportedPdfPagePayload } from './notebookService';
import { BLUEPRINT_LIMITS, type NotebookPage } from '../types/notebook';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export const MAX_IMPORT_PAGES = 40;
export const MAX_PDF_FILE_SIZE_MB = 60;
const MAX_PDF_FILE_SIZE_BYTES = MAX_PDF_FILE_SIZE_MB * 1024 * 1024;
const PDF_LOAD_TIMEOUT_MS = 25_000;
const MAX_HD_CANVAS_PIXELS = 2_800_000;

export type PdfImportErrorCode =
  | 'EMPTY_FILE'
  | 'TOO_LARGE'
  | 'NOT_PDF'
  | 'PASSWORD_REQUIRED'
  | 'INVALID_PASSWORD'
  | 'CORRUPT_PDF'
  | 'NO_PAGES'
  | 'TIMEOUT'
  | 'RENDER_FAILED';

export class PdfImportError extends Error {
  code: PdfImportErrorCode;

  constructor(code: PdfImportErrorCode, message: string) {
    super(message);
    this.name = 'PdfImportError';
    this.code = code;
  }
}

export interface ExtractPdfResult {
  pages: ImportedPdfPagePayload[];
  totalDocumentPages: number;
  truncated: boolean;
}

/** Validate the binary %PDF- header within the first 1024 bytes (works even if OS omits MIME type) */
function hasPdfMagicHeader(bytes: Uint8Array): boolean {
  const limit = Math.min(bytes.length, 1024);
  for (let i = 0; i <= limit - 5; i++) {
    if (
      bytes[i] === 0x25 && // %
      bytes[i + 1] === 0x50 && // P
      bytes[i + 2] === 0x44 && // D
      bytes[i + 3] === 0x46 && // F
      bytes[i + 4] === 0x2d // -
    ) {
      return true;
    }
  }
  return false;
}

function withTimeout<T>(promise: Promise<T>, ms: number, onTimeout: () => void): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      onTimeout();
      reject(new PdfImportError('TIMEOUT', 'Timed out while loading PDF document.'));
    }, ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}

function releaseCanvas(canvas: HTMLCanvasElement): void {
  canvas.width = 0;
  canvas.height = 0;
}

/** Read a user-selected PDF file and render pages into vector-ready canvas backgrounds */
export async function extractPdfPages(
  file: File,
  options?: {
    password?: string;
    onProgress?: (current: number, total: number) => void;
  },
): Promise<ExtractPdfResult> {
  if (!file || file.size === 0) {
    throw new PdfImportError('EMPTY_FILE', 'Selected file is empty.');
  }
  if (file.size > MAX_PDF_FILE_SIZE_BYTES) {
    throw new PdfImportError('TOO_LARGE', `PDF exceeds ${MAX_PDF_FILE_SIZE_MB} MB limit.`);
  }

  let arrayBuffer: ArrayBuffer;
  try {
    arrayBuffer = await file.arrayBuffer();
  } catch {
    throw new PdfImportError('CORRUPT_PDF', 'Could not read the selected file from device storage.');
  }

  const rawBytes = new Uint8Array(arrayBuffer);
  if (!hasPdfMagicHeader(rawBytes)) {
    throw new PdfImportError('NOT_PDF', 'Selected file is not a valid PDF document.');
  }

  const loadingTask = pdfjsLib.getDocument({
    data: rawBytes,
    password: options?.password || undefined,
    useWorkerFetch: false,
  });

  let pdf: pdfjsLib.PDFDocumentProxy | null = null;
  const hdCanvas = document.createElement('canvas');
  const cloudCanvas = document.createElement('canvas');

  try {
    pdf = await withTimeout(loadingTask.promise, PDF_LOAD_TIMEOUT_MS, () => {
      void loadingTask.destroy().catch(() => {});
    });

    if (!pdf.numPages || pdf.numPages < 1) {
      throw new PdfImportError('NO_PAGES', 'PDF contains no readable pages.');
    }

    const totalDocumentPages = pdf.numPages;
    const totalPages = Math.min(totalDocumentPages, MAX_IMPORT_PAGES);
    const results: ImportedPdfPagePayload[] = [];

    for (let i = 1; i <= totalPages; i++) {
      options?.onProgress?.(i, totalPages);

      const page = await pdf.getPage(i);
      try {
        const baseViewport = page.getViewport({ scale: 1 });
        const safeBaseWidth = Math.max(1, baseViewport.width);
        const safeBaseHeight = Math.max(1, baseViewport.height);

        // Normalize logical canvas width around 794px (A4 logical resolution) preserving aspect ratio
        const logicalWidth = BLUEPRINT_LIMITS.DEFAULT_PAGE_WIDTH;
        const scaleToLogical = logicalWidth / safeBaseWidth;
        const logicalHeight = Math.max(300, Math.min(3500, Math.round(safeBaseHeight * scaleToLogical)));

        // Cap HD render pixels to prevent mobile/iPad canvas out-of-memory crashes
        const maxPixelMultiplier = Math.sqrt(MAX_HD_CANVAS_PIXELS / Math.max(1, logicalWidth * logicalHeight));
        const hdMultiplier = Math.max(1.0, Math.min(1.75, maxPixelMultiplier));
        const hdScale = scaleToLogical * hdMultiplier;
        const hdViewport = page.getViewport({ scale: hdScale });

        hdCanvas.width = Math.max(1, Math.round(hdViewport.width));
        hdCanvas.height = Math.max(1, Math.round(hdViewport.height));
        const hdCtx = hdCanvas.getContext('2d');
        if (hdCtx) {
          hdCtx.fillStyle = '#FFFFFF';
          hdCtx.fillRect(0, 0, hdCanvas.width, hdCanvas.height);
          await page.render({ canvasContext: hdCtx, viewport: hdViewport, canvas: hdCanvas }).promise;
        }
        const hdDataUrl = hdCanvas.toDataURL('image/jpeg', 0.85);

        // Build compact cloud sync preview sized safely below Firestore's 350KB per-page budget
        let cloudDataUrl = '';
        const cloudScales = [1.0, 0.72, 0.52];
        const cloudQualities = [0.72, 0.5, 0.34];

        for (const scaleFactor of cloudScales) {
          const targetW = Math.max(1, Math.round(logicalWidth * scaleFactor));
          const targetH = Math.max(1, Math.round(logicalHeight * scaleFactor));
          cloudCanvas.width = targetW;
          cloudCanvas.height = targetH;
          const cloudCtx = cloudCanvas.getContext('2d');
          if (cloudCtx) {
            cloudCtx.fillStyle = '#FFFFFF';
            cloudCtx.fillRect(0, 0, targetW, targetH);
            cloudCtx.drawImage(hdCanvas, 0, 0, targetW, targetH);
          }

          for (const q of cloudQualities) {
            const candidate = cloudCanvas.toDataURL('image/jpeg', q);
            if (candidate.length <= BLUEPRINT_LIMITS.MAX_PDF_BG_LENGTH) {
              cloudDataUrl = candidate;
              break;
            }
          }
          if (cloudDataUrl) break;
        }

        results.push({
          width: logicalWidth,
          height: logicalHeight,
          cloudDataUrl,
          hdDataUrl,
          pageIndex: i - 1,
        });
      } finally {
        page.cleanup();
      }

      // Yield briefly to keep UI progress bar responsive on mobile devices
      await new Promise((resolve) => setTimeout(resolve, 0));
    }

    return {
      pages: results,
      totalDocumentPages,
      truncated: totalDocumentPages > MAX_IMPORT_PAGES,
    };
  } catch (err: unknown) {
    if (err instanceof PdfImportError) {
      throw err;
    }
    const errObj = err as { name?: string; code?: number; message?: string } | null;
    if (errObj?.name === 'PasswordException') {
      if (errObj.code === 2) {
        throw new PdfImportError('INVALID_PASSWORD', 'Incorrect PDF password.');
      }
      throw new PdfImportError('PASSWORD_REQUIRED', 'This PDF is password-protected.');
    }
    if (errObj?.name === 'InvalidPDFException' || errObj?.name === 'MissingPDFException') {
      throw new PdfImportError('CORRUPT_PDF', 'The PDF file appears to be corrupted or unsupported.');
    }
    throw new PdfImportError(
      'RENDER_FAILED',
      errObj?.message || 'Failed to read PDF pages.',
    );
  } finally {
    releaseCanvas(hdCanvas);
    releaseCanvas(cloudCanvas);
    try {
      if (pdf) await pdf.cleanup();
    } catch {
      // ignore cleanup error
    }
    try {
      await loadingTask.destroy();
    } catch {
      // ignore cleanup error
    }
  }
}

/** Export a single notebook page as a high-resolution PNG file */
export async function exportPageAsPng(
  notebookTitle: string,
  notebookId: string,
  page: NotebookPage,
): Promise<void> {
  const hdAsset = await getPdfPageAsset(`${notebookId}_${page.id}`);
  const dataUrl = await renderPageToDataUrl(page, hdAsset, 2);
  const link = document.createElement('a');
  const safeName = (notebookTitle || 'kertas').replace(/[^a-zA-Z0-9_\-\s]/g, '').trim() || 'kertas';
  link.download = `${safeName}-page-${page.pageNumber}.png`;
  link.href = dataUrl;
  link.click();
}

/** Export all pages of a notebook (templates/PDF + ink + highlights + shapes + text + tapes + stickies + images) into a single PDF */
export async function exportNotebookAsPdf(
  notebookTitle: string,
  notebookId: string,
  pages: NotebookPage[],
): Promise<void> {
  if (pages.length === 0) return;

  const getEffSize = (p: NotebookPage) => {
    const swapped = p.rotation === 90 || p.rotation === 270;
    return { w: swapped ? p.height : p.width, h: swapped ? p.width : p.height };
  };

  const firstSize = getEffSize(pages[0]);
  const doc = new jsPDF({
    orientation: firstSize.w > firstSize.h ? 'landscape' : 'portrait',
    unit: 'px',
    format: [firstSize.w, firstSize.h],
    hotfixes: ['px_scaling'],
  });

  for (let i = 0; i < pages.length; i++) {
    const page = pages[i];
    const sz = getEffSize(page);
    if (i > 0) {
      doc.addPage([sz.w, sz.h], sz.w > sz.h ? 'landscape' : 'portrait');
    }
    const hdAsset = await getPdfPageAsset(`${notebookId}_${page.id}`);
    const dataUrl = await renderPageToDataUrl(page, hdAsset, 1.75);
    doc.addImage(dataUrl, 'PNG', 0, 0, sz.w, sz.h, undefined, 'FAST');
  }

  const safeName = (notebookTitle || 'kertas').replace(/[^a-zA-Z0-9_\-\s]/g, '').trim() || 'kertas';
  doc.save(`${safeName}.pdf`);
}
