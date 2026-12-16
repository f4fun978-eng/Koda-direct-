# KOVA Direct — Firestore Security Specification

## 1. Data Invariants
1. **Catalog Integrity (`/products/{productId}`)**: Only verified store administrators may create, edit, or remove product records. Public shoppers may list only active products (`resource.data.isActive == true`). Every product must enforce `nonReturnable == true`, valid category enum, positive price, non-negative integer stock, and server timestamps.
2. **Order Ownership & PII Isolation (`/orders/{orderId}`)**: Orders contain buyer PII (`customerName`, `customerEmail`, `customerPhone`, `shippingAddress`, `postalCode`). Only the authenticated owner (`resource.data.userId == request.auth.uid`) or a verified admin may `get` or `list` an order.
3. **Final-Sale Enforcement & State Locking**: Every created order must start with `status == 'confirmed'` and `acceptedFinalSale == true`. Buyers may only cancel a `confirmed` order via an explicit action changing only `['status', 'updatedAt']`; once an order reaches terminal state (`delivered` or `cancelled`), non-admin updates are permanently rejected.
4. **Privilege Escalation Prevention (`/users/{userId}`, `/admins/{adminId}`)**: Users may create their own profile only with `role == 'customer'` and may never mutate `role` or `uid`. Client writes to `/admins` are unconditionally denied.
5. **Temporal Integrity & Bounded Arrays**: All `createdAt` and `updatedAt` fields must equal `request.time`. `itemSummaries` is bounded to 1–30 string entries.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Shadow Field Injection on Product Create**: Admin/user sends extra field `featuredBoost: true` -> Rejected by `hasOnly(...)`.
2. **Unauthorized Product Price Tampering**: Non-admin authenticated user attempts to update `/products/sku-1` price to `0.01` -> Rejected by `isAdmin()`.
3. **Order Identity Spoofing**: Authenticated user `uidA` creates an order with `userId: 'uidB'` -> Rejected by `incoming().userId == request.auth.uid`.
4. **Order Status Shortcutting on Create**: Buyer creates an order with `status: 'delivered'` -> Rejected by `incoming().status == 'confirmed'`.
5. **Unaccepted Final-Sale Bypass**: Buyer creates an order with `acceptedFinalSale: false` -> Rejected by `incoming().acceptedFinalSale == true`.
6. **PII Cross-User Read Leak**: Authenticated user `uidA` attempts `get` or `list` on `uidB`'s order -> Rejected by owner/admin gate.
7. **Terminal State Resurrection**: Buyer attempts to change a `delivered` or `cancelled` order back to `confirmed` -> Rejected by terminal state lock.
8. **Value Poisoning on Allowed Update Field**: Buyer updates `status` on their own order to `'shipped'` or a 1MB string -> Rejected by `isValidOrder(incoming())` and action gate.
9. **Self-Assigned Admin Role**: User creates `/users/{uid}` with `role: 'admin'` -> Rejected by `incoming().role == 'customer'`.
10. **Role Escalation Update**: User updates `/users/{uid}` changing `role` from `'customer'` to `'admin'` -> Rejected by `affectedKeys().hasOnly(...)` and `incoming().role == existing().role`.
11. **Oversized Document ID Poisoning**: Attacker writes to `/orders/` with a 500-char or symbol-injected document ID -> Rejected by `isValidId(orderId)`.
12. **Spoofed Unverified Admin Email**: Attacker signs in with `email == 'surya0007u@gmail.com'` and `email_verified == false` -> Rejected by `request.auth.token.email_verified == true`.
