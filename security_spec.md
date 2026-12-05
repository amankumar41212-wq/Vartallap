# Vartallap Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **PII Isolation**: User email addresses reside exclusively in `/users/{userId}/private/info` and are readable/writable only by `request.auth.uid == userId`. Public directory documents in `/directory/{userId}` contain zero PII.
2. **Master Gate Membership**: No user can read or write `/conversations/{conversationId}` or `/conversations/{conversationId}/messages/{messageId}` unless `/conversations/{conversationId}/members/{request.auth.uid}` exists.
3. **Sender Integrity & Temporal Integrity**: A message cannot be created with a `senderId` different from `request.auth.uid`, nor with client-forged `createdAt`/`updatedAt` timestamps (`== request.time` enforced).
4. **Terminal State Locking**: Once a message is soft-deleted (`deleted == true`), no further edits or updates are permitted.
5. **Atomicity**: Creating a conversation requires creating the creator's membership record in `/conversations/{conversationId}/members/{request.auth.uid}` in the same batch (`existsAfter`).
6. **Handle Uniqueness**: Reserving a handle in `/handles/{handle}` requires `uid == request.auth.uid` and only allows deletion by the handle's owner.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Identity Spoofing on Message Create**: User B sends `{ senderId: "userA", text: "Hi" }` to `/conversations/c1/messages/m1` -> `PERMISSION_DENIED`.
2. **Ghost Field Injection (Shadow Update)**: User A sends `{ ..., isVerified: true }` on `/directory/userA` -> `PERMISSION_DENIED`.
3. **PII Blanket Read**: User B attempts `getDoc('/users/userA/private/info')` -> `PERMISSION_DENIED`.
4. **Unauthorized Conversation Read**: User C (non-member) attempts `list` on `/conversations/c1/messages` -> `PERMISSION_DENIED`.
5. **Client-Forged Timestamp**: User A creates a message with `createdAt: new Date('2020-01-01')` -> `PERMISSION_DENIED`.
6. **Post-Delete Mutation (Terminal State Breach)**: User A attempts to edit `text` on a message where `existing.deleted == true` -> `PERMISSION_DENIED`.
7. **ID Poisoning**: User A writes to `/conversations/bad!id$with*spaces/messages/m1` or an ID > 128 chars -> `PERMISSION_DENIED`.
8. **Value Poisoning / Size Exhaustion**: User A sends a 5,000-character message (`maxLength: 2000`) -> `PERMISSION_DENIED`.
9. **Unauthorized Handle Hijack**: User B attempts to overwrite or delete `/handles/amankumar` owned by User A -> `PERMISSION_DENIED`.
10. **Non-Admin Group Rename**: Regular member attempts to update `title` on a group `/conversations/g1` -> `PERMISSION_DENIED`.
11. **Unverified Email Write**: Authenticated user with `email_verified: false` attempts to send a message -> `PERMISSION_DENIED`.
12. **Blanket Conversation Scrape**: User A attempts `list` on `/conversations` -> `PERMISSION_DENIED`.
