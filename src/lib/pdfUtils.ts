import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { jsPDF } from 'jspdf';
import { getPdfPageAsset } from './pdfCache';
import { renderPageToDataUrl } from './paperTemplates';
import type { ImportedPdfPagePayload } from './notebookService';
import { BLUEPRINT_LIMITS, type NotebookPage } from '../types/notebook';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const MAX_IMPORT_PAGES = 40;

/** Read a user-selected PDF file and render pages into vector-ready canvas backgrounds */
export async function extractPdfPages(
  file: File,
  onProgress?: (current: number, total: number) => void,
): Promise<ImportedPdfPagePayload[]> {
  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer) });
  const pdf = await loadingTask.promise;
  const totalPages = Math.min(pdf.numPages, MAX_IMPORT_PAGES);

  const results: ImportedPdfPagePayload[] = [];

  for (let i = 1; i <= totalPages; i++) {
    onProgress?.(i, totalPages);
    const page = await pdf.getPage(i);
    const baseViewport = page.getViewport({ scale: 1 });

    // Normalize logical canvas width around 794px (A4 logical resolution) preserving aspect ratio
    const logicalWidth = BLUEPRINT_LIMITS.DEFAULT_PAGE_WIDTH;
    const scaleToLogical = logicalWidth / baseViewport.width;
    const logicalHeight = Math.round(baseViewport.height * scaleToLogical);

    // High-definition local render (1.75x) for crisp on-device tablet/iPad viewing
    const hdScale = scaleToLogical * 1.75;
    const hdViewport = page.getViewport({ scale: hdScale });
    const hdCanvas = document.createElement('canvas');
    hdCanvas.width = Math.round(hdViewport.width);
    hdCanvas.height = Math.round(hdViewport.height);
    const hdCtx = hdCanvas.getContext('2d');
    if (hdCtx) {
      hdCtx.fillStyle = '#FFFFFF';
      hdCtx.fillRect(0, 0, hdCanvas.width, hdCanvas.height);
      await page.render({ canvasContext: hdCtx, viewport: hdViewport, canvas: hdCanvas }).promise;
    }
    const hdDataUrl = hdCanvas.toDataURL('image/jpeg', 0.86);

    // Compact cloud sync render sized safely below Firestore's 350KB per-page budget
    const cloudScale = scaleToLogical * 1.0;
    const cloudViewport = page.getViewport({ scale: cloudScale });
    const cloudCanvas = document.createElement('canvas');
    cloudCanvas.width = Math.round(cloudViewport.width);
    cloudCanvas.height = Math.round(cloudViewport.height);
    const cloudCtx = cloudCanvas.getContext('2d');
    if (cloudCtx) {
      cloudCtx.fillStyle = '#FFFFFF';
      cloudCtx.fillRect(0, 0, cloudCanvas.width, cloudCanvas.height);
      await page.render({ canvasContext: cloudCtx, viewport: cloudViewport, canvas: cloudCanvas }).promise;
    }

    let cloudDataUrl = cloudCanvas.toDataURL('image/jpeg', 0.7);
    if (cloudDataUrl.length > BLUEPRINT_LIMITS.MAX_PDF_BG_LENGTH) {
      cloudDataUrl = cloudCanvas.toDataURL('image/jpeg', 0.48);
    }
    if (cloudDataUrl.length > BLUEPRINT_LIMITS.MAX_PDF_BG_LENGTH) {
      cloudDataUrl = cloudCanvas.toDataURL('image/jpeg', 0.32);
    }

    results.push({
      width: logicalWidth,
      height: Math.max(300, Math.min(3500, logicalHeight)),
      cloudDataUrl: cloudDataUrl.length <= BLUEPRINT_LIMITS.MAX_PDF_BG_LENGTH ? cloudDataUrl : '',
      hdDataUrl,
      pageIndex: i - 1,
    });
  }

  return results;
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

/** Export all pages of a notebook (templates/PDF + ink + highlights + shapes + text) into a single PDF */
export async function exportNotebookAsPdf(
  notebookTitle: string,
  notebookId: string,
  pages: NotebookPage[],
): Promise<void> {
  if (pages.length === 0) return;

  const first = pages[0];
  const doc = new jsPDF({
    orientation: first.width > first.height ? 'landscape' : 'portrait',
    unit: 'px',
    format: [first.width, first.height],
    hotfixes: ['px_scaling'],
  });

  for (let i = 0; i < pages.length; i++) {
    const page = pages[i];
    if (i > 0) {
      doc.addPage([page.width, page.height], page.width > page.height ? 'landscape' : 'portrait');
    }
    const hdAsset = await getPdfPageAsset(`${notebookId}_${page.id}`);
    const dataUrl = await renderPageToDataUrl(page, hdAsset, 1.75);
    doc.addImage(dataUrl, 'PNG', 0, 0, page.width, page.height, undefined, 'FAST');
  }

  const safeName = (notebookTitle || 'kertas').replace(/[^a-zA-Z0-9_\-\s]/g, '').trim() || 'kertas';
  doc.save(`${safeName}.pdf`);
}
