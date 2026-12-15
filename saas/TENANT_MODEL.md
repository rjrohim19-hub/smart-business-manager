# Tenant and identity model

## Identifiers

- uid: Firebase Authentication user ID. Identity only; it is not a business identifier.
- businessId: server-created, immutable identifier for a tenant.
- role: membership role stored under the business, never trusted from client claims or form data.
- status: membership/business lifecycle state, checked on every protected operation.

## Firestore layout

- users/{uid}: displayName, email, createdAt, disabled
- businesses/{businessId}: name, slug, logoPath, brand, businessType, ownerUid, status, planId, createdAt, updatedAt
- businesses/{businessId}/members/{uid}: uid, role, status, permissions, joinedAt
- businesses/{businessId}/orders/{orderId}
- businesses/{businessId}/customers/{customerId}
- businesses/{businessId}/expenses/{expenseId}
- businesses/{businessId}/notes/{noteId}
- businesses/{businessId}/notifications/{notificationId}
- businesses/{businessId}/auditLogs/{eventId}

## Rules of the model

1. A user can belong to multiple businesses; active membership is checked separately for each.
2. A business has exactly one designated owner at a time. Ownership transfer is a dedicated audited operation.
3. The first owner is created atomically by a trusted backend flow; clients cannot write owner membership directly.
4. Client-selected businessId is only a requested context. Backend verifies membership and active status before accessing data.
5. Every tenant-owned document lives beneath its business path. Do not use shared top-level business data collections for tenant records.
6. Public storefront/catalog data, if required later, is exposed through a deliberately limited public projection. Never expose internal costs, margins, customer lists, or private order data.
7. Tenant deletion is a staged, reversible process with export/retention checks; no hard delete from the client.

## Branding

Brand name, logo storage path, and theme tokens are tenant configuration. Store file paths, not arbitrary executable markup or unvalidated external scripts. Validate logo MIME type and size in the upload service.

## Existing Manager as first tenant

The current Manager's existing UID-based collections are legacy data. They must not be silently reinterpreted as tenant collections. A migration maps the verified current owner/admin to a newly provisioned business, copies data to a staging target, compares counts and totals, and only then schedules a reviewed cutover.
