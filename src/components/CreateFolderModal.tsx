import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { BLUEPRINT_LIMITS, FOLDER_COLORS, type FolderItem } from '../types/notebook';
import type { Translations } from '../i18n/translations';

interface Props {
  open: boolean;
  editingFolder: FolderItem | null;
  t: Translations;
  onClose: () => void;
  onSubmit: (data: { name: string; color: string }) => Promise<void>;
}

export const CreateFolderModal: React.FC<Props> = ({
  open,
  editingFolder,
  t,
  onClose,
  onSubmit,
}) => {
  const [name, setName] = useState('');
  const [color, setColor] = useState(FOLDER_COLORS[0]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingFolder) {
      setName(editingFolder.name);
      setColor(editingFolder.color);
    } else {
      setName('');
      setColor(FOLDER_COLORS[0]);
    }
  }, [open, editingFolder]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = name.trim();
    if (!clean) return;
    setSaving(true);
    try {
      await onSubmit({ name: clean.slice(0, BLUEPRINT_LIMITS.MAX_FOLDER_NAME), color });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs sm:p-4"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl border border-[#E4E0D6] dark:border-[#2E2C28] bg-[#FDFCF9] dark:bg-[#1E1D1B] overflow-hidden"
      >
        <div className="sm:hidden w-10 h-1.5 rounded-full bg-[#D7D2C6] dark:bg-[#3A3833] mx-auto mt-3" />
        <div className="px-6 py-4 border-b border-[#EAE6DC] dark:border-[#2C2A26] flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-[#1E1D1A] dark:text-[#F2EFE9]">
            {editingFolder ? t.rename : t.newFolder}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="min-h-[40px] min-w-[40px] -mr-2 flex items-center justify-center rounded-xl text-[#666258] dark:text-[#A09B90] hover:bg-[#EFEBE2] dark:hover:bg-[#2A2825]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div>
            <label className="block text-xs font-medium text-[#5A564D] dark:text-[#ABA59A] mb-1.5">
              {t.folderNameLabel}
            </label>
            <input
              type="text"
              value={name}
              maxLength={BLUEPRINT_LIMITS.MAX_FOLDER_NAME}
              onChange={(e) => setName(e.target.value)}
              placeholder={t.folderNamePlaceholder}
              autoFocus
              required
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DDD8CC] dark:border-[#34322E] bg-[#F6F4EF] dark:bg-[#141413] text-sm text-[#1E1D1A] dark:text-[#F2EFE9] placeholder:text-[#8E897E] focus:outline-none focus:border-[#1F4E46] dark:focus:border-[#52A696]"
            />
          </div>

          <div>
            <div className="flex items-center gap-3">
              {FOLDER_COLORS.map((swatch) => (
                <button
                  key={swatch}
                  type="button"
                  onClick={() => setColor(swatch)}
                  aria-label={swatch}
                  className={`w-9 h-9 rounded-full transition-transform ${
                    color === swatch
                      ? 'ring-2 ring-[#1F4E46] dark:ring-[#52A696] ring-offset-2 ring-offset-[#FDFCF9] dark:ring-offset-[#1E1D1B] scale-105'
                      : 'hover:scale-105'
                  }`}
                  style={{ backgroundColor: swatch }}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="px-6 py-4 pb-safe border-t border-[#EAE6DC] dark:border-[#2C2A26] flex items-center justify-end gap-3 bg-[#F9F7F2] dark:bg-[#191816]">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 rounded-xl text-sm font-medium text-[#5A564D] dark:text-[#ABA59A] hover:bg-[#ECE8DE] dark:hover:bg-[#2A2825]"
          >
            {t.cancel}
          </button>
          <button
            type="submit"
            disabled={saving || !name.trim()}
            className="min-h-[44px] px-5 rounded-xl bg-[#1F4E46] dark:bg-[#52A696] text-[#F6F4EF] dark:text-[#121917] text-sm font-semibold hover:opacity-92 disabled:opacity-50"
          >
            {editingFolder ? t.save : t.create}
          </button>
        </div>
      </form>
    </div>
  );
};
