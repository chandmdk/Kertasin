# Security Specification — Kertas Firestore Rules

## 1. Data Invariants
1. **Strict Ownership Isolation**: Every document under `/users/{userId}/**` belongs exclusively to `userId`. No user may read, list, create, update, or delete another user's profile, folders, notebooks, or pages.
2. **PII Isolation**: User profile documents (`/users/{userId}`) contain `email` and `photoURL`; reads are strictly gated by `isOwner(userId)`.
3. **Verified Identity for Writes**: All write operations require `request.auth != null && request.auth.token.email_verified == true`.
4. **Master Gate Parent Integrity**: A `NotebookPage` under `/users/{userId}/notebooks/{notebookId}/pages/{pageId}` cannot be created or updated unless the parent notebook `/users/{userId}/notebooks/{notebookId}` exists and has `ownerId == request.auth.uid`, and `incoming().notebookId == notebookId`.
5. **Immutable Identity & Temporal Integrity**: `uid`, `ownerId`, `id`, `notebookId`, and `createdAt` are immutable after creation; `createdAt == request.time` on create and `updatedAt == request.time` on update.
6. **Bounded Payloads & Path Hardening**: Every single-document ID passes `isValidId(id)` (`^[a-zA-Z0-9_\-]+$`, `<= 128`), every string has a strict `.size()` upper bound, and every array (`strokes`, `shapes`, `textBoxes`) has strict `.size()` and element-type guards.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Cross-User Profile Read (PII Leak)**: User B reads `/users/userA`. Must return `PERMISSION_DENIED`.
2. **Unverified Email Write**: User A with `email_verified: false` attempts to create a folder. Must return `PERMISSION_DENIED`.
3. **Owner Spoofing on Create**: User A creates `/users/userA/notebooks/nb1` with `ownerId: "userB"`. Must return `PERMISSION_DENIED`.
4. **Shadow / Ghost Field Injection**: User A creates a notebook with extra key `isAdmin: true`. Must return `PERMISSION_DENIED`.
5. **Path ID Poisoning**: User A creates `/users/userA/folders/invalid$id!with*badchars`. Must return `PERMISSION_DENIED`.
6. **Orphan Page Creation**: User A creates `/users/userA/notebooks/nonexistent_nb/pages/p1` without parent notebook. Must return `PERMISSION_DENIED`.
7. **Immutable Field Mutation**: User A updates a notebook attempting to change `createdAt` or `ownerId`. Must return `PERMISSION_DENIED`.
8. **Client-Forged Timestamp**: User A creates a folder with a hardcoded past timestamp instead of `request.time`. Must return `PERMISSION_DENIED`.
9. **Value Poisoning on Update**: User A updates `title` on a notebook with a 500-character string (> 120 max) or boolean. Must return `PERMISSION_DENIED`.
10. **Unbounded Array Flood**: User A updates a page with `strokes` array > 400 items or non-map element `[123]`. Must return `PERMISSION_DENIED`.
11. **Invalid Enum Injection**: User A updates `defaultTemplate` to `"malicious_script"`. Must return `PERMISSION_DENIED`.
12. **Cross-User List Scraping**: User B runs a list query on `/users/userA/notebooks`. Must return `PERMISSION_DENIED`.
