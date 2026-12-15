/**
 * Security Rules Specification & Dirty Dozen Verification Matrix for Kertas.
 * Documents the 12 adversarial payloads expected to be rejected with PERMISSION_DENIED
 * by firestore.rules.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  actor: { uid: string; emailVerified: boolean };
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
  guard: string;
}

export const DIRTY_DOZEN_TESTS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Cross-User Profile Read (PII Leak)',
    operation: 'get',
    path: '/users/userA',
    actor: { uid: 'userB', emailVerified: true },
    expected: 'PERMISSION_DENIED',
    guard: 'isOwner(userId)',
  },
  {
    id: 2,
    name: 'Unverified Email Write',
    operation: 'create',
    path: '/users/userA/folders/folder1',
    actor: { uid: 'userA', emailVerified: false },
    payload: { id: 'folder1', ownerId: 'userA', name: 'Kuliah', color: '#1F4E46', parentId: '' },
    expected: 'PERMISSION_DENIED',
    guard: 'isVerified()',
  },
  {
    id: 3,
    name: 'Owner Spoofing on Create',
    operation: 'create',
    path: '/users/userA/notebooks/nb1',
    actor: { uid: 'userA', emailVerified: true },
    payload: { id: 'nb1', ownerId: 'userB', title: 'Spoofed' },
    expected: 'PERMISSION_DENIED',
    guard: 'isValidNotebook() ownerId == request.auth.uid',
  },
  {
    id: 4,
    name: 'Shadow / Ghost Field Injection',
    operation: 'create',
    path: '/users/userA/notebooks/nb2',
    actor: { uid: 'userA', emailVerified: true },
    payload: { id: 'nb2', ownerId: 'userA', title: 'Test', isAdmin: true },
    expected: 'PERMISSION_DENIED',
    guard: 'incoming().keys().hasOnly(...)',
  },
  {
    id: 5,
    name: 'Path ID Poisoning',
    operation: 'create',
    path: '/users/userA/folders/invalid$id!bad',
    actor: { uid: 'userA', emailVerified: true },
    payload: { id: 'invalid$id!bad', ownerId: 'userA', name: 'Bad', color: '#000', parentId: '' },
    expected: 'PERMISSION_DENIED',
    guard: 'isValidId(folderId)',
  },
  {
    id: 6,
    name: 'Orphan Page Creation',
    operation: 'create',
    path: '/users/userA/notebooks/missing_nb/pages/p1',
    actor: { uid: 'userA', emailVerified: true },
    payload: { id: 'p1', ownerId: 'userA', notebookId: 'missing_nb', pageNumber: 1 },
    expected: 'PERMISSION_DENIED',
    guard: 'Master Gate get(parentNotebook).data.ownerId == request.auth.uid',
  },
  {
    id: 7,
    name: 'Immutable Field Mutation',
    operation: 'update',
    path: '/users/userA/notebooks/nb1',
    actor: { uid: 'userA', emailVerified: true },
    payload: { ownerId: 'userB', createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
    guard: 'incoming().ownerId == existing().ownerId && incoming().createdAt == existing().createdAt',
  },
  {
    id: 8,
    name: 'Client-Forged Timestamp',
    operation: 'create',
    path: '/users/userA/folders/folder2',
    actor: { uid: 'userA', emailVerified: true },
    payload: { id: 'folder2', ownerId: 'userA', name: 'Work', color: '#1F4E46', parentId: '', createdAt: '1999-01-01' },
    expected: 'PERMISSION_DENIED',
    guard: 'incoming().createdAt == request.time',
  },
  {
    id: 9,
    name: 'Value Poisoning on Update',
    operation: 'update',
    path: '/users/userA/notebooks/nb1',
    actor: { uid: 'userA', emailVerified: true },
    payload: { title: 'A'.repeat(300) },
    expected: 'PERMISSION_DENIED',
    guard: 'isValidNotebook() title.size() <= 120',
  },
  {
    id: 10,
    name: 'Unbounded Array Flood',
    operation: 'update',
    path: '/users/userA/notebooks/nb1/pages/p1',
    actor: { uid: 'userA', emailVerified: true },
    payload: { strokes: [123] },
    expected: 'PERMISSION_DENIED',
    guard: 'isValidPage() strokes[0] is map && strokes.size() <= 400',
  },
  {
    id: 11,
    name: 'Invalid Enum Injection',
    operation: 'update',
    path: '/users/userA/notebooks/nb1',
    actor: { uid: 'userA', emailVerified: true },
    payload: { defaultTemplate: 'malicious_template' },
    expected: 'PERMISSION_DENIED',
    guard: 'isValidTemplate()',
  },
  {
    id: 12,
    name: 'Cross-User List Scraping',
    operation: 'list',
    path: '/users/userA/notebooks',
    actor: { uid: 'userB', emailVerified: true },
    expected: 'PERMISSION_DENIED',
    guard: 'isOwner(userId) && existing().ownerId == request.auth.uid',
  },
];
