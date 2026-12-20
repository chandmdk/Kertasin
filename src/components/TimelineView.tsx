import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Edit3,
  Folder,
  List,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { TaskModal } from './TaskModal';
import { ConfirmDialog } from './ConfirmDialog';
import {
  formatLocalDateKey,
  getCurrentLocalTimeKey,
  type TaskFormInput,
} from '../lib/taskService';
import type { Translations } from '../i18n/translations';
import type {
  FolderItem,
  LanguageCode,
  NotebookItem,
  TaskItem,
  TaskPriority,
} from '../types/notebook';

interface Props {
  tasks: TaskItem[];
  notebooks: NotebookItem[];
  folders: FolderItem[];
  loading: boolean;
  language: LanguageCode;
  t: Translations;
  onCreateTask: (input: TaskFormInput) => Promise<void>;
  onUpdateTask: (taskId: string, input: TaskFormInput) => Promise<void>;
  onToggleTask: (task: TaskItem) => Promise<void>;
  onDeleteTask: (task: TaskItem) => Promise<void>;
  onOpenNotebook: (notebook: NotebookItem) => void;
  onOpenFolder: (folderId: string) => void;
}

type TimelineViewMode = 'list' | 'calendar';
type TaskStatusFilter = 'active' | 'all' | 'completed';
type PriorityFilter = 'all' | TaskPriority;
type TimelineBucketKey = 'overdue' | 'today' | 'tomorrow' | 'week' | 'upcoming' | 'completed';

function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y || 2026, (m || 1) - 1, d || 1);
}

function diffDaysFromToday(dateKey: string, todayKey: string): number {
  const a = parseDateKey(dateKey);
  const b = parseDateKey(todayKey);
  const msPerDay = 24 * 60 * 60 * 1000;
  return Math.round((a.getTime() - b.getTime()) / msPerDay);
}

function isTaskOverdue(task: TaskItem, todayKey: string, nowTimeKey: string): boolean {
  if (task.completed) return false;
  if (task.dueDate < todayKey) return true;
  if (task.dueDate === todayKey && task.dueTime && task.dueTime < nowTimeKey) return true;
  return false;
}

function getTaskBucket(task: TaskItem, todayKey: string, nowTimeKey: string): TimelineBucketKey {
  if (task.completed) return 'completed';
  if (isTaskOverdue(task, todayKey, nowTimeKey)) return 'overdue';
  const diff = diffDaysFromToday(task.dueDate, todayKey);
  if (diff <= 0) return 'today';
  if (diff === 1) return 'tomorrow';
  if (diff <= 7) return 'week';
  return 'upcoming';
}

function buildMonthGrid(year: number, month: number): { dateKey: string; day: number; inMonth: boolean }[] {
  const firstOfMonth = new Date(year, month, 1);
  // Monday = 0, ..., Sunday = 6
  const startOffset = (firstOfMonth.getDay() + 6) % 7;
  const gridStart = new Date(year, month, 1 - startOffset);
  const cells: { dateKey: string; day: number; inMonth: boolean }[] = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i);
    cells.push({
      dateKey: formatLocalDateKey(d),
      day: d.getDate(),
      inMonth: d.getMonth() === month,
    });
  }
  return cells;
}

export const TimelineView: React.FC<Props> = ({
  tasks,
  notebooks,
  folders,
  loading,
  language,
  t,
  onCreateTask,
  onUpdateTask,
  onToggleTask,
  onDeleteTask,
  onOpenNotebook,
  onOpenFolder,
}) => {
  const todayDate = new Date();
  const todayKey = formatLocalDateKey(todayDate);
  const nowTimeKey = getCurrentLocalTimeKey(todayDate);
  const locale = language === 'id' ? 'id-ID' : 'en-US';

  const [viewMode, setViewMode] = useState<TimelineViewMode>('list');
  const [statusFilter, setStatusFilter] = useState<TaskStatusFilter>('active');
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Calendar state
  const [calMonth, setCalMonth] = useState<{ year: number; month: number }>({
    year: todayDate.getFullYear(),
    month: todayDate.getMonth(),
  });
  const [selectedDateKey, setSelectedDateKey] = useState<string>(todayKey);

  // Modal & confirm state
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [modalInitialDate, setModalInitialDate] = useState<string | undefined>(undefined);
  const [pendingDeleteTask, setPendingDeleteTask] = useState<TaskItem | null>(null);

  const notebookMap = useMemo(() => {
    const map = new Map<string, NotebookItem>();
    for (const nb of notebooks) map.set(nb.id, nb);
    return map;
  }, [notebooks]);

  const folderMap = useMemo(() => {
    const map = new Map<string, FolderItem>();
    for (const fld of folders) map.set(fld.id, fld);
    return map;
  }, [folders]);

  // Summary counts across all tasks
  const summary = useMemo(() => {
    let overdue = 0;
    let today = 0;
    let upcoming = 0;
    let done = 0;
    for (const task of tasks) {
      if (task.completed) {
        done++;
      } else if (isTaskOverdue(task, todayKey, nowTimeKey)) {
        overdue++;
      } else if (task.dueDate === todayKey) {
        today++;
      } else {
        upcoming++;
      }
    }
    return { overdue, today, upcoming, done };
  }, [tasks, todayKey, nowTimeKey]);

  // Filtered tasks for chronological list
  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tasks.filter((task) => {
      if (statusFilter === 'active' && task.completed) return false;
      if (statusFilter === 'completed' && !task.completed) return false;
      if (priorityFilter !== 'all' && task.priority !== priorityFilter) return false;
      if (q) {
        const linkedTitle =
          task.linkedType === 'notebook'
            ? notebookMap.get(task.linkedId)?.title || ''
            : task.linkedType === 'folder'
              ? folderMap.get(task.linkedId)?.name || ''
              : '';
        const haystack = `${task.title} ${task.notes} ${linkedTitle}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [tasks, statusFilter, priorityFilter, searchQuery, notebookMap, folderMap]);

  // Grouped chronological buckets
  const groupedBuckets = useMemo(() => {
    const map: Record<TimelineBucketKey, TaskItem[]> = {
      overdue: [],
      today: [],
      tomorrow: [],
      week: [],
      upcoming: [],
      completed: [],
    };
    for (const task of filteredTasks) {
      map[getTaskBucket(task, todayKey, nowTimeKey)].push(task);
    }
    const order: { key: TimelineBucketKey; label: string; accentClass: string }[] = [
      { key: 'overdue', label: t.bucketOverdue, accentClass: 'text-[#B91C1C] dark:text-[#F87171]' },
      { key: 'today', label: t.bucketToday, accentClass: 'text-[#B45309] dark:text-[#FBBF24]' },
      { key: 'tomorrow', label: t.bucketTomorrow, accentClass: 'text-[#1F4E46] dark:text-[#78C7B8]' },
      { key: 'week', label: t.bucketThisWeek, accentClass: 'text-[#1E1D1A] dark:text-[#F2EFE9]' },
      { key: 'upcoming', label: t.bucketUpcoming, accentClass: 'text-[#4D4941] dark:text-[#C4BFB4]' },
      { key: 'completed', label: t.bucketCompleted, accentClass: 'text-[#757066] dark:text-[#969186]' },
    ];
    return order
      .map((entry) => ({ ...entry, items: map[entry.key] }))
      .filter((entry) => entry.items.length > 0);
  }, [filteredTasks, todayKey, nowTimeKey, t]);

  // Calendar grid & date lookup
  const tasksByDate = useMemo(() => {
    const map = new Map<string, TaskItem[]>();
    for (const task of tasks) {
      if (priorityFilter !== 'all' && task.priority !== priorityFilter) continue;
      if (statusFilter === 'active' && task.completed) continue;
      if (statusFilter === 'completed' && !task.completed) continue;
      const list = map.get(task.dueDate) || [];
      list.push(task);
      map.set(task.dueDate, list);
    }
    return map;
  }, [tasks, priorityFilter, statusFilter]);

  const monthCells = useMemo(
    () => buildMonthGrid(calMonth.year, calMonth.month),
    [calMonth.year, calMonth.month],
  );

  const monthLabel = useMemo(() => {
    const d = new Date(calMonth.year, calMonth.month, 1);
    return new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(d);
  }, [calMonth.year, calMonth.month, locale]);

  const weekdayLabels = useMemo(() => {
    // 2026-01-05 is a Monday
    const fmt = new Intl.DateTimeFormat(locale, { weekday: 'short' });
    return Array.from({ length: 7 }, (_, i) => fmt.format(new Date(2026, 0, 5 + i)));
  }, [locale]);

  const selectedDayTasks = useMemo(
    () => tasksByDate.get(selectedDateKey) || [],
    [tasksByDate, selectedDateKey],
  );

  const selectedDateHeading = useMemo(() => {
    const d = parseDateKey(selectedDateKey);
    return new Intl.DateTimeFormat(locale, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(d);
  }, [selectedDateKey, locale]);

  const formatShortDate = (dateKey: string): string => {
    const d = parseDateKey(dateKey);
    return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' }).format(d);
  };

  const getUrgencyLabel = (task: TaskItem): { text: string; className: string } | null => {
    if (task.completed) return null;
    const diff = diffDaysFromToday(task.dueDate, todayKey);
    if (isTaskOverdue(task, todayKey, nowTimeKey)) {
      return {
        text: t.daysOverdue(Math.abs(diff)),
        className: 'text-[#B91C1C] dark:text-[#F87171] font-medium',
      };
    }
    if (diff === 0) {
      return {
        text: t.bucketToday,
        className: 'text-[#B45309] dark:text-[#FBBF24] font-medium',
      };
    }
    return {
      text: t.daysLeft(diff),
      className: 'text-[#1F4E46] dark:text-[#78C7B8]',
    };
  };

  const getPriorityDisplay = (priority: TaskPriority): { text: string; className: string } => {
    if (priority === 'high') {
      return { text: t.priorityHigh, className: 'text-[#B91C1C] dark:text-[#F87171] font-medium' };
    }
    if (priority === 'medium') {
      return { text: t.priorityMedium, className: 'text-[#B45309] dark:text-[#FBBF24] font-medium' };
    }
    return { text: t.priorityLow, className: 'text-[#6E6A60] dark:text-[#969186]' };
  };

  const openCreateModal = (forDate?: string) => {
    setEditingTask(null);
    setModalInitialDate(forDate);
    setTaskModalOpen(true);
  };

  const openEditModal = (task: TaskItem) => {
    setEditingTask(task);
    setModalInitialDate(undefined);
    setTaskModalOpen(true);
  };

  const handleModalSubmit = async (input: TaskFormInput) => {
    if (editingTask) {
      await onUpdateTask(editingTask.id, input);
    } else {
      await onCreateTask(input);
    }
  };

  const stepMonth = (delta: number) => {
    setCalMonth((prev) => {
      const nextDate = new Date(prev.year, prev.month + delta, 1);
      return { year: nextDate.getFullYear(), month: nextDate.getMonth() };
    });
  };

  const jumpCalendarToToday = () => {
    setCalMonth({ year: todayDate.getFullYear(), month: todayDate.getMonth() });
    setSelectedDateKey(todayKey);
  };

  const renderTaskRow = (task: TaskItem) => {
    const urgency = getUrgencyLabel(task);
    const prio = getPriorityDisplay(task.priority);
    const linkedNotebook =
      task.linkedType === 'notebook' ? notebookMap.get(task.linkedId) || null : null;
    const linkedFolder =
      task.linkedType === 'folder' ? folderMap.get(task.linkedId) || null : null;

    return (
      <div
        key={task.id}
        className="group flex items-start gap-2.5 sm:gap-3 px-3.5 sm:px-4 py-3.5 border-b last:border-b-0 border-[#ECE8DE] dark:border-[#262522] hover:bg-[#F7F4ED]/70 dark:hover:bg-[#22211E]/70 transition-colors"
      >
        {/* 44x44 Tactile Checkbox */}
        <button
          type="button"
          onClick={() => void onToggleTask(task)}
          title={task.completed ? t.markIncomplete : t.markComplete}
          aria-label={task.completed ? t.markIncomplete : t.markComplete}
          className="min-h-[40px] min-w-[40px] -ml-1.5 -mt-1 rounded-xl flex items-center justify-center shrink-0 transition-colors hover:bg-[#ECE8DE] dark:hover:bg-[#2C2A26]"
        >
          {task.completed ? (
            <CheckCircle2 className="w-5 h-5 text-[#1F4E46] dark:text-[#52A696]" />
          ) : (
            <Circle
              className={`w-5 h-5 ${
                isTaskOverdue(task, todayKey, nowTimeKey)
                  ? 'text-[#B91C1C] dark:text-[#F87171]'
                  : 'text-[#8C877C] dark:text-[#78746A]'
              }`}
            />
          )}
        </button>

        {/* Task Body & Unboxed Metadata */}
        <div className="flex-1 min-w-0 pt-0.5 space-y-1">
          <p
            className={`text-[15px] font-medium leading-snug break-words ${
              task.completed
                ? 'line-through text-[#8B867C] dark:text-[#757168]'
                : 'text-[#1E1D1A] dark:text-[#F2EFE9]'
            }`}
          >
            {task.title}
          </p>

          {task.notes && (
            <p className="text-xs text-[#666258] dark:text-[#9F9A8E] line-clamp-2 leading-relaxed">
              {task.notes}
            </p>
          )}

          {/* Clean Unboxed Metadata Row (Zero Pill Capsules) */}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#6E6A60] dark:text-[#969186] pt-0.5">
            <span className="font-mono-num">
              {formatShortDate(task.dueDate)}
              {task.dueTime ? ` · ${task.dueTime}` : ` · ${t.allDayLabel}`}
            </span>

            {urgency && (
              <>
                <span aria-hidden="true">·</span>
                <span className={urgency.className}>{urgency.text}</span>
              </>
            )}

            <span aria-hidden="true">·</span>
            <span className={prio.className}>
              {t.taskPriorityLabel} {prio.text}
            </span>

            {linkedNotebook && (
              <>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => onOpenNotebook(linkedNotebook)}
                  className="inline-flex items-center gap-1 text-[#1F4E46] dark:text-[#78C7B8] hover:underline font-medium max-w-[200px]"
                >
                  <BookOpen className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{linkedNotebook.title}</span>
                </button>
              </>
            )}

            {linkedFolder && (
              <>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => onOpenFolder(linkedFolder.id)}
                  className="inline-flex items-center gap-1 text-[#1F4E46] dark:text-[#78C7B8] hover:underline font-medium max-w-[180px]"
                >
                  <Folder className="w-3.5 h-3.5 shrink-0" style={{ color: linkedFolder.color }} />
                  <span className="truncate">{linkedFolder.name}</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={() => openEditModal(task)}
            title={t.editTask}
            aria-label={t.editTask}
            className="min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center text-[#6E6A60] dark:text-[#969186] hover:bg-[#ECE8DE] dark:hover:bg-[#2A2825] transition-colors"
          >
            <Edit3 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setPendingDeleteTask(task)}
            title={t.delete}
            aria-label={t.delete}
            className="min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center text-[#6E6A60] dark:text-[#969186] hover:text-red-700 dark:hover:text-red-400 hover:bg-red-500/10 transition-colors"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Top Inline Summary Strip (Single Elevation, Hairline Dividers, Tabular Figures) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#E4E0D6] dark:divide-[#262522] rounded-2xl border border-[#E4E0D6] dark:border-[#262522] bg-[#FDFCF9] dark:bg-[#1A1917] overflow-hidden">
        <button
          type="button"
          onClick={() => setStatusFilter('active')}
          className="px-4 py-3.5 text-left hover:bg-[#F5F2EB] dark:hover:bg-[#22211E] transition-colors"
        >
          <p className="text-xs font-medium text-[#757066] dark:text-[#969186]">
            {t.summaryOverdue}
          </p>
          <p
            className={`mt-1 font-mono-num text-2xl font-semibold ${
              summary.overdue > 0
                ? 'text-[#B91C1C] dark:text-[#F87171]'
                : 'text-[#1E1D1A] dark:text-[#F2EFE9]'
            }`}
          >
            {summary.overdue}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('active')}
          className="px-4 py-3.5 text-left hover:bg-[#F5F2EB] dark:hover:bg-[#22211E] transition-colors"
        >
          <p className="text-xs font-medium text-[#757066] dark:text-[#969186]">
            {t.summaryToday}
          </p>
          <p
            className={`mt-1 font-mono-num text-2xl font-semibold ${
              summary.today > 0
                ? 'text-[#B45309] dark:text-[#FBBF24]'
                : 'text-[#1E1D1A] dark:text-[#F2EFE9]'
            }`}
          >
            {summary.today}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('active')}
          className="px-4 py-3.5 text-left hover:bg-[#F5F2EB] dark:hover:bg-[#22211E] transition-colors"
        >
          <p className="text-xs font-medium text-[#757066] dark:text-[#969186]">
            {t.summaryUpcoming}
          </p>
          <p className="mt-1 font-mono-num text-2xl font-semibold text-[#1F4E46] dark:text-[#78C7B8]">
            {summary.upcoming}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('completed')}
          className="px-4 py-3.5 text-left hover:bg-[#F5F2EB] dark:hover:bg-[#22211E] transition-colors"
        >
          <p className="text-xs font-medium text-[#757066] dark:text-[#969186]">
            {t.summaryDone}
          </p>
          <p className="mt-1 font-mono-num text-2xl font-semibold text-[#666258] dark:text-[#A09B90]">
            {summary.done}
          </p>
        </button>
      </div>

      {/* Controls Toolbar: View Switcher + Filters + Primary CTA */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {/* Chronological List vs Monthly Calendar Switcher */}
          <div className="inline-flex items-center p-1 rounded-xl border border-[#E4E0D6] dark:border-[#2C2A26] bg-[#EFECE4] dark:bg-[#1A1917]">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                viewMode === 'list'
                  ? 'bg-[#FDFCF9] dark:bg-[#2A2825] text-[#1E1D1A] dark:text-[#F2EFE9] shadow-xs'
                  : 'text-[#666258] dark:text-[#A09B90] hover:text-[#1E1D1A] dark:hover:text-[#F2EFE9]'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>{t.timelineViewList}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('calendar')}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                viewMode === 'calendar'
                  ? 'bg-[#FDFCF9] dark:bg-[#2A2825] text-[#1E1D1A] dark:text-[#F2EFE9] shadow-xs'
                  : 'text-[#666258] dark:text-[#A09B90] hover:text-[#1E1D1A] dark:hover:text-[#F2EFE9]'
              }`}
            >
              <CalendarIcon className="w-3.5 h-3.5" />
              <span>{t.timelineViewCalendar}</span>
            </button>
          </div>

          {/* Status Filter */}
          <div className="inline-flex items-center p-1 rounded-xl border border-[#E4E0D6] dark:border-[#2C2A26] bg-[#EFECE4] dark:bg-[#1A1917]">
            {(
              [
                { id: 'active' as const, label: t.taskFilterActive },
                { id: 'all' as const, label: t.taskFilterAll },
                { id: 'completed' as const, label: t.taskFilterCompleted },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStatusFilter(opt.id)}
                className={`min-h-[36px] px-2.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                  statusFilter === opt.id
                    ? 'bg-[#FDFCF9] dark:bg-[#2A2825] text-[#1E1D1A] dark:text-[#F2EFE9] shadow-xs'
                    : 'text-[#666258] dark:text-[#A09B90] hover:text-[#1E1D1A] dark:hover:text-[#F2EFE9]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Priority Filter */}
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as PriorityFilter)}
            aria-label={t.taskPriorityLabel}
            className="min-h-[44px] px-3 rounded-xl border border-[#DDD8CC] dark:border-[#2E2C28] bg-[#FDFCF9] dark:bg-[#1A1917] text-xs font-medium text-[#4D4941] dark:text-[#C4BFB4] focus:outline-none focus:border-[#1F4E46] dark:focus:border-[#52A696]"
          >
            <option value="all">{t.taskFilterAllPriorities}</option>
            <option value="high">{t.priorityHigh}</option>
            <option value="medium">{t.priorityMedium}</option>
            <option value="low">{t.priorityLow}</option>
          </select>
        </div>

        {/* Search + Primary Create Task Button */}
        <div className="flex items-center gap-2">
          {viewMode === 'list' && (
            <div className="relative flex-1 sm:w-56 sm:flex-none">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#807B70]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.taskSearchPlaceholder}
                className="w-full min-h-[42px] pl-8 pr-8 rounded-xl border border-[#DDD8CC] dark:border-[#2E2C28] bg-[#FDFCF9] dark:bg-[#1A1917] text-xs text-[#1E1D1A] dark:text-[#F2EFE9] focus:outline-none focus:border-[#1F4E46] dark:focus:border-[#52A696]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label={t.close}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded text-[#807B70] hover:text-[#1E1D1A] dark:hover:text-[#F2EFE9]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => openCreateModal(viewMode === 'calendar' ? selectedDateKey : undefined)}
            className="min-h-[42px] px-4 rounded-xl bg-[#1F4E46] dark:bg-[#52A696] text-[#F6F4EF] dark:text-[#121917] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 hover:opacity-92 transition-opacity"
          >
            <Plus className="w-4 h-4" />
            <span>{t.newTask}</span>
          </button>
        </div>
      </div>

      {/* Main Timeline Content */}
      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-18 rounded-2xl bg-[#EAE6DC] dark:bg-[#22211E] animate-pulse"
            />
          ))}
        </div>
      ) : viewMode === 'list' ? (
        groupedBuckets.length === 0 ? (
          <div className="py-16 text-center max-w-md mx-auto">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-[#EAE6DC] dark:bg-[#242320] flex items-center justify-center text-[#1F4E46] dark:text-[#52A696] mb-4">
              <CalendarIcon className="w-5 h-5" />
            </div>
            <h3 className="font-display text-lg font-semibold text-[#1E1D1A] dark:text-[#F2EFE9]">
              {searchQuery || priorityFilter !== 'all' || statusFilter !== 'active'
                ? t.noSearchResults
                : t.emptyTimelineTitle}
            </h3>
            {!searchQuery && priorityFilter === 'all' && statusFilter === 'active' && (
              <>
                <p className="mt-2 text-sm text-[#6E6A60] dark:text-[#969186] leading-relaxed">
                  {t.emptyTimelineDesc}
                </p>
                <button
                  type="button"
                  onClick={() => openCreateModal()}
                  className="mt-6 min-h-[44px] px-5 rounded-xl bg-[#1F4E46] dark:bg-[#52A696] text-[#F6F4EF] dark:text-[#121917] text-sm font-semibold inline-flex items-center gap-2 hover:opacity-92"
                >
                  <Plus className="w-4 h-4" />
                  <span>{t.newTask}</span>
                </button>
              </>
            )}
          </div>
        ) : (
          <div className="space-y-6">
            {groupedBuckets.map((bucket) => (
              <section key={bucket.key} className="space-y-2">
                <div className="flex items-baseline justify-between px-1">
                  <h2 className={`font-display text-sm font-semibold ${bucket.accentClass}`}>
                    {bucket.label}
                  </h2>
                  <span className="font-mono-num text-xs text-[#7A756A] dark:text-[#969186]">
                    {bucket.items.length}
                  </span>
                </div>
                <div className="rounded-2xl border border-[#E4E0D6] dark:border-[#262522] bg-[#FDFCF9] dark:bg-[#1A1917] overflow-hidden">
                  {bucket.items.map(renderTaskRow)}
                </div>
              </section>
            ))}
          </div>
        )
      ) : (
        /* Monthly Calendar View + Selected Day Agenda */
        <div className="grid grid-cols-1 lg:grid-cols-[1.35fr_1fr] gap-6 items-start">
          {/* Calendar Grid */}
          <div className="rounded-2xl border border-[#E4E0D6] dark:border-[#262522] bg-[#FDFCF9] dark:bg-[#1A1917] p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base sm:text-lg font-semibold capitalize text-[#1E1D1A] dark:text-[#F2EFE9]">
                {monthLabel}
              </h2>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={jumpCalendarToToday}
                  className="min-h-[36px] px-3 rounded-xl border border-[#DDD8CC] dark:border-[#34322E] text-xs font-medium text-[#4D4941] dark:text-[#C4BFB4] hover:bg-[#F2EFE8] dark:hover:bg-[#262522] whitespace-nowrap"
                >
                  {t.calendarTodayBtn}
                </button>
                <button
                  type="button"
                  onClick={() => stepMonth(-1)}
                  aria-label="Previous month"
                  className="min-h-[36px] min-w-[36px] rounded-xl flex items-center justify-center text-[#4D4941] dark:text-[#C4BFB4] hover:bg-[#EFEBE2] dark:hover:bg-[#262522]"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => stepMonth(1)}
                  aria-label="Next month"
                  className="min-h-[36px] min-w-[36px] rounded-xl flex items-center justify-center text-[#4D4941] dark:text-[#C4BFB4] hover:bg-[#EFEBE2] dark:hover:bg-[#262522]"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Weekday Headers */}
            <div className="grid grid-cols-7 gap-1 text-center">
              {weekdayLabels.map((wd) => (
                <div
                  key={wd}
                  className="py-1 text-[11px] font-semibold text-[#7A756A] dark:text-[#969186]"
                >
                  {wd}
                </div>
              ))}
            </div>

            {/* 42-Day Matrix */}
            <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
              {monthCells.map((cell) => {
                const dayTasks = tasksByDate.get(cell.dateKey) || [];
                const activeCount = dayTasks.filter((tk) => !tk.completed).length;
                const hasOverdue = dayTasks.some((tk) =>
                  isTaskOverdue(tk, todayKey, nowTimeKey),
                );
                const isSelected = cell.dateKey === selectedDateKey;
                const isToday = cell.dateKey === todayKey;

                return (
                  <button
                    key={cell.dateKey}
                    type="button"
                    onClick={() => setSelectedDateKey(cell.dateKey)}
                    className={`min-h-[54px] sm:min-h-[66px] p-1.5 rounded-xl border text-left flex flex-col justify-between transition-colors ${
                      isSelected
                        ? 'border-[#1F4E46] dark:border-[#52A696] bg-[#1F4E46] dark:bg-[#52A696] text-[#F6F4EF] dark:text-[#121917]'
                        : isToday
                          ? 'border-[#1F4E46]/50 dark:border-[#52A696]/50 bg-[#1F4E46]/6 dark:bg-[#52A696]/10 text-[#1E1D1A] dark:text-[#F2EFE9]'
                          : 'border-transparent hover:border-[#DED9CD] dark:hover:border-[#2E2C28] hover:bg-[#F4F1EA] dark:hover:bg-[#242320]'
                    } ${!cell.inMonth && !isSelected ? 'opacity-40' : ''}`}
                  >
                    <span className="font-mono-num text-xs font-semibold leading-none">
                      {cell.day}
                    </span>

                    {dayTasks.length > 0 && (
                      <div className="space-y-0.5">
                        <span
                          className={`block font-mono-num text-[10px] font-semibold leading-none ${
                            isSelected
                              ? 'text-current opacity-90'
                              : hasOverdue
                                ? 'text-[#B91C1C] dark:text-[#F87171]'
                                : activeCount > 0
                                  ? 'text-[#1F4E46] dark:text-[#78C7B8]'
                                  : 'text-[#8B867C] dark:text-[#8E897E]'
                          }`}
                        >
                          {dayTasks.length}
                        </span>
                        <div className="hidden sm:block text-[10px] leading-tight truncate opacity-85">
                          {dayTasks[0].title}
                        </div>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Day Agenda */}
          <div className="rounded-2xl border border-[#E4E0D6] dark:border-[#262522] bg-[#FDFCF9] dark:bg-[#1A1917] overflow-hidden">
            <div className="px-4 py-4 border-b border-[#EAE6DC] dark:border-[#262522] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="font-display text-sm font-semibold capitalize truncate text-[#1E1D1A] dark:text-[#F2EFE9]">
                  {selectedDateHeading}
                </h3>
                <p className="mt-0.5 font-mono-num text-xs text-[#757066] dark:text-[#969186]">
                  {selectedDayTasks.length} {t.navTimeline.toLowerCase()}
                </p>
              </div>
              <button
                type="button"
                onClick={() => openCreateModal(selectedDateKey)}
                className="min-h-[38px] px-3 rounded-xl bg-[#1F4E46] dark:bg-[#52A696] text-[#F6F4EF] dark:text-[#121917] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 hover:opacity-92"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t.addTaskOnDate}</span>
              </button>
            </div>

            {selectedDayTasks.length === 0 ? (
              <div className="px-4 py-10 text-center space-y-2">
                <p className="text-xs text-[#6E6A60] dark:text-[#969186]">{t.emptyDayTasks}</p>
              </div>
            ) : (
              <div>{selectedDayTasks.map(renderTaskRow)}</div>
            )}
          </div>
        </div>
      )}

      {/* Task Create / Edit Modal */}
      <TaskModal
        open={taskModalOpen}
        editingTask={editingTask}
        initialDate={modalInitialDate}
        notebooks={notebooks}
        folders={folders}
        t={t}
        onClose={() => setTaskModalOpen(false)}
        onSubmit={handleModalSubmit}
      />

      {/* Delete Task Confirmation */}
      <ConfirmDialog
        open={!!pendingDeleteTask}
        title={t.delete}
        message={t.deleteTaskConfirm}
        confirmLabel={t.delete}
        t={t}
        onCancel={() => setPendingDeleteTask(null)}
        onConfirm={async () => {
          if (!pendingDeleteTask) return;
          const target = pendingDeleteTask;
          setPendingDeleteTask(null);
          await onDeleteTask(target);
        }}
      />
    </div>
  );
};
