# BusinessFlow AI Security Specification

## 1. Data Invariants
1. **Strict Tenant Isolation**: Every document lives under `/users/{userId}/...`. Only the authenticated user whose `request.auth.uid == userId` may read or list documents; writes require `request.auth.token.email_verified == true`.
2. **Owner Field Integrity**: Every document stores `ownerId` matching `request.auth.uid` and `userId` on create, and `ownerId` is immutable on update.
3. **ID Poisoning Guard**: Every single-document `get`, `create`, `update`, and `delete` enforces `isValidId(docId)` matching `^[a-zA-Z0-9_\-]+$` and length `<= 128`.
4. **No Shadow Fields**: Every `create` checks `hasAll(required)` and `hasOnly(allowed)`. Every `update` wraps `isValid[Entity](incoming())` and checks `affectedKeys().hasOnly([...])`.
5. **Temporal Integrity**: `createdAt` must equal `request.time` on create and remain immutable on update. `updatedAt` must equal `request.time` on create and update.
6. **Master Gate for Messages**: A message under `/users/{userId}/conversations/{conversationId}/messages/{messageId}` requires the parent conversation document to exist (`exists(...)`) and `incoming().conversationId == conversationId`.
7. **Bounded Arrays**: Embedded arrays (`items`, `subtasks`, `comments`, `metrics`, `connectedIntegrations`) have strict `.size()` limits to prevent document bloat and denial-of-wallet attacks.
8. **Order Terminal State Guard**: Once an order's `fulfillmentStatus` reaches `'Cancelled'`, updates are blocked except harmless `notes` updates.

## 2. Dirty Dozen Attack Payloads (All Must Return `PERMISSION_DENIED`)
1. **Cross-Tenant Read**: User B executes `get('/users/userA/customers/cust1')`.
2. **Cross-Tenant List**: User B executes `list('/users/userA/orders')`.
3. **Owner Spoofing**: User A creates `/users/userA/customers/c1` with `{ ownerId: 'userB', ... }`.
4. **Unverified Write**: User A with `email_verified: false` creates `/users/userA/tasks/t1`.
5. **Shadow Field Injection**: User A creates a customer containing an undeclared `{ isAdmin: true }`.
6. **ID Poisoning**: User A creates `/users/userA/tasks/` with a 500-char ID or `bad$id!`.
7. **Timestamp Forgery**: User A creates an order with client timestamp `createdAt: '2020-01-01T00:00:00Z'` instead of `serverTimestamp()`.
8. **Immutable Field Tamper**: User A updates a task changing `ownerId` or `createdAt`.
9. **Value Poisoning**: User A updates an order setting `total: -500` or `fulfillmentStatus: 'Hacked'`.
10. **Orphaned Message**: User A creates `/users/userA/conversations/missingConv/messages/m1`.
11. **Oversized Array Attack**: User A creates a task with 100 subtasks (exceeds max 25).
12. **Blanket Unauthenticated Access**: Unauthenticated caller reads `/users/userA` or lists `/users`.
