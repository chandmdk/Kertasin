import React, { useEffect, useState } from 'react';
import { BookOpen, Calendar, Clock, Folder, Link2, Loader2, X } from 'lucide-react';
import type { Translations } from '../i18n/translations';
import { formatLocalDateKey, type TaskFormInput } from '../lib/taskService';
import {
  BLUEPRINT_LIMITS,
  type FolderItem,
  type NotebookItem,
  type TaskItem,
  type TaskLinkedType,
  type TaskPriority,
} from '../types/notebook';

interface Props {
  open: boolean;
  editingTask: TaskItem | null;
  initialDate?: string;
  notebooks: NotebookItem[];
  folders: FolderItem[];
  t: Translations;
  onClose: () => void;
  onSubmit: (data: TaskFormInput) => Promise<void>;
}

export const TaskModal: React.FC<Props> = ({
  open,
  editingTask,
  initialDate,
  notebooks,
  folders,
  t,
  onClose,
  onSubmit,
}) => {
  const [title, setTitle] = useState('');
  const [dueDate, setDueDate] = useState(() => formatLocalDateKey(new Date()));
  const [dueTime, setDueTime] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [notes, setNotes] = useState('');
  const [linkedType, setLinkedType] = useState<TaskLinkedType>('none');
  const [linkedId, setLinkedId] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingTask) {
      setTitle(editingTask.title);
      setDueDate(editingTask.dueDate);
      setDueTime(editingTask.dueTime || '');
      setPriority(editingTask.priority);
      setNotes(editingTask.notes || '');
      setLinkedType(editingTask.linkedType || 'none');
      setLinkedId(editingTask.linkedId || '');
    } else {
      setTitle('');
      setDueDate(initialDate || formatLocalDateKey(new Date()));
      setDueTime('');
      setPriority('medium');
      setNotes('');
      setLinkedType('none');
      setLinkedId('');
    }
    setSaving(false);
  }, [open, editingTask, initialDate]);

  if (!open) return null;

  const handleLinkTypeChange = (nextType: TaskLinkedType) => {
    setLinkedType(nextType);
    if (nextType === 'none') {
      setLinkedId('');
    } else if (nextType === 'notebook') {
      setLinkedId((prev) =>
        notebooks.some((n) => n.id === prev) ? prev : notebooks[0]?.id || '',
      );
    } else if (nextType === 'folder') {
      setLinkedId((prev) =>
        folders.some((f) => f.id === prev) ? prev : folders[0]?.id || '',
      );
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !dueDate.trim() || saving) return;
    setSaving(true);
    try {
      await onSubmit({
        title: title.trim(),
        notes: notes.trim(),
        dueDate: dueDate.trim(),
        dueTime: dueTime.trim(),
        priority,
        linkedType: linkedId ? linkedType : 'none',
        linkedId: linkedType === 'none' ? '' : linkedId,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4">
      <div className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl border border-[#DED9CD] dark:border-[#2E2C28] bg-[#FDFCF9] dark:bg-[#1E1D1B] shadow-2xl">
        {/* Header */}
        <div className="sticky top-0 z-10 px-5 py-4 border-b border-[#EAE6DC] dark:border-[#2C2A26] bg-[#FDFCF9]/95 dark:bg-[#1E1D1B]/95 backdrop-blur-xs flex items-center justify-between gap-3">
          <h2 className="font-display text-lg font-semibold text-[#1E1D1A] dark:text-[#F2EFE9]">
            {editingTask ? t.editTask : t.newTask}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center text-[#666258] dark:text-[#A09B90] hover:bg-[#EFEBE2] dark:hover:bg-[#2A2825]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="p-5 space-y-4">
          {/* Task Title */}
          <div className="space-y-1.5">
            <label
              htmlFor="task-title-input"
              className="block text-xs font-semibold text-[#5A564D] dark:text-[#B5B0A4]"
            >
              {t.taskTitleLabel}
            </label>
            <input
              id="task-title-input"
              type="text"
              required
              autoFocus
              maxLength={BLUEPRINT_LIMITS.MAX_TASK_TITLE}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t.taskTitlePlaceholder}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DDD8CC] dark:border-[#34322E] bg-[#F6F4EF] dark:bg-[#141413] text-sm text-[#1E1D1A] dark:text-[#F2EFE9] focus:outline-none focus:border-[#1F4E46] dark:focus:border-[#52A696]"
            />
          </div>

          {/* Due Date & Time */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label
                htmlFor="task-due-date-input"
                className="flex items-center gap-1.5 text-xs font-semibold text-[#5A564D] dark:text-[#B5B0A4]"
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>{t.taskDueDateLabel}</span>
              </label>
              <input
                id="task-due-date-input"
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DDD8CC] dark:border-[#34322E] bg-[#F6F4EF] dark:bg-[#141413] text-sm font-mono-num text-[#1E1D1A] dark:text-[#F2EFE9] focus:outline-none focus:border-[#1F4E46] dark:focus:border-[#52A696]"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="task-due-time-input"
                  className="flex items-center gap-1.5 text-xs font-semibold text-[#5A564D] dark:text-[#B5B0A4]"
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>{t.taskDueTimeLabel}</span>
                </label>
                {dueTime && (
                  <button
                    type="button"
                    onClick={() => setDueTime('')}
                    className="text-[11px] font-medium text-[#757066] dark:text-[#969186] hover:text-[#1E1D1A] dark:hover:text-[#F2EFE9]"
                  >
                    {t.allDayLabel}
                  </button>
                )}
              </div>
              <input
                id="task-due-time-input"
                type="time"
                value={dueTime}
                onChange={(e) => setDueTime(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DDD8CC] dark:border-[#34322E] bg-[#F6F4EF] dark:bg-[#141413] text-sm font-mono-num text-[#1E1D1A] dark:text-[#F2EFE9] focus:outline-none focus:border-[#1F4E46] dark:focus:border-[#52A696]"
              />
              <p className="text-[11px] text-[#7A756A] dark:text-[#969186]">
                {t.taskDueTimeOptionalHint}
              </p>
            </div>
          </div>

          {/* Priority Segmented Selector */}
          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-[#5A564D] dark:text-[#B5B0A4]">
              {t.taskPriorityLabel}
            </span>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  {
                    id: 'low' as const,
                    label: t.priorityLow,
                    activeCls:
                      'border-[#1F4E46] dark:border-[#52A696] bg-[#1F4E46]/12 dark:bg-[#52A696]/18 text-[#1F4E46] dark:text-[#78C7B8]',
                  },
                  {
                    id: 'medium' as const,
                    label: t.priorityMedium,
                    activeCls:
                      'border-[#B45309] dark:border-[#F59E0B] bg-[#FEF3C7] dark:bg-[#78350F]/35 text-[#92400E] dark:text-[#FCD34D]',
                  },
                  {
                    id: 'high' as const,
                    label: t.priorityHigh,
                    activeCls:
                      'border-[#B91C1C] dark:border-[#F87171] bg-[#FEE2E2] dark:bg-[#7F1D1D]/35 text-[#991B1B] dark:text-[#FCA5A5]',
                  },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setPriority(item.id)}
                  className={`min-h-[42px] rounded-xl border text-xs font-semibold transition-colors ${
                    priority === item.id
                      ? item.activeCls
                      : 'border-[#E4E0D6] dark:border-[#2E2C28] bg-[#F6F4EF] dark:bg-[#141413] text-[#5A564D] dark:text-[#B5B0A4] hover:bg-[#EFEBE2] dark:hover:bg-[#262522]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* Link to Notebook or Folder */}
          <div className="space-y-2">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-[#5A564D] dark:text-[#B5B0A4]">
              <Link2 className="w-3.5 h-3.5" />
              <span>{t.taskLinkLabel}</span>
            </span>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'none' as const, label: t.taskLinkNone, Icon: null },
                  { id: 'notebook' as const, label: t.taskLinkNotebook, Icon: BookOpen },
                  { id: 'folder' as const, label: t.taskLinkFolder, Icon: Folder },
                ] as const
              ).map(({ id, label, Icon }) => {
                const disabled =
                  (id === 'notebook' && notebooks.length === 0) ||
                  (id === 'folder' && folders.length === 0);
                return (
                  <button
                    key={id}
                    type="button"
                    disabled={disabled}
                    onClick={() => handleLinkTypeChange(id)}
                    className={`min-h-[40px] px-2 rounded-xl border text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-40 ${
                      linkedType === id
                        ? 'border-[#1F4E46] dark:border-[#52A696] bg-[#1F4E46]/10 dark:bg-[#52A696]/16 text-[#1F4E46] dark:text-[#78C7B8]'
                        : 'border-[#E4E0D6] dark:border-[#2E2C28] bg-[#F6F4EF] dark:bg-[#141413] text-[#5A564D] dark:text-[#B5B0A4]'
                    }`}
                  >
                    {Icon && <Icon className="w-3.5 h-3.5 shrink-0" />}
                    <span className="truncate">{label}</span>
                  </button>
                );
              })}
            </div>

            {linkedType === 'notebook' && notebooks.length > 0 && (
              <select
                value={linkedId}
                onChange={(e) => setLinkedId(e.target.value)}
                aria-label={t.taskSelectNotebook}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#DDD8CC] dark:border-[#34322E] bg-[#F6F4EF] dark:bg-[#141413] text-sm text-[#1E1D1A] dark:text-[#F2EFE9] focus:outline-none focus:border-[#1F4E46] dark:focus:border-[#52A696]"
              >
                {notebooks.map((nb) => (
                  <option key={nb.id} value={nb.id}>
                    {nb.title}
                  </option>
                ))}
              </select>
            )}

            {linkedType === 'folder' && folders.length > 0 && (
              <select
                value={linkedId}
                onChange={(e) => setLinkedId(e.target.value)}
                aria-label={t.taskSelectFolder}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#DDD8CC] dark:border-[#34322E] bg-[#F6F4EF] dark:bg-[#141413] text-sm text-[#1E1D1A] dark:text-[#F2EFE9] focus:outline-none focus:border-[#1F4E46] dark:focus:border-[#52A696]"
              >
                {folders.map((fld) => (
                  <option key={fld.id} value={fld.id}>
                    {fld.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Notes */}
          <div className="space-y-1.5">
            <label
              htmlFor="task-notes-input"
              className="block text-xs font-semibold text-[#5A564D] dark:text-[#B5B0A4]"
            >
              {t.taskNotesLabel}
            </label>
            <textarea
              id="task-notes-input"
              rows={3}
              maxLength={BLUEPRINT_LIMITS.MAX_TASK_NOTES}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={t.taskNotesPlaceholder}
              className="w-full p-3 rounded-xl border border-[#DDD8CC] dark:border-[#34322E] bg-[#F6F4EF] dark:bg-[#141413] text-sm text-[#1E1D1A] dark:text-[#F2EFE9] resize-y focus:outline-none focus:border-[#1F4E46] dark:focus:border-[#52A696]"
            />
          </div>

          {/* Actions */}
          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] px-4 rounded-xl border border-[#DDD8CC] dark:border-[#34322E] text-sm font-medium text-[#4D4941] dark:text-[#C4BFB4] hover:bg-[#F2EFE8] dark:hover:bg-[#262522]"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              disabled={saving || !title.trim() || !dueDate.trim()}
              className="min-h-[42px] px-5 rounded-xl bg-[#1F4E46] dark:bg-[#52A696] text-[#F6F4EF] dark:text-[#121917] text-sm font-semibold inline-flex items-center gap-2 hover:opacity-92 disabled:opacity-50"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{editingTask ? t.save : t.create}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
