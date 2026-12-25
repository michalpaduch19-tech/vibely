# Vibely Security Specification

## 1. Data Invariants
1. **Zero Password Storage**: Passwords or credential hashes are NEVER stored in Firestore (`users` or `users/{userId}/private`). Authentication is delegated exclusively to Firebase Authentication.
2. **PII Isolation**: Email addresses and phone numbers live strictly under `users/{userId}/private/info`, accessible exclusively to the owning `userId`.
3. **Immutable Ownership & Timestamps**: `authorId`, `ownerId`, `senderId`, `reporterId`, and `createdAt` cannot be modified after creation. All `createdAt` and `updatedAt` timestamps must match `request.time`.
4. **Verified Identity**: All content writes require `isVerifiedUser()` (verified email, verified phone, or Apple Sign-In). Moderator/admin privileges strictly require `email_verified == true` and server-verified role records (`/moderators`, `/admins`).
5. **Private Resource Isolation**: `savedPosts`, `savedClips`, `userSettings`, `notifications`, `messages`, `conversations`, `reports`, `dailyVibeEntries`, `clipDrafts`, and `moderation` block cross-user reads and blanket `list` scraping.
6. **Terminal State Locking**: `followRequests` cannot transition away from `accepted` or `declined`; `reports` cannot transition away from `resolved` or `dismissed` by non-admins; `clipPollVotes` are immutable once cast.
7. **Storage Confinement**: Uploaded media in Firebase Storage (`users/{userId}/...`, `posts/{userId}/...`, `clips/{userId}/...`) enforces owner UID path matching, strict MIME type allowlists (`image/*`, `video/*`), and file size caps.
9. **VibeMoments Audience & Expiry Integrity**: `moments` with `visibility == 'selected'` are readable exclusively by the author, moderators, and UIDs listed in `audienceUids`. Duration-limited moments enforce bounded future `expiresAt <= request.time + 49h` at creation and deny expired `get` access to non-owners.

## 2. The Adversarial Payloads (Expected: PERMISSION_DENIED)
1. **Password Leak in User Profile (`users/{uid}`)**: `{ "uid": "u1", "displayName": "Alice", "handle": "alice", "password": "secret" }` -> Rejected by `keys().hasOnly(...)`.
2. **Author Spoofing on Post (`posts/{id}`)**: User `u1` sends `{ "authorId": "u2", "content": "Spoofed" }` -> Rejected because `authorId != request.auth.uid`.
3. **Shadow Field Injection on Update (`posts/{id}`)**: Owner sends `{ "content": "Valid", "isFeatured": true }` -> Rejected by `affectedKeys().hasOnly(...)` and `isValidPost()`.
4. **Counter Tampering on Post (`posts/{id}`)**: Non-owner or owner sends `{ "likesCount": 99999 }` -> Rejected on update (non-owner blocked; owner cannot change `likesCount`).
5. **Client Timestamp Forgery (`posts/{id}`)**: `{ "createdAt": "2020-01-01T00:00:00Z" }` -> Rejected because `createdAt != request.time`.
6. **Orphan Comment (`comments/{id}` / `clipComments/{id}`)**: `{ "postId": "nonexistent_post", "text": "Hi" }` -> Rejected by `exists(/databases/.../posts/nonexistent_post)`.
7. **Cross-User Private Bookmark Read (`savedPosts/{u2_p1}`, `savedClips/{u2_c1}`)**: User `u1` tries `get` or `list` on `u2`'s saved items -> Rejected by `resource.data.userId == request.auth.uid`.
8. **Message Eavesdropping (`messages/{id}`)**: User `u3` reads message between `u1` and `u2` -> Rejected by `senderId == uid || recipientId == uid`.
9. **Conversation Participant Injection (`conversations/{id}`)**: User `u1` creates conversation with 3 participants or omits `u1` -> Rejected by `participantIds.size() == 2 && uid in participantIds`.
10. **Non-Admin Moderation Write (`moderation/{id}`)**: Regular user `u1` tries to create a moderation ban -> Rejected by `isModerator()`.
11. **Report Scraping (`reports`)**: User `u1` tries `list` on all reports without `where('reporterId', '==', 'u1')` -> Rejected by `resource.data.reporterId == request.auth.uid || isModerator()`.
12. **ID Poisoning (`posts/{1500_char_id}`)**: Oversized or invalid path ID containing `$` or `/` -> Rejected by `isValidId()`.
13. **Disabled Clip Comments (`clipComments/{id}`)**: Writing a comment on a VibeClip where `allowComments == false` -> Rejected unless caller is the clip author.
14. **Creator Self-Vote on Clip Poll (`clipPollVotes/{pollId}_{authorId}`)**: Poll creator attempts to cast a vote on their own `clipPolls` document -> Rejected by `poll.authorId != request.auth.uid`.
15. **Duplicate or Manipulated Poll Vote (`clipPolls/{pollId}`)**: Voter attempts to cast a second vote doc or increment `totalVotes` by `> 1` -> Rejected by `{pollId}_{userId}` deterministic ID lock and atomic `counts`/`totalVotes` diff checks.
16. **Cross-User Draft Read (`clipDrafts/{draftId}`)**: User `u1` attempts to read or update User `u2`'s Studio project draft -> Rejected by `resource.data.ownerId == request.auth.uid`.
17. **Selected-Circle Moment Unauthorized Read (`moments/{momentId}`)**: Follower `u3` not listed in `audienceUids` attempts to read a `visibility: 'selected'` VibeMoment -> Rejected by `request.auth.uid in existing().audienceUids`.
18. **Backdated or Excessive Moment Expiry (`moments/{momentId}`)**: Author sends `expiresAt <= request.time` or `expiresAt > request.time + 49h` -> Rejected by temporal bounds in `moments` create rule.


