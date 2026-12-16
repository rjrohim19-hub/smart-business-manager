# Tenant and identity model

## Identifiers
- uid: Firebase Authentication user ID; identity only, never a business identifier.
- businessId: server-created immutable tenant identifier.
- role and status: trusted membership fields checked on every protected operation.

## Firestore layout
- users/{uid}: minimal identity/profile metadata.
- businesses/{businessId}: name, slug, branding, type, ownerUid, status, planId and timestamps.
- businesses/{businessId}/members/{uid}: uid, role, status, permissions and joinedAt.
- businesses/{businessId}/orders/{orderId}
- businesses/{businessId}/customers/{customerId}
- businesses/{businessId}/expenses/{expenseId}
- businesses/{businessId}/notes/{noteId}
- businesses/{businessId}/notifications/{notificationId}
- businesses/{businessId}/auditLogs/{eventId}

## Rules
1. A user may belong to multiple businesses; membership is checked separately for each.
2. A business has one designated owner at a time. Ownership transfer is a dedicated audited operation.
3. The first owner is created atomically by a trusted backend flow.
4. A client-selected businessId is requested context only; backend verifies active membership and business status.
5. Tenant-owned records live beneath their business path.
6. Public catalog projections never expose internal costs, margins, customers or private orders.
7. Business closure is staged with export/retention checks, never a client-side hard delete.

## Existing Manager as first tenant
Existing UID-scoped collections are legacy data. Do not reinterpret them as tenant data. Migration requires verified ownership, backup, staging copy, count/financial reconciliation, rollback rehearsal and separate approval.
