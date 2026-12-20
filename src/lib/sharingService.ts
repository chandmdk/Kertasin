import {
  collection,
  deleteDoc,
  doc,
  getDoc,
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
import {
  BLUEPRINT_LIMITS,
  type AccessRole,
  type CollaborationRecord,
  type CollaboratorRole,
  type LinkAccessLevel,
  type NotebookItem,
  type PresenceRecord,
  type ShareLinkRecord,
} from '../types/notebook';

const PRESENCE_PALETTE = [
  '#1F4E46',
  '#2563EB',
  '#B45309',
  '#9333EA',
  '#BE123C',
  '#0F766E',
  '#4F46E5',
];

function clampStr(val: string, maxLen: number): string {
  return (val || '').trim().slice(0, maxLen);
}

function safeToMillis(val: unknown): number {
  if (!val) return 0;
  if (typeof val === 'number') return val;
  if (val instanceof Date) return val.getTime();
  if (typeof val === 'object') {
    const obj = val as { toMillis?: () => number; seconds?: number };
    if (typeof obj.toMillis === 'function') {
      try {
        return obj.toMillis();
      } catch {
        return 0;
      }
    }
    if (typeof obj.seconds === 'number') return obj.seconds * 1000;
  }
  return 0;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidEmailAddress(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizeEmail(email));
}

/** Deterministic collaboration document ID matching firestore.rules emailKey() */
export function makeCollabDocId(notebookId: string, email: string): string {
  const key = normalizeEmail(email).replace(/[^a-z0-9]/g, '_');
  return `${notebookId}__${key}`.slice(0, BLUEPRINT_LIMITS.MAX_ID_LENGTH);
}

/** Cryptographically random unguessable share token */
export function makeShareToken(): string {
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `shr_${hex.slice(0, 24)}`;
}

export function buildShareUrl(shareToken: string): string {
  if (typeof window === 'undefined') return `?share=${encodeURIComponent(shareToken)}`;
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('share', shareToken);
  return url.toString();
}

export function getPresenceColor(uid: string): string {
  let hash = 0;
  for (let i = 0; i < uid.length; i++) {
    hash = (hash * 31 + uid.charCodeAt(i)) | 0;
  }
  return PRESENCE_PALETTE[Math.abs(hash) % PRESENCE_PALETTE.length];
}

/** Enable, update, disable, or reset link sharing atomically */
export async function updateNotebookLinkSharing(
  ownerUser: User,
  notebook: NotebookItem,
  nextAccess: LinkAccessLevel,
  options?: { regenerate?: boolean },
): Promise<{ linkAccess: LinkAccessLevel; shareToken: string }> {
  const ownerId = ownerUser.uid;
  const ownerName = clampStr(
    ownerUser.displayName || ownerUser.email?.split('@')[0] || 'Kertas User',
    BLUEPRINT_LIMITS.MAX_DISPLAY_NAME,
  );
  const oldToken = (notebook.shareToken || '').trim();
  const nbRef = doc(db, 'users', ownerId, 'notebooks', notebook.id);
  const path = `users/${ownerId}/notebooks/${notebook.id}`;

  try {
    const batch = writeBatch(db);

    if (nextAccess === 'off') {
      if (oldToken) {
        batch.delete(doc(db, 'shareLinks', oldToken));
      }
      batch.update(nbRef, {
        linkAccess: 'off',
        shareToken: '',
        ownerDisplayName: ownerName,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      return { linkAccess: 'off', shareToken: '' };
    }

    const needNewToken = Boolean(options?.regenerate) || !oldToken;
    const nextToken = needNewToken ? makeShareToken() : oldToken;
    const nextLinkRef = doc(db, 'shareLinks', nextToken);

    if (needNewToken) {
      if (oldToken) {
        batch.delete(doc(db, 'shareLinks', oldToken));
      }
      const linkDoc: ShareLinkRecord = {
        token: nextToken,
        ownerId,
        ownerName,
        notebookId: notebook.id,
        notebookTitle: clampStr(notebook.title || 'Catatan', BLUEPRINT_LIMITS.MAX_TITLE) || 'Catatan',
        role: nextAccess,
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      batch.set(nextLinkRef, linkDoc);
    } else {
      const existingSnap = await getDoc(nextLinkRef);
      if (existingSnap.exists()) {
        batch.update(nextLinkRef, {
          role: nextAccess,
          active: true,
          notebookTitle:
            clampStr(notebook.title || 'Catatan', BLUEPRINT_LIMITS.MAX_TITLE) || 'Catatan',
          ownerName,
          updatedAt: serverTimestamp(),
        });
      } else {
        const linkDoc: ShareLinkRecord = {
          token: nextToken,
          ownerId,
          ownerName,
          notebookId: notebook.id,
          notebookTitle:
            clampStr(notebook.title || 'Catatan', BLUEPRINT_LIMITS.MAX_TITLE) || 'Catatan',
          role: nextAccess,
          active: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        batch.set(nextLinkRef, linkDoc);
      }
    }

    batch.update(nbRef, {
      linkAccess: nextAccess,
      shareToken: nextToken,
      ownerDisplayName: ownerName,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    return { linkAccess: nextAccess, shareToken: nextToken };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/** Invite or update a collaborator by verified Google email */
export async function inviteCollaborator(
  ownerUser: User,
  notebook: NotebookItem,
  rawEmail: string,
  role: CollaboratorRole,
): Promise<CollaborationRecord> {
  const email = normalizeEmail(rawEmail);
  const collabId = makeCollabDocId(notebook.id, email);
  const collabRef = doc(db, 'collaborations', collabId);
  const path = `collaborations/${collabId}`;
  const ownerName = clampStr(
    ownerUser.displayName || ownerUser.email?.split('@')[0] || 'Kertas User',
    BLUEPRINT_LIMITS.MAX_DISPLAY_NAME,
  );

  try {
    const existingSnap = await getDoc(collabRef).catch(() => null);
    if (existingSnap && existingSnap.exists()) {
      await updateDoc(collabRef, {
        role,
        notebookTitle: clampStr(notebook.title || 'Catatan', BLUEPRINT_LIMITS.MAX_TITLE) || 'Catatan',
        coverStyle: notebook.coverStyle,
        coverColor: notebook.coverColor,
        coverPattern: notebook.coverPattern,
        pageCount: Math.max(0, Math.min(500, notebook.pageCount || 1)),
        updatedAt: serverTimestamp(),
      });
      return { ...(existingSnap.data() as CollaborationRecord), role };
    }

    const record: CollaborationRecord = {
      id: collabId,
      ownerId: ownerUser.uid,
      ownerName,
      notebookId: notebook.id,
      notebookTitle: clampStr(notebook.title || 'Catatan', BLUEPRINT_LIMITS.MAX_TITLE) || 'Catatan',
      notebookType: notebook.type,
      coverStyle: notebook.coverStyle,
      coverColor: notebook.coverColor,
      coverPattern: notebook.coverPattern,
      defaultTemplate: notebook.defaultTemplate,
      pageCount: Math.max(0, Math.min(500, notebook.pageCount || 1)),
      inviteeEmail: email,
      role,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(collabRef, record);
    return record;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateCollaboratorRole(
  collabId: string,
  role: CollaboratorRole,
): Promise<void> {
  const path = `collaborations/${collabId}`;
  try {
    await updateDoc(doc(db, 'collaborations', collabId), {
      role,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeCollaborator(collabId: string): Promise<void> {
  const path = `collaborations/${collabId}`;
  try {
    await deleteDoc(doc(db, 'collaborations', collabId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/** Real-time list of collaborators for a specific notebook (owner view) */
export function subscribeNotebookCollaborators(
  ownerId: string,
  notebookId: string,
  onData: (items: CollaborationRecord[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = 'collaborations';
  // Single-field query avoids any composite Firestore index requirement
  const q = query(collection(db, 'collaborations'), where('ownerId', '==', ownerId), limit(150));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => d.data() as CollaborationRecord)
        .filter((c) => c.notebookId === notebookId);
      items.sort((a, b) => safeToMillis(b.createdAt) - safeToMillis(a.createdAt));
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

/** Real-time list of notebooks shared with the signed-in user's Google account */
export function subscribeSharedWithMe(
  userEmail: string,
  onData: (items: CollaborationRecord[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const normalized = normalizeEmail(userEmail);
  const path = 'collaborations';
  const q = query(
    collection(db, 'collaborations'),
    where('inviteeEmail', '==', normalized),
    limit(100),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => d.data() as CollaborationRecord);
      items.sort((a, b) => safeToMillis(b.updatedAt) - safeToMillis(a.updatedAt));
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

/** Resolve a public share token to its target notebook metadata */
export async function resolveShareLink(shareToken: string): Promise<ShareLinkRecord | null> {
  const clean = shareToken.trim();
  if (!clean || clean.length < 12 || clean.length > BLUEPRINT_LIMITS.MAX_SHARE_TOKEN) {
    return null;
  }
  const path = `shareLinks/${clean}`;
  try {
    const snap = await getDoc(doc(db, 'shareLinks', clean));
    if (!snap.exists()) return null;
    const data = snap.data() as ShareLinkRecord;
    if (!data.active) return null;
    return data;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

/** Subscribe to a single notebook document in real time (used for shared notebooks & guest links) */
export function subscribeSingleNotebook(
  ownerId: string,
  notebookId: string,
  onData: (notebook: NotebookItem | null) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = `users/${ownerId}/notebooks/${notebookId}`;
  return onSnapshot(
    doc(db, 'users', ownerId, 'notebooks', notebookId),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData(snap.data() as NotebookItem);
    },
    (error) => {
      if (onError) onError(error);
    },
  );
}

/** Heartbeat live collaborator presence for signed-in users */
export async function upsertPresence(
  ownerId: string,
  notebookId: string,
  user: User,
  role: AccessRole,
  activePageNumber: number,
): Promise<void> {
  const ref = doc(db, 'users', ownerId, 'notebooks', notebookId, 'presence', user.uid);
  const payload: PresenceRecord = {
    uid: user.uid,
    notebookId,
    displayName: clampStr(
      user.displayName || user.email?.split('@')[0] || 'Collaborator',
      BLUEPRINT_LIMITS.MAX_DISPLAY_NAME,
    ),
    photoURL: clampStr(user.photoURL || '', BLUEPRINT_LIMITS.MAX_PHOTO_URL),
    color: getPresenceColor(user.uid),
    activePageNumber: Math.max(1, Math.min(500, Math.round(activePageNumber || 1))),
    role,
    lastSeenAt: serverTimestamp(),
  };
  try {
    await setDoc(ref, payload);
  } catch {
    // Non-critical presence failure should never interrupt note editing
  }
}

export async function removePresence(
  ownerId: string,
  notebookId: string,
  uid: string,
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'users', ownerId, 'notebooks', notebookId, 'presence', uid));
  } catch {
    // Ignore cleanup failure on disconnect or access revocation
  }
}

/** Subscribe to live active users inside a notebook (filtered to recent heartbeats) */
export function subscribePresence(
  ownerId: string,
  notebookId: string,
  onData: (members: PresenceRecord[]) => void,
): Unsubscribe {
  const q = query(
    collection(db, 'users', ownerId, 'notebooks', notebookId, 'presence'),
    where('notebookId', '==', notebookId),
    limit(30),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const now = Date.now();
      const active = snapshot.docs
        .map((d) => d.data() as PresenceRecord)
        .filter((p) => {
          const ts = safeToMillis(p.lastSeenAt);
          // Pending serverTimestamp (ts === 0) or heartbeat within last 90 seconds
          return ts === 0 || now - ts < 90_000;
        });
      onData(active);
    },
    () => {
      // Silently clear presence if access is revoked
      onData([]);
    },
  );
}
