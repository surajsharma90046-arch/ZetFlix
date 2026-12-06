# ZetFlix Firestore Security Specification

## 1. Data Invariants
1. Public channel documents (`/users/{userId}`) MUST NEVER store PII (`email`, passwords, or private settings) and `uid` must match `request.auth.uid` and `{userId}`.
2. Private account settings & PII (`/users/{userId}/private/account`) require parent `/users/{userId}` ownership (`get(...)`) and `request.auth.token.email_verified == true` for writes.
3. Videos (`/videos/{videoId}`) can only be created/updated/deleted by their verified `ownerId == request.auth.uid`, and `list` queries can only return `published` videos or the requester's own videos.
4. Watch history (`/users/{userId}/watchHistory/{historyId}`) is strictly owner-only, checked against parent `/users/{userId}` on single-doc operations and `existing().uid == request.auth.uid` on `list`.
5. All timestamps (`createdAt`, `updatedAt`, `watchedAt`) are enforced to equal `request.time`.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Identity Spoof on User Create**: `uid: "other_uid"` under `/users/{myUid}`.
2. **Shadow Field Injection**: Extra key `isAdmin: true` in `/users/{myUid}`.
3. **Unverified Email Write**: `request.auth.token.email_verified = false` creating `/users/{myUid}`.
4. **PII Read by Non-Owner**: User B reading `/users/userA/private/account`.
5. **Blanket User List**: Listing `/users` without `uid == request.auth.uid`.
6. **ID Poisoning**: Document ID `../../etc/passwd` or 300-char ID on `/videos/{videoId}`.
7. **Subscriber Counter Tampering**: Updating `subscriberCount: 999999` on `/users/{myUid}`.
8. **Immortal Timestamp Tampering**: Updating `createdAt` on `/videos/{videoId}` or setting `updatedAt` in the past.
9. **Private Video Scraping**: User B reading or listing `/videos` where `visibility == "private"`.
10. **Array Exhaustion**: Sending `tags` with 25 items or non-string `tags[0] = 123`.
11. **Orphaned Watch History**: Writing `/users/{myUid}/watchHistory/{h}` before `/users/{myUid}` exists.
12. **Unbounded Title / Bio DoS**: Writing a 70,000-character `bio` or 5,000-character `title`.
