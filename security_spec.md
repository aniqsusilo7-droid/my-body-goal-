# Phase 0: Payload-First Security TDD Specification (`security_spec.md`)

## 1. Data Invariants
1. **UserProfile (`/userProfiles/{userId}`)**:
   - Can only be read, created, or updated by the authenticated and email-verified user whose `request.auth.uid == userId` and `incoming().ownerId == request.auth.uid`.
   - `heightCm` must be a number between 100 and 250.
   - `startWeightKg`, `currentWeightKg`, and `targetWeightKg` must be numbers between 25 and 300.
   - `updatedAt` must strictly equal server timestamp `request.time`.
2. **WeightEntry (`/weightEntries/{entryId}`)**:
   - Can only be read (`get`/`list`), created, or deleted by the authenticated owner (`ownerId == request.auth.uid`).
   - `allow list` enforces `resource.data.ownerId == request.auth.uid` so query security is never delegated to the client.
   - `dateStr` must match `^[0-9]{4}-[0-9]{2}-[0-9]{2}$` and `size() == 10`.
   - `createdAt` must strictly equal `request.time`.
3. **AiPlanRecord (`/aiPlans/{userId}`)**:
   - Can only be read, created, or updated by the authenticated and email-verified user whose `request.auth.uid == userId` and `incoming().ownerId == request.auth.uid`.
   - `updatedAt` must strictly equal `request.time`.

## 2. The "Dirty Dozen" Payloads (Designed to Break Identity, Integrity, and State)
1. **Payload 1 (Identity Spoofing on UserProfile)**: Authenticated user `uid_A` creates `/userProfiles/uid_A` with `ownerId: "uid_B"`. -> `PERMISSION_DENIED`
2. **Payload 2 (Cross-User Profile Overwrite)**: Authenticated user `uid_A` writes to `/userProfiles/uid_B`. -> `PERMISSION_DENIED`
3. **Payload 3 (Unverified Email Write)**: User with `email_verified: false` attempts to create `/weightEntries/e1`. -> `PERMISSION_DENIED`
4. **Payload 4 (Shadow Field Injection)**: User creates `/weightEntries/e1` with an extra undeclared field `isAdmin: true`. -> `PERMISSION_DENIED`
5. **Payload 5 (Forged Client Timestamp)**: User creates `/weightEntries/e1` with `createdAt` set to a past timestamp instead of `request.time`. -> `PERMISSION_DENIED`
6. **Payload 6 (Out-of-Range Weight Poisoning)**: User creates `/weightEntries/e1` with `weightKg: 9999`. -> `PERMISSION_DENIED`
7. **Payload 7 (Malformed Date String)**: User creates `/weightEntries/e1` with `dateStr: "09-12-2026"`. -> `PERMISSION_DENIED`
8. **Payload 8 (Denial-of-Wallet Oversized Note)**: User creates `/weightEntries/e1` with a 5,000-character `note`. -> `PERMISSION_DENIED`
9. **Payload 9 (Unauthorized List Scraping)**: User `uid_A` runs an unscoped `list` query on `/weightEntries` where `resource.data.ownerId == "uid_B"`. -> `PERMISSION_DENIED`
10. **Payload 10 (Immutable Owner Mutation on Update)**: User updates `/userProfiles/uid_A` attempting to change `ownerId`. -> `PERMISSION_DENIED`
11. **Payload 11 (Path ID Poisoning)**: User attempts to create `/weightEntries/invalid$id!with*spaces`. -> `PERMISSION_DENIED`
12. **Payload 12 (Invalid Fasting Protocol Enum)**: User updates `/userProfiles/uid_A` with `fastingProtocol: "99:1"`. -> `PERMISSION_DENIED`
