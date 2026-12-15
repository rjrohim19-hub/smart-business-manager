# Smart Business Manager — SaaS Core

This directory is the isolated foundation for the future multi-tenant SaaS platform.

## Non-negotiable boundaries

- This branch is based on the existing production main branch.
- No production files, Firebase project settings, Firestore rules, hosting workflows, or Android build configuration are changed by this foundation.
- Do not merge this branch into main or deploy it until tenant-isolation tests, migration rehearsal, and owner review are complete.
- The existing Manager remains the first planned tenant, but it is not migrated by this work.
- The separate Rubaiya Garments storefront/repository must remain independent.

## Architecture

- One authenticated user may belong to one or more businesses.
- Every business-owned record is scoped by an immutable businessId.
- Membership and role are checked on the server; a client-provided business ID is never sufficient authorization.
- Web and Android clients use the same authenticated backend contract.
- Tenant data is isolated at the database security-rule layer and again in trusted backend code.
- Super-admin operations are separate from business-owner operations and must be explicitly audited.

## Initial roles

- owner: full control of one business and its membership.
- admin: operational administration, subject to owner-only billing/ownership restrictions.
- manager: orders, customers, and operational reports.
- staff: only explicitly granted operational actions.
- platform_admin: platform operations; no routine access to tenant business content.

## Planned data layout

- users/{uid}
- businesses/{businessId}
- businesses/{businessId}/members/{uid}
- businesses/{businessId}/orders/{orderId}
- businesses/{businessId}/customers/{customerId}
- businesses/{businessId}/expenses/{expenseId}
- businesses/{businessId}/notes/{noteId}
- businesses/{businessId}/notifications/{notificationId}
- businesses/{businessId}/auditLogs/{eventId}

The final rules and indexes must be tested against real query patterns before migration.

## Delivery gates

1. Schema and threat-model review.
2. Emulator tests proving cross-tenant reads/writes fail for every collection.
3. Backend tests proving membership, role, and tenant context are enforced.
4. Backup/export and migration rehearsal using a disposable copy.
5. Android and web integration tests.
6. Manual owner approval before any production rollout.

See TENANT_MODEL.md, SECURITY_PLAN.md, MIGRATION_PLAN.md, and API_CONTRACT.md in this directory.
