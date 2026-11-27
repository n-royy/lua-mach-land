# Security Specification — Taize 3D Prayer Firestore Rules

## 1. Data Invariants
1. **PII Isolation**: `/users/{userId}` holds `email` and account role. Only the authenticated owner (`request.auth.uid == userId`) or a verified Admin may read it. Non-owners can never `get` or `list` `/users`.
2. **No Self-Assigned Admin**: Users creating `/users/{userId}` must strictly set `role == 'member'` and cannot alter `role` on update. Admin privileges are verified strictly via verified bootstrap email (`nhatnam18496@gmail.com` with `email_verified == true`) or `/admins/{uid}`.
3. **Public Character Separation**: `/characters/{userId}` holds only non-PII 3D avatar properties (`characterName`, `robeColor`, `skinTone`, `hairColor`, `hairStyle`, `posture`, `sanctuaryId`, `activeScheduleId`, `isAttending`). List queries are strictly restricted to `resource.data.isAttending == true` or admin.
4. **Admin-Only Prayer Schedules**: Only verified Admins can create, update, or delete `/schedules/{scheduleId}`. Terminal state `'ended'` cannot be modified by non-admins (and admins retain override).
5. **Immutable Audit Fields & Server Timestamps**: `createdAt` and owner `uid` / `createdBy` are immutable on updates. All `createdAt` on create and `updatedAt` on update must strictly equal `request.time`.
6. **Strict Key & Size Boundaries**: Every create checks `hasAll` + `hasOnly`, every update begins with `isValid[Entity](incoming())` and `affectedKeys().hasOnly(...)`, and every string and path ID is length-bounded.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Shadow Field Injection on User**: Creating `/users/{uid}` with an extra `isVerifiedAdmin: true` ghost field -> DENIED (`hasOnly`).
2. **Self-Assigned Admin Role**: Creating `/users/{uid}` with `role: 'admin'` as a regular user -> DENIED.
3. **Role Escalation Update**: Regular user updating `/users/{uid}` changing `role` from `'member'` to `'admin'` -> DENIED (`affectedKeys().hasOnly(['displayName', 'updatedAt'])`).
4. **PII Cross-Read**: User B reading `/users/{userA}` -> DENIED (`isOwner` / `isAdmin`).
5. **Unverified Admin Email Spoof**: Request with `email: 'nhatnam18496@gmail.com'` and `email_verified: false` writing `/schedules/s1` -> DENIED (`email_verified == true` check).
6. **Non-Admin Schedule Creation**: Regular member creating `/schedules/s1` -> DENIED (`isAdmin()`).
7. **Character Identity Spoofing**: User A creating `/characters/{userA}` with `uid: 'userB'` -> DENIED (`incoming().uid == request.auth.uid`).
8. **Resource Poisoning via Oversized ID**: Creating `/intentions/<200-char-junk>` -> DENIED (`isValidId`).
9. **Value Poisoning on Character Update**: Updating `robeColor` to a 5000-character string or non-enum value -> DENIED (`isValidCharacter`).
10. **Client-Forged Timestamp**: Creating `/intentions/i1` with client-supplied past timestamp instead of `request.time` -> DENIED (`incoming().createdAt == request.time`).
11. **Immutable Field Tampering**: Updating `/characters/{uid}` and changing `createdAt` -> DENIED (`incoming().createdAt == existing().createdAt`).
12. **Blanket List Scraping**: Listing `/characters` without matching `isAttending == true` -> DENIED (`resource.data.isAttending == true`).
