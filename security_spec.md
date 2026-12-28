# Shakti – The Sandwich Shop Security Specification

## 1. Data Invariants
1. **Menu & Categories**: Publicly readable (`get`, `list`) for QR table diners. Writes strictly require verified `isOwner()` (`email_verified == true` and bootstrapped admin `owner@example.com` or active `owner` record in `/staff/{uid}`).
2. **Dining Tables**: Publicly readable (`get`, `list`) so QR codes resolve table labels. Writes strictly require `isOwner()`.
3. **Orders**:
   - Any diner can `create` an order only if: `isValidId(orderId)`, strict key set (`hasAll` + `hasOnly`), `status == 'New'`, `items.size() >= 1 && items.size() <= 25`, `createdAt == request.time`, `updatedAt == request.time`, `totalAmount > 0 && totalAmount <= 50000`, `subtotal > 0`, `taxAmount >= 0`, and `tableId` exists in `/tables/{tableId}` (or equals `'TAKEAWAY'`).
   - Individual order tracking `get` is permitted by exact ID (`orderId`). Collection `list` is strictly limited to `isStaff()` with explicit `resource.data.isDemo is bool`.
   - Updates require `isStaff()` + `isValidOrder(incoming())` + strict status transition enforcement (`New -> Accepted -> Preparing -> Ready -> Completed`) + `affectedKeys().hasOnly(['status', 'updatedAt'])` + `updatedAt == request.time` + immutable fields unchanged.
   - `Completed` is terminal unless overridden by `isOwner()`.
   - Deletes require `isOwner()`.
4. **Staff RBAC**: Only `isOwner()` can read, create, update, or delete `/staff/{uid}` records. Users can `get` only their own `/staff/{request.auth.uid}` doc to determine role. Self-registration is forbidden.
5. **No PII Leakage**: Orders store no email, phone, or residential address. Only optional first name (`<= 40` chars) and preparation notes (`<= 240` chars).
6. **Reviews & Meta**: Publicly readable; writes strictly restricted to `isOwner()`.

## 2. The "Dirty Dozen" Attack Payloads
1. **Ghost Field Injection (Order Create)**: `{ ..., isPaid: true }` -> DENIED (`hasOnly`).
2. **Status Shortcut on Create**: `{ ..., status: 'Completed' }` -> DENIED (`status == 'New'`).
3. **Negative Price / Zero Total**: `{ ..., totalAmount: -150 }` -> DENIED (`totalAmount > 0`).
4. **Oversized Items Array**: `items` with 26 elements -> DENIED (`items.size() <= 25`).
5. **Forged Client Timestamp**: `createdAt: Timestamp(2020-01-01)` -> DENIED (`createdAt == request.time`).
6. **ID Poisoning**: Document ID > 128 chars or containing `$`/`..` -> DENIED (`isValidId`).
7. **Unverified Admin Email Spoof**: Auth token with `email: 'owner@example.com'`, `email_verified: false` -> DENIED.
8. **Customer Order List Scraping**: Unauthenticated `list /orders` -> DENIED (`isStaff()`).
9. **Kitchen Tampering Total Amount**: Staff updates `{ status: 'Accepted', totalAmount: 1 }` -> DENIED (`affectedKeys().hasOnly(['status', 'updatedAt'])`).
10. **Status Jump**: Staff updates order directly from `New` to `Completed` -> DENIED (transition guard).
11. **Terminal State Reopen by Kitchen**: Kitchen updates `Completed` order back to `New` -> DENIED (terminal lock).
12. **Self-Assigned Owner Role**: Authenticated user creates `/staff/{ownUid}` with `role: 'owner'` -> DENIED (`isOwner()`).
