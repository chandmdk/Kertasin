import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase';
import { deletePdfPageAsset, savePdfPageAsset } from './pdfCache';
import {
  BLUEPRINT_LIMITS,
  type CoverPattern,
  type FolderItem,
  type LanguageCode,
  type NotebookItem,
  type NotebookPage,
  type PageImageData,
  type PageRotation,
  type PaperColor,
  type PaperTemplate,
  type ShapeData,
  type StickyNoteData,
  type StrokeData,
  type StudyTapeData,
  type TextBoxData,
  type ThemeMode,
  type UserProfile,
} from '../types/notebook';

export function makeSafeId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/[^a-zA-Z0-9]/g, '').slice(0, 14)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  return `${prefix}_${rand}`;
}

function clampString(val: string, max: number): string {
  return val.trim().slice(0, max);
}

function toMillis(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'number') return ts;
  if (ts instanceof Date) return ts.getTime();
  if (typeof ts === 'object') {
    const candidate = ts as { toMillis?: () => number; seconds?: number; nanoseconds?: number };
    if (typeof candidate.toMillis === 'function') {
      return candidate.toMillis();
    }
    if (typeof candidate.seconds === 'number') {
      return candidate.seconds * 1000 + Math.floor((candidate.nanoseconds || 0) / 1_000_000);
    }
  }
  return 0;
}

/** Ensure authenticated user profile exists in Firestore and sync latest Google profile info */
export async function ensureUserProfile(
  user: User,
  defaultTheme: ThemeMode,
  defaultLanguage: LanguageCode,
): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const profile: UserProfile = {
        uid: user.uid,
        displayName: clampString(user.displayName || 'User', BLUEPRINT_LIMITS.MAX_DISPLAY_NAME),
        email: clampString(user.email || '', BLUEPRINT_LIMITS.MAX_EMAIL),
        photoURL: clampString(user.photoURL || '', BLUEPRINT_LIMITS.MAX_PHOTO_URL),
        theme: defaultTheme,
        language: defaultLanguage,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(ref, profile);
      return profile;
    }
    return snap.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserPreferences(
  uid: string,
  theme: ThemeMode,
  language: LanguageCode,
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      theme,
      language,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/** Real-time folders listener */
export function subscribeFolders(
  uid: string,
  onData: (folders: FolderItem[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = `users/${uid}/folders`;
  const q = query(collection(db, 'users', uid, 'folders'), where('ownerId', '==', uid), limit(100));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => d.data() as FolderItem);
      items.sort((a, b) => a.name.localeCompare(b.name));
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

/** Real-time notebooks listener */
export function subscribeNotebooks(
  uid: string,
  onData: (notebooks: NotebookItem[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = `users/${uid}/notebooks`;
  const q = query(collection(db, 'users', uid, 'notebooks'), where('ownerId', '==', uid), limit(150));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => d.data() as NotebookItem);
      items.sort((a, b) => toMillis(b.updatedAt) - toMillis(a.updatedAt));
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

/** Real-time pages listener for an active notebook */
export function subscribePages(
  uid: string,
  notebookId: string,
  onData: (pages: NotebookPage[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = `users/${uid}/notebooks/${notebookId}/pages`;
  const q = query(
    collection(db, 'users', uid, 'notebooks', notebookId, 'pages'),
    where('ownerId', '==', uid),
    limit(200),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => d.data() as NotebookPage);
      items.sort((a, b) => a.pageNumber - b.pageNumber);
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

export async function createFolder(
  uid: string,
  name: string,
  color: string,
  parentId = '',
): Promise<FolderItem> {
  const id = makeSafeId('fld');
  const path = `users/${uid}/folders/${id}`;
  const cleanName = clampString(name || 'Folder', BLUEPRINT_LIMITS.MAX_FOLDER_NAME) || 'Folder';
  const payload: FolderItem = {
    id,
    ownerId: uid,
    name: cleanName,
    color: clampString(color || '#1F4E46', 24),
    parentId: parentId && BLUEPRINT_LIMITS.ID_PATTERN.test(parentId) ? parentId : '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'users', uid, 'folders', id), payload);
    return payload;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateFolder(
  uid: string,
  folderId: string,
  updates: { name: string; color: string; parentId: string },
): Promise<void> {
  const path = `users/${uid}/folders/${folderId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'folders', folderId), {
      name: clampString(updates.name || 'Folder', BLUEPRINT_LIMITS.MAX_FOLDER_NAME) || 'Folder',
      color: clampString(updates.color || '#1F4E46', 24),
      parentId: updates.parentId && BLUEPRINT_LIMITS.ID_PATTERN.test(updates.parentId) ? updates.parentId : '',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteFolder(
  uid: string,
  folderId: string,
  notebooksInFolder: NotebookItem[],
): Promise<void> {
  const path = `users/${uid}/folders/${folderId}`;
  try {
    // Move notebooks inside this folder back to root first
    for (const nb of notebooksInFolder) {
      await updateDoc(doc(db, 'users', uid, 'notebooks', nb.id), {
        folderId: '',
        updatedAt: serverTimestamp(),
      });
    }
    await deleteDoc(doc(db, 'users', uid, 'folders', folderId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createNotebook(
  uid: string,
  input: {
    title: string;
    type?: 'notebook' | 'pdf';
    folderId?: string;
    coverStyle: string;
    coverColor: string;
    coverPattern: CoverPattern;
    defaultTemplate: PaperTemplate;
    defaultPaperColor: PaperColor;
  },
): Promise<NotebookItem> {
  const id = makeSafeId('nb');
  const pageId = makeSafeId('pg');
  const path = `users/${uid}/notebooks/${id}`;

  const notebook: NotebookItem = {
    id,
    ownerId: uid,
    title: clampString(input.title || 'Untitled', BLUEPRINT_LIMITS.MAX_TITLE) || 'Untitled',
    type: input.type || 'notebook',
    folderId: input.folderId && BLUEPRINT_LIMITS.ID_PATTERN.test(input.folderId) ? input.folderId : '',
    coverStyle: clampString(input.coverStyle || 'linen-sage', 40),
    coverColor: clampString(input.coverColor || '#1F4E46', 24),
    coverPattern: input.coverPattern || 'solid',
    defaultTemplate: input.defaultTemplate || 'ruled-wide',
    defaultPaperColor: input.defaultPaperColor || 'warm',
    isFavorite: false,
    pageCount: 1,
    searchPreview: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const firstPage: NotebookPage = {
    id: pageId,
    ownerId: uid,
    notebookId: id,
    pageNumber: 1,
    template: notebook.defaultTemplate,
    paperColor: notebook.defaultPaperColor,
    width: BLUEPRINT_LIMITS.DEFAULT_PAGE_WIDTH,
    height: BLUEPRINT_LIMITS.DEFAULT_PAGE_HEIGHT,
    bookmarked: false,
    strokes: [],
    shapes: [],
    textBoxes: [],
    recognizedText: '',
    pdfBgDataUrl: '',
    pdfPageIndex: -1,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'users', uid, 'notebooks', id), notebook);
    batch.set(doc(db, 'users', uid, 'notebooks', id, 'pages', pageId), firstPage);
    await batch.commit();
    return notebook;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export interface ImportedPdfPagePayload {
  width: number;
  height: number;
  cloudDataUrl: string;
  hdDataUrl: string;
  pageIndex: number;
}

export async function createPdfNotebook(
  uid: string,
  input: {
    title: string;
    folderId?: string;
    coverStyle: string;
    coverColor: string;
    coverPattern: CoverPattern;
    pages: ImportedPdfPagePayload[];
  },
  onProgress?: (saved: number, total: number) => void,
): Promise<NotebookItem> {
  const id = makeSafeId('pdf');
  const path = `users/${uid}/notebooks/${id}`;
  const cleanTitle = clampString(input.title || 'PDF Document', BLUEPRINT_LIMITS.MAX_TITLE) || 'PDF Document';

  const notebook: NotebookItem = {
    id,
    ownerId: uid,
    title: cleanTitle,
    type: 'pdf',
    folderId: input.folderId && BLUEPRINT_LIMITS.ID_PATTERN.test(input.folderId) ? input.folderId : '',
    coverStyle: clampString(input.coverStyle || 'ink-slate', 40),
    coverColor: clampString(input.coverColor || '#2B313B', 24),
    coverPattern: input.coverPattern || 'photo',
    defaultTemplate: 'blank',
    defaultPaperColor: 'white',
    isFavorite: false,
    pageCount: input.pages.length,
    searchPreview: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'users', uid, 'notebooks', id), notebook);

    // Write pages in chunks of 5 per batch (<= 1.75MB per batch, safely under Firestore 10MB limit)
    const BATCH_SIZE = 5;
    const total = input.pages.length;

    for (let start = 0; start < total; start += BATCH_SIZE) {
      const chunk = input.pages.slice(start, start + BATCH_SIZE);
      const batch = writeBatch(db);
      const cacheTasks: Promise<void>[] = [];

      for (let offset = 0; offset < chunk.length; offset++) {
        const index = start + offset;
        const p = chunk[offset];
        const pageId = makeSafeId(`pg${index + 1}`);
        const safeCloudUrl =
          p.cloudDataUrl.length <= BLUEPRINT_LIMITS.MAX_PDF_BG_LENGTH ? p.cloudDataUrl : '';

        if (p.hdDataUrl) {
          cacheTasks.push(savePdfPageAsset(`${id}_${pageId}`, p.hdDataUrl));
        }

        const pageDoc: NotebookPage = {
          id: pageId,
          ownerId: uid,
          notebookId: id,
          pageNumber: index + 1,
          template: 'blank',
          paperColor: 'white',
          width: Math.max(300, Math.min(3000, Math.round(p.width))),
          height: Math.max(300, Math.min(4000, Math.round(p.height))),
          bookmarked: false,
          strokes: [],
          shapes: [],
          textBoxes: [],
          recognizedText: '',
          pdfBgDataUrl: safeCloudUrl,
          pdfPageIndex: p.pageIndex,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        batch.set(doc(db, 'users', uid, 'notebooks', id, 'pages', pageId), pageDoc);
      }

      await Promise.all([batch.commit(), ...cacheTasks]);
      onProgress?.(Math.min(start + chunk.length, total), total);
    }

    return notebook;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateNotebookDetails(
  uid: string,
  notebookId: string,
  updates: {
    title: string;
    folderId: string;
    coverStyle: string;
    coverColor: string;
    coverPattern: CoverPattern;
    defaultTemplate: PaperTemplate;
    defaultPaperColor: PaperColor;
  },
): Promise<void> {
  const path = `users/${uid}/notebooks/${notebookId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'notebooks', notebookId), {
      title: clampString(updates.title || 'Untitled', BLUEPRINT_LIMITS.MAX_TITLE) || 'Untitled',
      folderId: updates.folderId && BLUEPRINT_LIMITS.ID_PATTERN.test(updates.folderId) ? updates.folderId : '',
      coverStyle: clampString(updates.coverStyle, 40),
      coverColor: clampString(updates.coverColor, 24),
      coverPattern: updates.coverPattern,
      defaultTemplate: updates.defaultTemplate,
      defaultPaperColor: updates.defaultPaperColor,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function renameNotebook(
  uid: string,
  notebookId: string,
  title: string,
): Promise<void> {
  const path = `users/${uid}/notebooks/${notebookId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'notebooks', notebookId), {
      title: clampString(title || 'Untitled', BLUEPRINT_LIMITS.MAX_TITLE) || 'Untitled',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleNotebookFavorite(
  uid: string,
  notebookId: string,
  isFavorite: boolean,
): Promise<void> {
  const path = `users/${uid}/notebooks/${notebookId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'notebooks', notebookId), {
      isFavorite,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteNotebook(uid: string, notebookId: string): Promise<void> {
  const notebookPath = `users/${uid}/notebooks/${notebookId}`;
  const pagesPath = `${notebookPath}/pages`;

  let pageDocs: Awaited<ReturnType<typeof getDocs>>['docs'] = [];
  try {
    const pagesSnap = await getDocs(
      query(
        collection(db, 'users', uid, 'notebooks', notebookId, 'pages'),
        where('ownerId', '==', uid),
        limit(200),
      ),
    );
    pageDocs = pagesSnap.docs;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, pagesPath);
  }

  try {
    // Delete pages in batches of 100 while cleaning up local IndexedDB HD caches
    const BATCH_SIZE = 100;
    for (let start = 0; start < pageDocs.length; start += BATCH_SIZE) {
      const chunk = pageDocs.slice(start, start + BATCH_SIZE);
      const batch = writeBatch(db);
      const cacheCleanups: Promise<void>[] = [];
      for (const pageDoc of chunk) {
        cacheCleanups.push(deletePdfPageAsset(`${notebookId}_${pageDoc.id}`));
        batch.delete(pageDoc.ref);
      }
      await Promise.all([batch.commit(), ...cacheCleanups]);
    }

    // Clean up any active share link and email collaboration grants for this notebook
    try {
      const nbSnap = await getDoc(doc(db, 'users', uid, 'notebooks', notebookId));
      const nbData = nbSnap.exists() ? (nbSnap.data() as NotebookItem) : null;
      if (nbData?.shareToken) {
        await deleteDoc(doc(db, 'shareLinks', nbData.shareToken)).catch(() => {});
      }
      const collabsSnap = await getDocs(
        query(collection(db, 'collaborations'), where('ownerId', '==', uid), limit(150)),
      );
      const matchingCollabs = collabsSnap.docs.filter(
        (d) => (d.data() as { notebookId?: string }).notebookId === notebookId,
      );
      if (matchingCollabs.length > 0) {
        const cBatch = writeBatch(db);
        for (const cDoc of matchingCollabs) {
          cBatch.delete(cDoc.ref);
        }
        await cBatch.commit();
      }
    } catch {
      // Proceed with notebook deletion even if auxiliary cleanup encounters an empty path
    }

    await deleteDoc(doc(db, 'users', uid, 'notebooks', notebookId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, notebookPath);
  }
}

export async function addNotebookPage(
  uid: string,
  notebookId: string,
  input: {
    pageNumber: number;
    template: PaperTemplate;
    paperColor: PaperColor;
    width?: number;
    height?: number;
    rotation?: PageRotation;
    outlineTitle?: string;
    strokes?: StrokeData[];
    shapes?: ShapeData[];
    textBoxes?: TextBoxData[];
    tapes?: StudyTapeData[];
    stickyNotes?: StickyNoteData[];
    images?: PageImageData[];
    recognizedText?: string;
    pdfBgDataUrl?: string;
    pdfPageIndex?: number;
  },
  newPageCount: number,
  pagesToShift?: NotebookPage[],
): Promise<NotebookPage> {
  const pageId = makeSafeId('pg');
  const path = `users/${uid}/notebooks/${notebookId}/pages/${pageId}`;
  const validRotation: PageRotation =
    input.rotation === 90 || input.rotation === 180 || input.rotation === 270 ? input.rotation : 0;
  const pageDoc: NotebookPage = {
    id: pageId,
    ownerId: uid,
    notebookId,
    pageNumber: Math.max(1, Math.min(500, input.pageNumber)),
    template: input.template,
    paperColor: input.paperColor,
    width: Math.max(300, Math.min(3000, Math.round(input.width || BLUEPRINT_LIMITS.DEFAULT_PAGE_WIDTH))),
    height: Math.max(300, Math.min(4000, Math.round(input.height || BLUEPRINT_LIMITS.DEFAULT_PAGE_HEIGHT))),
    bookmarked: false,
    rotation: validRotation,
    outlineTitle: clampString(input.outlineTitle || '', BLUEPRINT_LIMITS.MAX_OUTLINE_TITLE),
    strokes: (input.strokes || []).slice(0, BLUEPRINT_LIMITS.MAX_STROKES),
    shapes: (input.shapes || []).slice(0, BLUEPRINT_LIMITS.MAX_SHAPES),
    textBoxes: (input.textBoxes || []).slice(0, BLUEPRINT_LIMITS.MAX_TEXTBOXES),
    tapes: (input.tapes || []).slice(0, BLUEPRINT_LIMITS.MAX_TAPES),
    stickyNotes: (input.stickyNotes || []).slice(0, BLUEPRINT_LIMITS.MAX_STICKY_NOTES),
    images: (input.images || []).slice(0, BLUEPRINT_LIMITS.MAX_IMAGES),
    recognizedText: clampString(input.recognizedText || '', BLUEPRINT_LIMITS.MAX_RECOGNIZED_TEXT),
    pdfBgDataUrl: (input.pdfBgDataUrl || '').slice(0, BLUEPRINT_LIMITS.MAX_PDF_BG_LENGTH),
    pdfPageIndex: typeof input.pdfPageIndex === 'number' ? input.pdfPageIndex : -1,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'users', uid, 'notebooks', notebookId, 'pages', pageId), pageDoc);
    if (pagesToShift && pagesToShift.length > 0) {
      for (const p of pagesToShift) {
        if (p.pageNumber >= pageDoc.pageNumber) {
          batch.update(doc(db, 'users', uid, 'notebooks', notebookId, 'pages', p.id), {
            pageNumber: Math.min(500, p.pageNumber + 1),
            updatedAt: serverTimestamp(),
          });
        }
      }
    }
    batch.update(doc(db, 'users', uid, 'notebooks', notebookId), {
      pageCount: Math.max(1, Math.min(500, newPageCount)),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return pageDoc;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function savePageContent(
  uid: string,
  notebookId: string,
  pageId: string,
  content: {
    strokes: StrokeData[];
    shapes: ShapeData[];
    textBoxes: TextBoxData[];
    tapes?: StudyTapeData[];
    stickyNotes?: StickyNoteData[];
    images?: PageImageData[];
    recognizedText: string;
  },
  notebookSearchPreview?: string,
  pageCount?: number,
): Promise<void> {
  const path = `users/${uid}/notebooks/${notebookId}/pages/${pageId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'notebooks', notebookId, 'pages', pageId), {
      strokes: content.strokes.slice(0, BLUEPRINT_LIMITS.MAX_STROKES),
      shapes: content.shapes.slice(0, BLUEPRINT_LIMITS.MAX_SHAPES),
      textBoxes: content.textBoxes.slice(0, BLUEPRINT_LIMITS.MAX_TEXTBOXES),
      tapes: (content.tapes || []).slice(0, BLUEPRINT_LIMITS.MAX_TAPES),
      stickyNotes: (content.stickyNotes || []).slice(0, BLUEPRINT_LIMITS.MAX_STICKY_NOTES),
      images: (content.images || []).slice(0, BLUEPRINT_LIMITS.MAX_IMAGES),
      recognizedText: clampString(content.recognizedText || '', BLUEPRINT_LIMITS.MAX_RECOGNIZED_TEXT),
      updatedAt: serverTimestamp(),
    });

    if (typeof notebookSearchPreview === 'string' && typeof pageCount === 'number') {
      await updateDoc(doc(db, 'users', uid, 'notebooks', notebookId), {
        pageCount: Math.max(0, Math.min(500, pageCount)),
        searchPreview: clampString(notebookSearchPreview, BLUEPRINT_LIMITS.MAX_SEARCH_PREVIEW),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updatePageTemplate(
  uid: string,
  notebookId: string,
  pageId: string,
  template: PaperTemplate,
  paperColor: PaperColor,
): Promise<void> {
  const path = `users/${uid}/notebooks/${notebookId}/pages/${pageId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'notebooks', notebookId, 'pages', pageId), {
      template,
      paperColor,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function togglePageBookmark(
  uid: string,
  notebookId: string,
  pageId: string,
  bookmarked: boolean,
): Promise<void> {
  const path = `users/${uid}/notebooks/${notebookId}/pages/${pageId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'notebooks', notebookId, 'pages', pageId), {
      bookmarked,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updatePageRotation(
  uid: string,
  notebookId: string,
  pageId: string,
  rotation: PageRotation,
): Promise<void> {
  const path = `users/${uid}/notebooks/${notebookId}/pages/${pageId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'notebooks', notebookId, 'pages', pageId), {
      rotation,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updatePageOutlineTitle(
  uid: string,
  notebookId: string,
  pageId: string,
  outlineTitle: string,
): Promise<void> {
  const path = `users/${uid}/notebooks/${notebookId}/pages/${pageId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'notebooks', notebookId, 'pages', pageId), {
      outlineTitle: clampString(outlineTitle, BLUEPRINT_LIMITS.MAX_OUTLINE_TITLE),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteNotebookPage(
  uid: string,
  notebookId: string,
  pageId: string,
  remainingPages: NotebookPage[],
): Promise<void> {
  const path = `users/${uid}/notebooks/${notebookId}/pages/${pageId}`;
  try {
    await deletePdfPageAsset(`${notebookId}_${pageId}`);
    await deleteDoc(doc(db, 'users', uid, 'notebooks', notebookId, 'pages', pageId));
    // Re-index page numbers sequentially
    for (let i = 0; i < remainingPages.length; i++) {
      const p = remainingPages[i];
      if (p.pageNumber !== i + 1) {
        await updateDoc(doc(db, 'users', uid, 'notebooks', notebookId, 'pages', p.id), {
          pageNumber: i + 1,
          updatedAt: serverTimestamp(),
        });
      }
    }
    await updateDoc(doc(db, 'users', uid, 'notebooks', notebookId), {
      pageCount: Math.max(0, Math.min(500, remainingPages.length)),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
