# Security Specification — Heart and Home Household Sync

## 1. Data Invariants
1. A `users/{userId}` document can only be read, created, updated, or deleted by the authenticated, email-verified user whose `request.auth.uid == userId`.
2. A `households/{householdId}` document cannot be listed by anyone (`allow list: if false`) and can only be read (`get`) by a current member whose document exists at `households/{householdId}/members/{request.auth.uid}`.
3. A `households/{householdId}` document can only be created when `ownerId == request.auth.uid`, with a valid `inviteCode`, valid `id == householdId`, server timestamp `createdAt == request.time`, and an owner member document created atomically in the same batch (`existsAfter`).
4. A `households/{householdId}/members/{memberUid}` document stores NO PII (no email/phone/address), only `uid`, `displayName`, `role` (`'owner' | 'member'`), `inviteCode`, and `joinedAt`.
5. A user joining a household (`role == 'member'`) must prove knowledge of the household's `inviteCode` (`incoming().inviteCode == get(household).data.inviteCode`). Role cannot be escalated or updated after creation.
6. Only the owner or the member themselves can delete a member document (owner removal or self-leave). Revoking membership immediately revokes read/write access to `households/{householdId}` and `households/{householdId}/state/current`.
7. `households/{householdId}/state/current` can only be read/written by current household members, must match the strict key allowlist, bounds all arrays, enforces `updatedBy == request.auth.uid`, and enforces `updatedAt == request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads (all MUST return PERMISSION_DENIED)
1. **Unauthenticated read**: Unauthenticated client calls `get` on `households/HH123456/state/current`.
2. **Unverified email write**: Authenticated user with `email_verified: false` tries to create `households/HH123456`.
3. **Cross-user profile read**: User A calls `get` on `users/userB`.
4. **Household enumeration**: User A calls `list` on `households`.
5. **Non-member state peek**: User B (not in members) calls `get` on `households/HH123456/state/current`.
6. **Join with wrong inviteCode**: User B tries to create `households/HH123456/members/userB` with `inviteCode: "WRONG"`.
7. **Self-assigned owner role**: User B tries to join an existing household by creating `members/userB` with `role: "owner"`.
8. **Member role escalation**: Existing member tries to `update` `members/userB` to `role: "owner"`.
9. **Shadow ghost field**: Member writes `households/HH123456/state/current` with an extra field `isAdmin: true`.
10. **Forged `updatedBy`**: Member A writes `state/current` with `updatedBy: "userB"`.
11. **Forged client timestamp**: Member A writes `state/current` with a hardcoded past `updatedAt` instead of `request.time`.
12. **ID poisoning / oversized payload**: User creates a household doc with a 200-char ID or `name` of 500 characters or `shoppingList` with 500 items.
