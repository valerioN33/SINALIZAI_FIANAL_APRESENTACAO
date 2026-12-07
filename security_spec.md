# Security Specification — SinalizAi

## 1. Data Invariants
1. **PII Isolation (`users/{userId}`)**: User documents store private PII (`email`). Only the authenticated, email-verified owner (`request.auth.uid == userId`) can `get`, `create`, or `update` their own profile. Collection `list` and `delete` are denied. `trialStartedAtMs` is immutable once recorded on `users/{userId}` so a user cannot reset the 90-day trial start date.
2. **Official 171-Neighborhood Allowlist (`neighborhoods/{neighborhoodId}` & `occurrences/{occurrenceId}`)**: Only the 171 official neighborhoods of Salvador (BA) are permitted in `/neighborhoods` and `/occurrences`. Any neighborhood outside Salvador (e.g., `Copacabana`, `Ipanema`, `Lauro de Freitas`) is strictly rejected by `isOfficialSalvadorSlug` and `isOfficialSalvadorBairro`.
3. **Ownership Integrity (`occurrences/{occurrenceId}`)**: An occurrence can only be created by an authenticated, email-verified user whose `request.auth.uid` strictly matches `request.resource.data.userId`, with `pontos` and `peso` in `{1, 2, 3}` and optional GPS coordinates (`lat`, `lng`, `gpsDistanceKm`).
4. **Controlled Community Moderation (`occurrences/{occurrenceId}` & `occurrences/{occurrenceId}/votes/{voterId}`)**: Occurrences start as `pending` (`confirmCount == 0`, `rejectCount == 0`, `confirmedAtMs == 0`, `expiresAtMs == 0`). Other authenticated users cast single per-UID votes via `votes/{voterId}` alongside bounded aggregate count updates (`+/- 1`), transitioning to `confirmed` (120-minute expiration window) at 60%+ `Sim`, or `rejected` (removed from map calculation & author score penalized) at 60%+ `Não`.
5. **Reputation Integrity (`reputations/{userId}`)**: Non-PII reputation documents store `score` bounded in `[0.0, 5.0]` and bounded per-vote deltas (`-1.0 <= delta <= 1.0`). Users with `score <= 2.0` are blocked from emitting new alerts. Collection `list` and `delete` are denied.
6. **Temporal Integrity**: `createdAt` (users/occurrences) and `updatedAt` (neighborhoods/votes/reputations) must strictly equal `request.time` (server timestamp).
7. **Path Variable Hardening**: Every single-document operation validates `isValidId(id)` (`^[a-zA-Z0-9_-]+$`, max 128 chars).

## 2. The "Dirty Dozen" Payloads (Expected: `PERMISSION_DENIED`)
1. Unauthenticated read on `/occurrences/occ1` (`request.auth == null`).
2. Unauthenticated write on `/occurrences/occ1` or `/neighborhoods/copacabana` (`request.auth == null`).
3. Creating `/neighborhoods/copacabana` or `/occurrences/occ1` with `bairro: 'Copacabana'` (outside Salvador's 171 official neighborhoods).
4. Cross-user PII read on `/users/otherUserUid` (`request.auth.uid != 'otherUserUid'`).
5. Collection list scraping on `/users` or `/reputations` (`list` is denied).
6. Identity spoofing on `/occurrences/occ1`: `userId: 'victim_uid'` when `request.auth.uid == 'attacker_uid'`.
7. Creating `/occurrences/occ1` with invalid out-of-range coordinates (`lat: 999`, `gpsDistanceKm: -5`).
8. Client-forged timestamp on `/occurrences/occ1`: `createdAt: Timestamp(2020-01-01)` instead of `request.time`.
9. Out-of-bounds weight poisoning on `/occurrences/occ1` creation: `pontos: 99` or `peso: 5`.
10. Resetting `trialStartedAtMs` or mutating immutable `email`/`createdAt` on `/users/{userId}` update.
11. Arbitrarily inflating `/reputations/{userId}` score beyond `[0.0, 5.0]` or > 1.0 per update.
12. Deleting an existing occurrence, vote, user, reputation, or neighborhood document (`delete` denied).
