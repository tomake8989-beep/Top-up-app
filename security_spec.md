# Security Specification & Payload-First TDD

## 1. Data Invariants
1. **Default Deny**: All unmatched paths are denied read and write access.
2. **Owner Isolation**: Users can only read, list, create, update, or delete their own `/users/{userId}` and `/savedUids/{uidRecordId}` records.
3. **Order Integrity**: Users can only create `/orders/{orderId}` with `ownerId == request.auth.uid`, `status == 'pending'`, and server timestamps (`request.time`).
4. **No Self-Fulfillment**: Non-admin buyers cannot update an order status to `processing` or `completed`. Buyers may only cancel their own order when `existing().status == 'pending'`.
5. **Terminal State Locking**: Once an order reaches `completed` or `cancelled`, non-admins cannot modify it.
6. **Immutable Identity & Timestamps**: `ownerId`, `userId`, `orderCode`, `createdAt`, `amount`, `amountBdt`, `gameId`, `packageId`, `playerUid`, and `trxId` cannot be mutated after order creation.
7. **Admin Privilege Protection**: Clients cannot write to `/admins/{adminId}`. Admin verification requires `request.auth.token.email_verified == true` or existence in `/admins/{uid}`.

## 2. The Dirty Dozen Attack Payloads
1. Create order with `ownerId` belonging to another user -> `PERMISSION_DENIED`.
2. Create order with initial `status: "completed"` -> `PERMISSION_DENIED`.
3. Create order with forged client timestamp (`createdAt` != `request.time`) -> `PERMISSION_DENIED`.
4. Create order with extra shadow field `isVerified: true` -> `PERMISSION_DENIED`.
5. Create order with invalid negative `amount: -50` -> `PERMISSION_DENIED`.
6. Create order with oversized `playerUid` (>36 chars) or 1.5KB document ID -> `PERMISSION_DENIED`.
7. Update order as buyer changing `status` from `pending` to `completed` -> `PERMISSION_DENIED`.
8. Update order as buyer changing `amountBdt` to `1` -> `PERMISSION_DENIED`.
9. Update order that is already `completed` as non-admin -> `PERMISSION_DENIED`.
10. Read/list orders belonging to another buyer without admin privileges -> `PERMISSION_DENIED`.
11. Access admin privileges with matching email string when `email_verified: false` -> `PERMISSION_DENIED`.
12. Create or modify `/admins/{uid}` document from client SDK -> `PERMISSION_DENIED`.
