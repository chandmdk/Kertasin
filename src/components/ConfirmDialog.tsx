import React, { useState } from 'react';
import type { Translations } from '../i18n/translations';

interface Props {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  t: Translations;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
}

export const ConfirmDialog: React.FC<Props> = ({
  open,
  title,
  message,
  confirmLabel,
  danger = true,
  t,
  onConfirm,
  onCancel,
}) => {
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const handleConfirm = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await onConfirm();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-4"
      onClick={() => {
        if (!busy) onCancel();
      }}
    >
      <div
        className="w-full max-w-sm rounded-2xl border border-[#E4E0D6] dark:border-[#2E2C28] bg-[#FDFCF9] dark:bg-[#1E1D1B] p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="font-display text-lg font-semibold text-[#1E1D1A] dark:text-[#F2EFE9]">
          {title}
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-[#5C584F] dark:text-[#ACA69B]">
          {message}
        </p>
        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="min-h-[44px] px-4 rounded-xl text-sm font-medium text-[#5A564D] dark:text-[#ABA59A] hover:bg-[#EFEBE2] dark:hover:bg-[#2A2825] disabled:opacity-50"
          >
            {t.cancel}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleConfirm()}
            className={`min-h-[44px] px-5 rounded-xl text-sm font-semibold transition-opacity hover:opacity-92 disabled:opacity-50 ${
              danger
                ? 'bg-red-700 text-white dark:bg-red-600'
                : 'bg-[#1F4E46] text-[#F6F4EF] dark:bg-[#52A696] dark:text-[#121917]'
            }`}
          >
            {confirmLabel || t.confirm}
          </button>
        </div>
      </div>
    </div>
  );
};
