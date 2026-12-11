# Security Specification — OpenCode Collaboration Platform

## 1. Data Invariants
1. **PII Isolation**: User email addresses reside strictly in `/users/{userId}` and are readable/writable only by `request.auth.uid == userId`. `/profiles/{userId}` contains zero PII.
2. **Master Gate on Subcollections**: Every subcollection under `/projects/{projectId}` (`/members`, `/stars`, `/files`, `/issues`, `/pullRequests`, `/discussions`, and nested `/comments` or `/replies`) verifies parent `/projects/{projectId}` existence and visibility/membership via `get()`.
3. **Identity Integrity**: All `ownerId`, `authorId`, `uid`, and `lastUpdatedBy` fields on `create` must equal `request.auth.uid` and require `request.auth.token.email_verified == true`.
4. **Temporal Integrity**: `createdAt` on create and `updatedAt` on create/update must equal `request.time`; `createdAt` and `ownerId`/`authorId` are immutable after creation.
5. **Terminal State Locking**: Issues with `status == 'fechada'` cannot be edited by contributors (only reopened by the project owner); Pull Requests with `status in ['mesclado', 'fechado']` are permanently locked against further updates.
6. **Atomicity Guarantee**: Creating a star (`/stars/{userId}`) or removing a star must atomically increment/decrement `starsCount` on `/projects/{projectId}` in the same write batch (`getAfter`).
7. **Secure List Queries**: Every `allow list` rule explicitly evaluates `resource.data` (`visibility == 'public'`, `isPublic == true`, or `ownerId == request.auth.uid`) or checks parent project visibility/membership—never blanket `isSignedIn()`.

## 2. Dirty Dozen Adversarial Payloads
1. **Shadow Field Injection on Profile**: `{ uid: "u1", displayName: "Ana", handle: "ana", bio: "", skills: [], avatarUrl: "", githubUrl: "", contributionsCount: 0, isPublic: true, isAdmin: true, createdAt: serverTimestamp, updatedAt: serverTimestamp }` -> Denied by `keys().hasOnly(...)`.
2. **PII Read by Non-Owner**: `get(/users/victimUid)` as `attackerUid` -> Denied by `request.auth.uid == userId`.
3. **Unverified Email Write**: Creating a project with `email_verified: false` -> Denied by `isVerifiedUser()`.
4. **Owner Spoofing on Project Create**: `{ ownerId: "victimUid", ... }` by `attackerUid` -> Denied by `incoming().ownerId == request.auth.uid`.
5. **Client Timestamp Forgery**: `{ createdAt: "2020-01-01T00:00:00Z" }` -> Denied by `incoming().createdAt == request.time`.
6. **ID Poisoning**: Document ID `projects/aaaa... (150 chars)` or `projects/bad id!` -> Denied by `isValidId()`.
7. **Unbounded Array Exhaustion**: `tags: ["a", "b", "c", "d", "e", "f", "g", ...]` (>6 items) -> Denied by `data.tags.size() <= 6`.
8. **Content Resource Exhaustion**: `description` > 600 chars or `content` > 50000 chars -> Denied by `.size()` upper bound.
9. **Unauthorized File Modification**: Non-maintainer updating `/projects/{id}/files/{fileId}` directly -> Denied (`isProjectOwner || isProjectMaintainer` required; contributors must open a PR).
10. **Terminal State Tampering**: Updating a `mesclado` Pull Request's `proposedContent` or `status` -> Denied by `existing().status == 'aberto'`.
11. **Standalone Star Desync**: Creating `/projects/{id}/stars/{uid}` without incrementing `project.starsCount` in a batch -> Denied by `getAfter(...)`.
12. **Private Project Scraping via List**: Listing `/projects` without `where('visibility', '==', 'public')` or `where('ownerId', '==', uid)` -> Denied by `allow list` evaluating `existing().visibility == 'public' || existing().ownerId == request.auth.uid`.
