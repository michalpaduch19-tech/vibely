# Security Summary

**Reviewed Files**: 45
**Issues Resolved**: 6

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Incomplete Account Deletion & Race Condition | `src/context/WorkspaceContext.tsx`, `src/components/auth/AccountDeletionModal.tsx`, `src/services/repositories/firebaseRepository.ts` | 1118 | For phone-authenticated sessions older than 4 minutes, Firestore user data was deleted before `deleteUser()` ran and failed with `auth/requires-recent-login`, leaving an orphaned Auth session without profile/settings; secondary social edges (`comments`, `follows`, `followRequests`, `blockedUsers`, `messages`) and `storagePath` media were not cleaned up, and single `writeBatch` calls did not chunk above 500 items. | High | Fixed | Added upfront `isPhoneSessionRecent` verification and SMS OTP re-authentication before deleting Firestore data; expanded `deleteUserAccountData` with 400-write chunked batches across user social edges, sent messages, and Storage attachments. |
| Missing Block Check on Public Collection Reads | `firestore.rules` | 1166 | Direct `get` reads on `/collections/{collectionId}` with `visibility == 'space'` did not verify `!isBlockedBy(existing().ownerId, request.auth.uid)`, allowing a blocked user with a direct collection ID to read collection metadata. | Medium | Fixed | Added `!isBlockedBy(existing().ownerId, request.auth.uid)` (with `isModerator()` / owner bypass) to `/collections/{collectionId}` `allow get`. |
| Verification Gate Mismatch on Storage Uploads | `storage.rules` | 9 | `storage.rules` `isVerifiedUser()` checked only `email_verified == true`, blocking verified Phone and Apple sign-in accounts from uploading avatars/media when Storage is active while Firestore rules allowed them. | Medium | Fixed | Updated `isVerifiedUser()` in `storage.rules` to match Firestore rules for verified email, `phone_number`, and `apple.com` providers. |
| Orphaned Storage Files on Failed Post/Clip Creation | `src/services/repositories/firebaseRepository.ts` | 1796 | If Firestore `setDoc`/`batch.commit` failed or was rejected after media upload in `createFirebaseVibeItem`, the uploaded file remained orphaned in Storage. | Low | Fixed | Added best-effort `deleteStorageObject(storagePath)` cleanup in the catch path whenever Firestore creation fails after an upload. |
| Prototype Stripping on Session Reload | `src/context/WorkspaceContext.tsx` | 1057 | `refreshEmailVerification` cloned the Firebase `User` instance with object spread (`{ ...updatedUser }`), stripping prototype methods such as `getIdToken` and `reload` until the next auth state event. | Medium | Fixed | Kept the genuine `FirebaseAuthUser` instance intact and used a separate React state tick (`setAuthRefreshTick`) to trigger UI re-evaluation. |
| False Handle Availability on Network Error | `src/components/profile/ProfileModals.tsx` | 131 | `EditProfileModal` set `handleStatus` to `'available'` inside `.catch()` when the username check failed, misleading users on transient errors. | Low | Fixed | Switched error fallback to `'idle'` so failed checks do not claim a username is free. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Default-Deny & PII Isolation | `firestore.rules` | Enforces global catch-all deny; isolates PII (`email`, `phoneNumber`) in owner-only `users/{userId}/private/{docId}`; requires verified identity, field allowlists, and `request.time` server timestamps across all collections. |
| Server-Verified Staff Moderation | `firestore.rules` | `isAdmin()` and `isModerator()` validate `email_verified == true` and database existence in `/admins/{uid}` or `/moderators/{uid}` rather than trusting client state or custom claims; prevents authors from modifying `moderationStatus`. |
| Bidirectional Blocking & Anti-Abuse | `firestore.rules` | `isBlockedBy` enforces two-way isolation across profiles, posts, clips, comments, follows, collections, and direct messages; `reportLocks` enforces a server-time 10-minute cooldown per target per reporter. |
| No Exposed Secrets or Raw HTML Sinks | `.env.example`, `src/` | Uses only public Firebase client config; no secret API keys, `dangerouslySetInnerHTML`, or `eval` usage in application source. |
| Transitive Dependency Audit Note | `package.json`, `bun.lock` | `bun audit` reports 2 advisories (`@grpc/grpc-js <1.13.6`, high + low) inside transitive `firebase > @firebase/firestore` Node gRPC transport; browser builds use Firestore WebChannel, and `firebase` is already on `^13.4.0`. |

## PoC Verification

### 1. Incomplete Account Deletion & Stale Phone Re-Authentication Race

#### Summary
| Field | Value |
|---|---|
| Issue Type | Partial Account Wipe / Auth Re-Authentication Ordering Bypass |
| Impact | High |
| Affected File | `src/context/WorkspaceContext.tsx:1114` |
| Test Scenario | A phone-authenticated user whose `lastSignInTime` is > 4 minutes old clicks Delete Account and enters their `@handle` without fresh SMS OTP verification. |

#### How It Was Fixed
`AccountDeletionModal` checks `isPhoneSessionRecent(firebaseUser)` when opening and requires an SMS OTP confirmation flow upfront if the session is older than 4 minutes. Inside `WorkspaceContext.deleteAccount`, a server-style guard verifies `phoneReauthConfirmed || isPhoneSessionRecent(currentUser)` before calling `deleteUserAccountData`, preventing any Firestore wipe until re-authentication succeeds.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Phone user with a 10-minute-old session opens `AccountDeletionModal` and submits the form without OTP verification. | Request reaches `AccountDeletionModal.handleConfirmDelete` (`src/components/auth/AccountDeletionModal.tsx:87`). |
| 2 | `!phoneSessionIsFresh && !phoneConfirmResult` evaluates true, sets `phoneReauthNeeded = true`, displays `authRequiresRecentLogin`, and returns early. | `deleteAccount` and `deleteUserAccountData` are never called. |
| 3 | Even if `deleteAccount(undefined, false)` is invoked directly, `WorkspaceContext.tsx:1120` checks `providerType === 'phone' && !phoneReauthConfirmed && !isPhoneSessionRecent(currentUser)` and throws `auth/requires-recent-login` prior to `deleteUserAccountData`. | **Handled Safely** |

#### Conclusion
**Fix Verified** - Stale phone sessions can no longer wipe Firestore profile/settings data before Firebase Auth's recent-login check succeeds.

### 2. Direct Collection Get Bypass by Blocked Users

#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Bidirectional Block Authorization Check |
| Impact | Medium |
| Affected File | `firestore.rules:1165` |
| Test Scenario | Blocked user `B` requests `get /collections/{collectionId}` for a public (`visibility == 'space'`) collection owned by blocker `A`. |

#### How It Was Fixed
Updated `match /collections/{collectionId}` `allow get` in `firestore.rules` so non-owner, non-moderator readers pass `!isBlockedBy(existing().ownerId, request.auth.uid)` before reading a `'space'` collection.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Blocked user `B` issues `getDoc` on `/collections/{collectionId}` belonging to `A`. | Rule evaluates `allow get` at `firestore.rules:1165`. |
| 2 | `isModerator()` is `false`, `existing().ownerId == request.auth.uid` is `false`, and `!isBlockedBy(existing().ownerId, request.auth.uid)` returns `false` because `blockedUsers/{A}_{B}` exists. | Rule returns `PERMISSION_DENIED`. |
| 3 | Firestore rejects the read before returning collection metadata or `postIds`. | **Handled Safely** |

#### Conclusion
**Fix Verified** - Blocked users can no longer read public collection documents owned by accounts that blocked them.
