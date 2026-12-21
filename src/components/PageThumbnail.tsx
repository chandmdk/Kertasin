import React, { useEffect, useRef } from 'react';
import { Bookmark, Trash2 } from 'lucide-react';
import {
  drawPaperTemplate,
  drawShape,
  drawStickyNoteOnCanvas,
  drawStroke,
  drawStudyTapeOnCanvas,
  drawTextBoxOnCanvas,
} from '../lib/paperTemplates';
import { getPdfPageAsset } from '../lib/pdfCache';
import type { NotebookPage } from '../types/notebook';

interface Props {
  notebookId: string;
  page: NotebookPage;
  active: boolean;
  canDelete: boolean;
  onSelect: () => void;
  onDelete: () => void;
}

export const PageThumbnail: React.FC<Props> = ({
  notebookId,
  page,
  active,
  canDelete,
  onSelect,
  onDelete,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    const render = async () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rot = page.rotation ?? 0;
      const swapped = rot === 90 || rot === 270;
      const effW = swapped ? page.height : page.width;
      const effH = swapped ? page.width : page.height;
      const thumbW = 140;
      const aspect = effH / Math.max(1, effW);
      const thumbH = Math.round(thumbW * aspect);
      canvas.width = thumbW * 2;
      canvas.height = thumbH * 2;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const scale = (thumbW * 2) / Math.max(1, effW);
      ctx.save();
      ctx.scale(scale, scale);
      if (rot === 90) {
        ctx.translate(effW, 0);
        ctx.rotate(Math.PI / 2);
      } else if (rot === 180) {
        ctx.translate(effW, effH);
        ctx.rotate(Math.PI);
      } else if (rot === 270) {
        ctx.translate(0, effH);
        ctx.rotate(-Math.PI / 2);
      }
      drawPaperTemplate(ctx, page.width, page.height, page.template, page.paperColor);

      const hdUrl = await getPdfPageAsset(`${notebookId}_${page.id}`);
      const bgUrl = hdUrl || page.pdfBgDataUrl;
      if (bgUrl && !cancelled) {
        await new Promise<void>((resolve) => {
          const img = new Image();
          img.onload = () => {
            if (!cancelled) ctx.drawImage(img, 0, 0, page.width, page.height);
            resolve();
          };
          img.onerror = () => resolve();
          img.src = bgUrl;
        });
      }

      if (cancelled) return;
      for (const pageImg of page.images ?? []) {
        await new Promise<void>((resolve) => {
          const el = new Image();
          el.onload = () => {
            if (!cancelled) {
              ctx.save();
              ctx.translate(pageImg.x + pageImg.width / 2, pageImg.y + pageImg.height / 2);
              if (pageImg.rotation) {
                ctx.rotate((pageImg.rotation * Math.PI) / 180);
              }
              if (pageImg.flipX || pageImg.flipY) {
                ctx.scale(pageImg.flipX ? -1 : 1, pageImg.flipY ? -1 : 1);
              }
              ctx.drawImage(
                el,
                -pageImg.width / 2,
                -pageImg.height / 2,
                pageImg.width,
                pageImg.height,
              );
              ctx.restore();
            }
            resolve();
          };
          el.onerror = () => resolve();
          el.src = pageImg.dataUrl;
        });
      }

      if (cancelled) return;
      for (const s of page.strokes) drawStroke(ctx, s);
      for (const sh of page.shapes) drawShape(ctx, sh);
      for (const tape of page.tapes ?? []) drawStudyTapeOnCanvas(ctx, tape);
      for (const tb of page.textBoxes) drawTextBoxOnCanvas(ctx, tb);
      for (const note of page.stickyNotes ?? []) drawStickyNoteOnCanvas(ctx, note);
      ctx.restore();
    };

    void render();
    return () => {
      cancelled = true;
    };
  }, [notebookId, page]);

  return (
    <div className="group relative flex flex-col items-center">
      <button
        type="button"
        onClick={onSelect}
        className={`relative w-full overflow-hidden rounded-lg border transition-all ${
          active
            ? 'ring-2 ring-[#1F4E46] dark:ring-[#52A696] border-transparent shadow-sm'
            : 'border-[#DDD8CC] dark:border-[#34322E] hover:border-[#A9A294]'
        }`}
      >
        <canvas ref={canvasRef} className="w-full h-auto block" />
        {page.bookmarked && (
          <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-md bg-[#1F4E46] dark:bg-[#52A696] text-white dark:text-[#121917] flex items-center justify-center shadow-xs">
            <Bookmark className="w-3 h-3 fill-current" />
          </span>
        )}
      </button>

      <div className="mt-1.5 w-full flex items-center justify-between px-0.5">
        <span className="font-mono-num text-[11px] font-medium text-[#666258] dark:text-[#A09B90]">
          {page.pageNumber}
        </span>
        {canDelete && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
            className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 p-1 rounded-md text-red-700 dark:text-red-400 hover:bg-red-500/10 transition-opacity"
            aria-label={`Delete page ${page.pageNumber}`}
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
};
