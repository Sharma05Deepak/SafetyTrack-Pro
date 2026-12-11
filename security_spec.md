# NTPC Barauni SafetyTrack Security Specification (Phase 0: Payload-First Security TDD)

## 1. Data Invariants
1. **Default Deny**: All unmatched paths are explicitly denied (`allow read, write: if false`).
2. **Verified Identity**: All authenticated operations require `request.auth != null` and `request.auth.token.email_verified == true`.
3. **No Self-Assigned Admin**: Users creating or updating `/users/{uid}` may never assign or escalate `role` to `"admin"`. Admin privileges derive solely from `/admins/{uid}` or the verified bootstrap admin email (`ds979896@gmail.com` with `email_verified == true`).
4. **PII Isolation**: Sensitive contact details (`email`, `phone`) live exclusively in `/users/{uid}/private/contact`, readable and writable only by `uid == request.auth.uid` or `isAdmin()`, with `allow list: if false`.
5. **Observation Location Hierarchy (`/locations/{locationId}`)**:
   - Only `isAdmin()` can create, update, or delete observation locations (`code`, `location`, `subLocation`, `unit`, `stage`, `leadSupervisor`, `referenceLat`, `referenceLng`, `isActive`, `createdAt`).
   - Verified users can read active locations (`allow list: if isVerifiedUser() && resource.data.isActive == true`).
6. **Safety Training Modules (`/training_modules/{moduleId}`)**:
   - Only `isAdmin()` can upload, edit, or delete training modules.
   - Enforces strict field allowlist, category enum, `durationMinutes` range `1..480`, `fileDataUrl` max size `450000` chars (preventing Firestore doc exhaustion), `uploadedByUid == request.auth.uid` on create, and server timestamps.
   - Verified users can read active training modules (`allow list: if isVerifiedUser() && (resource.data.isActive == true || isAdmin())`).
7. **Member Onboarding Integrity (`/users/{uid}`)**:
   - New members complete onboarding by updating their job details (`fullName`, `employeeId`, `jobTitle`, `department`, `shiftWindow`, `certificationCode`), allotted observation location (`assignedLocationId`, `assignedLocation`, `assignedSubLocation`, `assignedUnit`, `assignedStage`, `assignedSiteArea`), and `profileCompleted: true`, while `role` remains strictly immutable (`incoming().role == existing().role`).
8. **Server-Side Attendance Integrity (`/attendance/{attendanceId}`)**:
   - Attendance document IDs MUST equal `request.auth.uid + '_' + incoming().dateKey`.
   - `create` (Attendance IN) requires `status == 'on_duty'`, valid `checkIn` map, absence of `checkOut`, valid `locationId` referencing an existing `/locations/{locationId}` (or `'unassigned'` only when no locations exist is blocked — must reference an existing `/locations/{locationId}`), and `createdAt == request.time && updatedAt == request.time`.
   - `update` (Attendance OUT) enforces terminal state locking (`existing().status == 'on_duty'` -> `incoming().status == 'shift_completed'`), immutable `checkIn`/`uid`/`employeeId`/`dateKey`/`createdAt`, and `affectedKeys().hasOnly(['checkOut', 'status', 'updatedAt'])`.
9. **Daily Safety Reports Integrity (`/safety_reports/{reportId}`)**:
   - `create` enforces `uid == request.auth.uid`, `status == 'pending'`, category allowlist, valid `locationId` referencing an existing `/locations/{locationId}`, bounded string lengths, and `createdAt == request.time`.
   - `update` is restricted to `isAdmin()` with immutable `uid`, `employeeId`, `dateKey`, `createdAt`.
10. **Immutable Audit History (`/audit_logs/{logId}`)**: Append-only for verified users with `actorUid == request.auth.uid` and `createdAt == request.time`; `update` and `delete` permanently denied.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Shadow Field Injection on Training Module Upload**: Adding `isApprovedBySystem: true` to `/training_modules/{id}` -> `PERMISSION_DENIED`.
2. **Non-Admin Training Module Upload**: Steward attempting `create` on `/training_modules/{id}` -> `PERMISSION_DENIED`.
3. **Non-Admin Observation Location Create**: Steward attempting `create` on `/locations/{id}` -> `PERMISSION_DENIED`.
4. **Privilege Escalation During Member Onboarding**: Steward updating `/users/{uid}` with `profileCompleted: true, role: "admin"` -> `PERMISSION_DENIED`.
5. **Email Spoofing Admin Bypass**: Unverified token (`email_verified: false`) with email `ds979896@gmail.com` -> `PERMISSION_DENIED`.
6. **PII Cross-User Read**: Steward B attempting `get` on `/users/{stewardA}/private/contact` -> `PERMISSION_DENIED`.
7. **Duplicate Attendance IN / Wrong Doc ID**: Creating `/attendance/random-id` where ID != `{uid}_{dateKey}` -> `PERMISSION_DENIED`.
8. **Terminal State Tampering**: Steward updating an already `shift_completed` attendance document -> `PERMISSION_DENIED`.
9. **Client Timestamp Forgery**: Creating a training module or report with backdated `createdAt` -> `PERMISSION_DENIED`.
10. **Orphaned Location Reference**: Creating attendance or safety report referencing non-existent `locationId: "loc-fake"` -> `PERMISSION_DENIED`.
11. **Training File Oversize / Value Poisoning**: Uploading `fileDataUrl` > 450,000 chars or invalid category -> `PERMISSION_DENIED`.
12. **Audit Log Tampering**: Any user attempting `update` or `delete` on `/audit_logs/{logId}` -> `PERMISSION_DENIED`.
