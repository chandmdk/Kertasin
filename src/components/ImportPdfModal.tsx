import React, { useEffect, useId, useRef, useState } from 'react';
import { AlertCircle, FileText, FileUp, Loader2, Lock, X } from 'lucide-react';
import { extractPdfPages, PdfImportError } from '../lib/pdfUtils';
import { createPdfNotebook } from '../lib/notebookService';
import type { Translations } from '../i18n/translations';
import type { NotebookItem } from '../types/notebook';

interface Props {
  open: boolean;
  uid: string;
  defaultFolderId: string;
  t: Translations;
  onClose: () => void;
  onImported: (notebook: NotebookItem) => void;
}

type ImportPhase = 'idle' | 'reading' | 'saving' | 'password' | 'error';

function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function mapPdfError(err: unknown, t: Translations): string {
  if (err instanceof PdfImportError) {
    switch (err.code) {
      case 'NOT_PDF':
        return t.importPdfErrNotPdf;
      case 'EMPTY_FILE':
      case 'NO_PAGES':
        return t.importPdfErrEmpty;
      case 'TOO_LARGE':
        return t.importPdfErrTooLarge;
      case 'INVALID_PASSWORD':
        return t.importPdfErrInvalidPassword;
      case 'CORRUPT_PDF':
        return t.importPdfErrCorrupt;
      case 'TIMEOUT':
        return t.importPdfErrTimeout;
      default:
        return err.message || t.importPdfErrGeneric;
    }
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return t.importPdfErrGeneric;
}

export const ImportPdfModal: React.FC<Props> = ({
  open,
  uid,
  defaultFolderId,
  t,
  onClose,
  onImported,
}) => {
  const fileInputId = useId();
  const inputRef = useRef<HTMLInputElement | null>(null);

  const [phase, setPhase] = useState<ImportPhase>('idle');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [progress, setProgress] = useState<{ current: number; total: number }>({
    current: 0,
    total: 1,
  });
  const [errorMessage, setErrorMessage] = useState('');
  const [password, setPassword] = useState('');
  const [isDragging, setIsDragging] = useState(false);

  const isBusy = phase === 'reading' || phase === 'saving';

  useEffect(() => {
    if (!open) {
      setPhase('idle');
      setSelectedFile(null);
      setProgress({ current: 0, total: 1 });
      setErrorMessage('');
      setPassword('');
      setIsDragging(false);
      if (inputRef.current) {
        inputRef.current.value = '';
      }
    }
  }, [open]);

  if (!open) return null;

  const processFile = async (file: File, pdfPassword?: string) => {
    setSelectedFile(file);
    setErrorMessage('');
    setPhase('reading');
    setProgress({ current: 1, total: 1 });

    try {
      const extracted = await extractPdfPages(file, {
        password: pdfPassword,
        onProgress: (current, total) => {
          setProgress({ current, total });
        },
      });

      setPhase('saving');
      setProgress({ current: 0, total: extracted.pages.length });

      const cleanName = file.name.replace(/\.pdf$/i, '').trim() || 'PDF Document';
      const created = await createPdfNotebook(
        uid,
        {
          title: cleanName,
          folderId: defaultFolderId,
          coverStyle: 'ink-slate',
          coverColor: '#2B313B',
          coverPattern: 'photo',
          pages: extracted.pages,
        },
        (saved, total) => {
          setProgress({ current: saved, total });
        },
      );

      onImported(created);
      onClose();
    } catch (err: unknown) {
      if (
        err instanceof PdfImportError &&
        (err.code === 'PASSWORD_REQUIRED' || err.code === 'INVALID_PASSWORD')
      ) {
        setPhase('password');
        setErrorMessage(
          err.code === 'INVALID_PASSWORD' ? t.importPdfErrInvalidPassword : '',
        );
      } else {
        setPhase('error');
        setErrorMessage(mapPdfError(err, t));
      }
    } finally {
      // Clear file input only after reading completes (prevents WebKit/iOS file handle invalidation)
      if (inputRef.current) {
        inputRef.current.value = '';
      }
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    void processFile(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (isBusy) return;
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void processFile(file);
    }
  };

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile || !password.trim()) return;
    void processFile(selectedFile, password);
  };

  const progressPercent =
    phase === 'reading'
      ? Math.round((progress.current / Math.max(1, progress.total)) * 65)
      : phase === 'saving'
        ? 65 + Math.round((progress.current / Math.max(1, progress.total)) * 35)
        : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-[2px]"
      onClick={() => {
        if (!isBusy) onClose();
      }}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-[#DDD8CC] dark:border-[#2E2C28] bg-[#FDFCF9] dark:bg-[#1E1D1B] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#EAE6DC] dark:border-[#2A2925] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#1F4E46]/10 dark:bg-[#52A696]/15 flex items-center justify-center shrink-0">
              <FileUp className="w-4 h-4 text-[#1F4E46] dark:text-[#52A696]" />
            </div>
            <h2 className="font-display text-lg font-semibold text-[#1E1D1A] dark:text-[#F2EFE9] truncate">
              {t.importPdfTitle}
            </h2>
          </div>
          <button
            type="button"
            disabled={isBusy}
            onClick={onClose}
            aria-label={t.close}
            className="min-h-[38px] min-w-[38px] rounded-lg flex items-center justify-center text-[#6D695F] dark:text-[#A09B90] hover:bg-[#EFEBE2] dark:hover:bg-[#2A2825] disabled:opacity-40 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Accessible native file input (sr-only avoids display:none blocks on Safari/Android) */}
        <input
          id={fileInputId}
          ref={inputRef}
          type="file"
          accept=".pdf,application/pdf"
          onChange={handleInputChange}
          disabled={isBusy}
          className="sr-only"
        />

        {/* Body */}
        <div className="p-5 space-y-4">
          {/* Idle or Error Dropzone */}
          {(phase === 'idle' || phase === 'error') && (
            <>
              <p className="text-sm text-[#666258] dark:text-[#A8A397] leading-relaxed">
                {t.importPdfSubtitle}
              </p>

              {phase === 'error' && errorMessage && (
                <div className="rounded-xl border border-red-300 dark:border-red-900/70 bg-red-50 dark:bg-red-950/40 px-4 py-3 flex items-start gap-2.5 text-sm text-red-800 dark:text-red-300">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span className="leading-snug">{errorMessage}</span>
                </div>
              )}

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                className={`rounded-2xl border-2 border-dashed p-6 text-center transition-colors ${
                  isDragging
                    ? 'border-[#1F4E46] dark:border-[#52A696] bg-[#1F4E46]/8 dark:bg-[#52A696]/10'
                    : 'border-[#D8D2C5] dark:border-[#34322E] bg-[#F6F4EF]/70 dark:bg-[#171614]'
                }`}
              >
                <div className="w-12 h-12 rounded-2xl bg-[#1F4E46]/10 dark:bg-[#52A696]/15 flex items-center justify-center mx-auto mb-3">
                  <FileText className="w-6 h-6 text-[#1F4E46] dark:text-[#52A696]" />
                </div>

                <label
                  htmlFor={fileInputId}
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl bg-[#1F4E46] dark:bg-[#52A696] text-[#F6F4EF] dark:text-[#121917] text-sm font-semibold cursor-pointer hover:opacity-92 active:scale-[0.99] transition-all select-none"
                >
                  <FileUp className="w-4 h-4" />
                  <span>{phase === 'error' ? t.importPdfTryAnother : t.importPdfChooseBtn}</span>
                </label>

                <p className="mt-3 text-xs text-[#7D786D] dark:text-[#969186] hidden sm:block">
                  {t.importPdfDropHint}
                </p>
                <p className="mt-2 text-[11px] text-[#8A857A] dark:text-[#868176]">
                  {t.importPdfLimitNote}
                </p>
              </div>
            </>
          )}

          {/* Reading / Saving Progress */}
          {isBusy && (
            <div className="py-3 space-y-4">
              {selectedFile && (
                <div className="rounded-xl border border-[#E4E0D6] dark:border-[#2E2C28] bg-[#F6F4EF] dark:bg-[#171614] px-3.5 py-2.5 flex items-center gap-3">
                  <FileText className="w-5 h-5 text-[#1F4E46] dark:text-[#52A696] shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-[#1E1D1A] dark:text-[#F2EFE9] truncate">
                      {selectedFile.name}
                    </p>
                    <p className="text-xs text-[#7D786D] dark:text-[#969186] font-mono-num">
                      {formatFileSize(selectedFile.size)}
                    </p>
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-sm">
                  <div className="flex items-center gap-2 text-[#1E1D1A] dark:text-[#F2EFE9] font-medium">
                    <Loader2 className="w-4 h-4 animate-spin text-[#1F4E46] dark:text-[#52A696] shrink-0" />
                    <span>
                      {phase === 'reading' ? t.importingPdf : t.importPdfSavingCloud}
                    </span>
                  </div>
                  <span className="text-xs font-mono-num text-[#666258] dark:text-[#A09B90]">
                    {progress.current} / {progress.total}
                  </span>
                </div>

                <div className="h-2 w-full rounded-full bg-[#EAE6DC] dark:bg-[#2A2925] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#1F4E46] dark:bg-[#52A696] transition-all duration-200"
                    style={{ width: `${Math.max(8, Math.min(100, progressPercent))}%` }}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Password-Protected PDF Prompt */}
          {phase === 'password' && (
            <form onSubmit={handlePasswordSubmit} className="space-y-4">
              <div className="flex items-center gap-2.5 text-sm font-medium text-[#1E1D1A] dark:text-[#F2EFE9]">
                <Lock className="w-4 h-4 text-[#1F4E46] dark:text-[#52A696] shrink-0" />
                <span>{t.importPdfPasswordTitle}</span>
              </div>

              {errorMessage && (
                <div className="rounded-xl border border-red-300 dark:border-red-900/70 bg-red-50 dark:bg-red-950/40 px-3.5 py-2.5 text-xs text-red-800 dark:text-red-300">
                  {errorMessage}
                </div>
              )}

              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t.importPdfPasswordPlaceholder}
                autoFocus
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DDD8CC] dark:border-[#34322E] bg-[#F6F4EF] dark:bg-[#171614] text-sm text-[#1E1D1A] dark:text-[#F2EFE9] focus:outline-none focus:border-[#1F4E46] dark:focus:border-[#52A696]"
              />

              <div className="flex items-center justify-end gap-2">
                <label
                  htmlFor={fileInputId}
                  className="min-h-[42px] px-4 rounded-xl border border-[#D8D2C5] dark:border-[#34322E] text-xs font-semibold inline-flex items-center cursor-pointer hover:bg-[#EFEBE2] dark:hover:bg-[#2A2825]"
                >
                  {t.importPdfTryAnother}
                </label>
                <button
                  type="submit"
                  disabled={!password.trim()}
                  className="min-h-[42px] px-4 rounded-xl bg-[#1F4E46] dark:bg-[#52A696] text-[#F6F4EF] dark:text-[#121917] text-xs font-semibold disabled:opacity-45"
                >
                  {t.importPdfUnlockBtn}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
