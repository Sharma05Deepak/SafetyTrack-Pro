# SafetyTrack Pro Security Specification (Phase 0: Payload-First Security TDD)

## 1. Data Invariants
1. **Default Deny**: All unmatched paths are explicitly denied (`allow read, write: if false`).
2. **Verified Identity**: All authenticated writes require `request.auth != null` and `request.auth.token.email_verified == true`.
3. **No Self-Assigned Admin**: Users registering `/users/{uid}` may only create `role: "steward"`. Admin privileges derive solely from `/admins/{uid}` or the verified bootstrap admin email (`ds979896@gmail.com` with `email_verified == true`).
4. **PII Isolation**: Sensitive contact details (`email`, `phone`) live exclusively in `/users/{uid}/private/contact`, readable and writable only by `uid == request.auth.uid` or `isAdmin()`, with `allow list: if false`.
5. **Server-Side Attendance Integrity**:
   - Attendance document IDs MUST equal `request.auth.uid + '_' + incoming().dateKey`.
   - `create` (Attendance IN) requires `status == 'on_duty'`, valid `checkIn` map (photo + foreground GPS lat/lng/accuracy), absence of `checkOut`, valid existing `projectId`, and `createdAt == request.time && updatedAt == request.time`. Because Firestore rejects duplicate `create` on the same deterministic doc ID, duplicate Attendance IN is blocked server-side.
   - `update` (Attendance OUT) requires `existing().status == 'on_duty'`, `incoming().status == 'shift_completed'`, immutable `checkIn`/`uid`/`employeeId`/`projectId`/`dateKey`/`createdAt`, `affectedKeys().hasOnly(['checkOut', 'status', 'updatedAt'])`, and `updatedAt == request.time`. Terminal state locking prevents any steward modification once `existing().status == 'shift_completed'`.
6. **Daily Safety Reports Integrity**:
   - `create` enforces `uid == request.auth.uid`, `status == 'pending'`, category in the exact 10-item allowlist, existing `projectId`, bounded lengths (`description` 10..2000, `correctiveAction` 5..2000, `photoUrl` <= 45000), and `createdAt == request.time`.
   - `update` is restricted to `isAdmin()` modifying only `['status', 'reviewedBy', 'updatedAt']` with immutable `uid`, `projectId`, and `createdAt`.
7. **Immutable Audit History**: `/audit_logs/{logId}` allows verified `create` where `actorUid == request.auth.uid` and `createdAt == request.time`, and permanently denies `update` and `delete`.
8. **Query Enforcer**: Every `allow list` validates `resource.data` (`resource.data.uid == request.auth.uid`, `resource.data.actorUid == request.auth.uid`, or `resource.data.isActive == true`) or `isAdmin()`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Shadow Field Injection on Attendance IN**: Adding `isVerifiedByAdmin: true` to `/attendance/{id}` create payload -> `PERMISSION_DENIED` (`hasOnly` blocks unknown keys).
2. **Privilege Escalation on Profile Create**: Steward creating `/users/{uid}` with `role: "admin"` -> `PERMISSION_DENIED`.
3. **Email Spoofing Admin Bypass**: Unverified token (`email_verified: false`) with email `ds979896@gmail.com` attempting admin read/write -> `PERMISSION_DENIED`.
4. **PII Cross-User Read**: Steward B attempting `get` on `/users/{stewardA}/private/contact` -> `PERMISSION_DENIED`.
5. **Duplicate Attendance IN / Wrong Doc ID**: Creating `/attendance/random-id` where ID != `{uid}_{dateKey}` -> `PERMISSION_DENIED`.
6. **State Shortcutting Attendance OUT on Create**: Creating `/attendance/{uid}_{dateKey}` directly with `status: "shift_completed"` -> `PERMISSION_DENIED`.
7. **Terminal State Tampering**: Steward updating an already `shift_completed` attendance document to alter `checkOut` -> `PERMISSION_DENIED`.
8. **Client Timestamp Forgery**: Creating a safety report with a backdated `createdAt` (`!= request.time`) -> `PERMISSION_DENIED`.
9. **Identity Spoofing on Safety Report**: Steward A creating a safety report with `uid: "steward-B"` -> `PERMISSION_DENIED`.
10. **Orphaned Project Reference**: Creating attendance or safety report referencing non-existent `projectId: "proj-fake"` -> `PERMISSION_DENIED` (`exists()` check).
11. **Value Poisoning & Resource Exhaustion**: Injecting an invalid category `"Custom Hack"` or a 200KB description string -> `PERMISSION_DENIED`.
12. **Audit Log Tampering**: Any user (even admin) attempting `update` or `delete` on `/audit_logs/{logId}` -> `PERMISSION_DENIED`.
