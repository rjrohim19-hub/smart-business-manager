# Smart Business Manager — SaaS Core

This directory is the isolated foundation for the future multi-tenant SaaS platform.

## Non-negotiable boundaries
- The current Manager remains the first planned business tenant, but it is not migrated by this work.
- No production Firebase project settings, Firestore rules, live data, or deployment configuration are changed.
- Rubaiya Garments Seller Website remains a separate product and release surface.
- No stock or inventory tracking module is to be introduced.
- Do not merge or deploy until tenant-isolation tests, migration rehearsal, and owner review are complete.

## Architecture
- One authenticated user may belong to one or more businesses.
- Every business-owned record is scoped by an immutable businessId.
- Membership and role are checked on the server; a client-provided business ID is never sufficient authorization.
- Web and Android clients use the same authenticated backend contract.
- Tenant data is isolated at the database security-rule layer and again in trusted backend code.
- Platform-admin operations are separate from business-owner operations and must be audited.

## Initial roles
- owner: full control of one business and its membership.
- admin: operational administration, subject to owner-only billing/ownership restrictions.
- manager: orders, customers, and operational reports.
- staff: only explicitly granted operational actions.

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

See SCHEMA.json, TENANT_MODEL.md, SECURITY_PLAN.md, MIGRATION_PLAN.md and API_CONTRACT.md.

## Delivery gates
1. Schema and threat-model review.
2. Emulator tests proving cross-tenant reads/writes fail for every collection.
3. Backend tests proving membership, role and tenant context are enforced.
4. Backup/export and migration rehearsal using a disposable copy.
5. Web and Android integration tests.
6. Explicit owner approval before production rollout.


## SaaS Workspace shell

A separate first-stage browser entry point is now available at `/saas/` (file: `saas/index.html`). It is deliberately isolated from the legacy admin-only `manager/index.html`.

Included:
- Firebase email/password sign-in, account creation, password reset, and sign-out.
- Authenticated business list via `GET /api/saas/businesses`.
- Business onboarding via `POST /api/saas/businesses`.
- Business switcher with session-scoped selection and `sbm:business-changed` event.
- Responsive Bangla-first starter UI.

### Preview deployment requirements
- Firebase Authentication Email/Password provider enabled.
- Preview hostname added to Firebase Authentication authorized domains.
- `FIREBASE_SERVICE_ACCOUNT` configured as a server environment secret (never committed).
- Hosting must serve `/saas/index.html` and route `/api/saas/businesses` to the serverless handler.

The shell is not yet a complete business app: orders, customers, payments, cashbook, reports and invoices are not connected. The selected business ID is only UI context; every future data API must independently verify membership and role. Existing users/businesses created before the membership index are not automatically migrated. No preview or production deployment/browser test is claimed.

## First operational workspace UI

The `/saas/` page now connects its selected business to the initial tenant-scoped data APIs:
- Dashboard snapshot: order count, delivered sales, collected amount, due amount, customer count and recorded expenses.
- Orders: create and list (latest 100).
- Customers: create and list (latest 100).
- Cashbook: add and list expenses for owner/admin roles.

These are the first operational screens, not a complete replacement for the legacy Manager. The UI has not been browser-tested against a deployed preview, and the new APIs have not been tested against Firebase Emulator or staging. Dashboard figures are provisional summaries based on the returned records. Do not use them as audited accounting statements.


## Reports module (working branch)

The SaaS workspace now includes a Reports tab backed by `GET /api/saas/businesses/:businessId/reports`. It shows delivered sales, collected payments, current due, recorded expenses, monthly order/collection summaries and the highest outstanding customer balances. Customer due is joined using normalized phone numbers. Returned/cancelled orders are excluded from current due and collection totals.

The report endpoint is capped at 500 recent documents per collection and exposes truncation flags. The UI labels cash collected minus expenses as cash flow, not profit. Product costs, courier costs, refunds and complete accounting treatment are not yet covered. Cursor pagination and selectable reporting periods are still outstanding.
