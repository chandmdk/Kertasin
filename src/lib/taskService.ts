import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { makeSafeId } from './notebookService';
import {
  BLUEPRINT_LIMITS,
  type TaskItem,
  type TaskLinkedType,
  type TaskPriority,
} from '../types/notebook';

export interface TaskFormInput {
  title: string;
  notes: string;
  dueDate: string;
  dueTime: string;
  priority: TaskPriority;
  linkedType: TaskLinkedType;
  linkedId: string;
}

const PRIORITY_RANK: Record<TaskPriority, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

export function formatLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentLocalTimeKey(date = new Date()): string {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function clampString(val: string, max: number): string {
  return (val || '').trim().slice(0, max);
}

function sanitizeDueDate(val: string): string {
  const clean = (val || '').trim();
  if (BLUEPRINT_LIMITS.DUE_DATE_PATTERN.test(clean)) return clean;
  return formatLocalDateKey(new Date());
}

function sanitizeDueTime(val: string): string {
  const clean = (val || '').trim();
  if (!clean) return '';
  return BLUEPRINT_LIMITS.DUE_TIME_PATTERN.test(clean) ? clean : '';
}

function sanitizePriority(val: TaskPriority): TaskPriority {
  return val === 'high' || val === 'medium' || val === 'low' ? val : 'medium';
}

function sanitizeLink(
  linkedType: TaskLinkedType,
  linkedId: string,
): { linkedType: TaskLinkedType; linkedId: string } {
  const cleanId = (linkedId || '').trim();
  if (
    (linkedType === 'notebook' || linkedType === 'folder') &&
    cleanId.length > 0 &&
    cleanId.length <= BLUEPRINT_LIMITS.MAX_ID_LENGTH &&
    BLUEPRINT_LIMITS.ID_PATTERN.test(cleanId)
  ) {
    return { linkedType, linkedId: cleanId };
  }
  return { linkedType: 'none', linkedId: '' };
}

export function compareTasksChronologically(a: TaskItem, b: TaskItem): number {
  const dateCmp = a.dueDate.localeCompare(b.dueDate);
  if (dateCmp !== 0) return dateCmp;
  const timeA = a.dueTime || '23:59';
  const timeB = b.dueTime || '23:59';
  const timeCmp = timeA.localeCompare(timeB);
  if (timeCmp !== 0) return timeCmp;
  const prioCmp = (PRIORITY_RANK[a.priority] ?? 1) - (PRIORITY_RANK[b.priority] ?? 1);
  if (prioCmp !== 0) return prioCmp;
  return a.title.localeCompare(b.title);
}

/** Real-time listener for user timeline tasks (single-field query, zero composite index needed) */
export function subscribeTasks(
  uid: string,
  onData: (tasks: TaskItem[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = `users/${uid}/tasks`;
  const q = query(collection(db, 'users', uid, 'tasks'), where('ownerId', '==', uid), limit(250));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => d.data() as TaskItem);
      items.sort(compareTasksChronologically);
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (e) {
        if (onError && e instanceof Error) onError(e);
      }
    },
  );
}

export async function createTask(uid: string, input: TaskFormInput): Promise<TaskItem> {
  const id = makeSafeId('tsk');
  const path = `users/${uid}/tasks/${id}`;
  const link = sanitizeLink(input.linkedType, input.linkedId);

  const payload: TaskItem = {
    id,
    ownerId: uid,
    title: clampString(input.title || 'Tugas', BLUEPRINT_LIMITS.MAX_TASK_TITLE) || 'Tugas',
    notes: clampString(input.notes, BLUEPRINT_LIMITS.MAX_TASK_NOTES),
    dueDate: sanitizeDueDate(input.dueDate),
    dueTime: sanitizeDueTime(input.dueTime),
    priority: sanitizePriority(input.priority),
    completed: false,
    completedAt: null,
    linkedType: link.linkedType,
    linkedId: link.linkedId,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'users', uid, 'tasks', id), payload);
    return payload;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateTask(
  uid: string,
  taskId: string,
  input: TaskFormInput,
): Promise<void> {
  const path = `users/${uid}/tasks/${taskId}`;
  const link = sanitizeLink(input.linkedType, input.linkedId);
  try {
    await updateDoc(doc(db, 'users', uid, 'tasks', taskId), {
      title: clampString(input.title || 'Tugas', BLUEPRINT_LIMITS.MAX_TASK_TITLE) || 'Tugas',
      notes: clampString(input.notes, BLUEPRINT_LIMITS.MAX_TASK_NOTES),
      dueDate: sanitizeDueDate(input.dueDate),
      dueTime: sanitizeDueTime(input.dueTime),
      priority: sanitizePriority(input.priority),
      linkedType: link.linkedType,
      linkedId: link.linkedId,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleTaskCompleted(
  uid: string,
  taskId: string,
  completed: boolean,
): Promise<void> {
  const path = `users/${uid}/tasks/${taskId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'tasks', taskId), {
      completed,
      completedAt: completed ? serverTimestamp() : null,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTask(uid: string, taskId: string): Promise<void> {
  const path = `users/${uid}/tasks/${taskId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'tasks', taskId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
