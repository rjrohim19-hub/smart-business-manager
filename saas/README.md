# Smart Business Manager — SaaS Core

This is the isolated multi-tenant SaaS workspace at `/saas/`. It is kept separate from the legacy admin-only Manager and the public Rubaiya Garments storefront.

## Safety boundaries

- Work is isolated on `work/saas-transformation-roadmap-bn`.
- The legacy Manager, production Firestore rules and live business data are not changed by this branch.
- No stock or inventory tracking is included.
- Do not merge or deploy to production until staging configuration, tenant tests, browser/device testing and migration review are complete.
- Never commit or paste Firebase service-account JSON into source control or chat.

## Current workspace capabilities

- Firebase email/password sign-in, account registration, password reset and sign-out.
- Create a business workspace and switch between businesses linked to the signed-in account.
- Server-verified tenant membership for all business APIs.
- Dashboard summary, order list/create/status updates, customer list/create, automatic customer creation/linking when an order is booked, payment collection and payment ledger history.
- Cashbook expense entry/list for Owner/Admin.
- Reports for delivered sales, collections, current due, expenses, customer due and monthly order summaries.
- Printable order invoice from the browser (Print / Save PDF).
- JSON backup export that fetches all paginated orders, customers, authorized expenses and payment-ledger entries (up to each API's configured safety limit).
- Team member listing, adding an already-registered user by email, role changes and membership deactivation.
- Owner/Admin/Manager/Staff restrictions enforced in the API as well as the UI.
- Responsive Bangla-first layout.

## Roles

| Role | Access |
| --- | --- |
| Owner | Full business control, team access, orders, customers, payments, expenses and reports |
| Admin | Operational administration, orders, customers, payments, expenses and reports; cannot manage team membership |
| Manager | Orders, customers, payments and reports |
| Staff | Read-only order/customer view |

Team management is Owner-only for mutations. The invited person must already have a Firebase Authentication account; email invitation delivery and account provisioning are not yet implemented.

## API and data protection

- Tenant APIs verify Firebase ID tokens, active business status and active membership on every request.
- Firestore rules deny cross-tenant access and direct client writes to protected operational records.
- Payment creation uses a Firestore transaction and client idempotency key to prevent a retry from recording the same logical payment twice.
- Order totals, quantities, expense amounts and expense dates are validated server-side.
- Reports scan up to 10,000 documents per collection and expose truncation flags. Larger businesses need date-filtered pagination or aggregation before relying on the reports for formal accounting.
- The UI's JSON backup exports all paginated orders, customers, authorized expenses and payment ledger entries. Payment ledger exports are available to Owner/Admin/Manager; Staff exports omit restricted financial data. Payments recorded before the tenant-wide ledger was introduced are not automatically backfilled. There is no restore/import action yet, intentionally, until a validated rollback and duplicate-prevention flow is implemented.

## Automated checks

GitHub Actions runs:
1. JavaScript syntax checks for every file under `api/saas`.
2. Firestore Emulator tenant rules tests.
3. Reporting unit tests.
4. Inline JavaScript syntax check for `saas/index.html`.

The automated checks do not replace real browser, mobile, Firebase Auth, Firestore staging, print or restore rehearsal.

## Staging configuration

Before the workspace can operate against Firebase on a deployed preview:

1. Enable Email/Password under Firebase Authentication.
2. Add the preview hostname to Firebase Authentication authorized domains.
3. Add the Firebase Admin service-account JSON as a Vercel Environment Variable named `FIREBASE_SERVICE_ACCOUNT` for Preview only. Do not expose it as a public/client variable.
4. Confirm the Vercel project serves `/saas/index.html` and routes `/api/saas/*` to serverless functions.
5. Deploy a preview, then test registration/login, business creation/switching, tenant isolation, roles, orders, payment retry, reports, invoice printing and backup download using disposable test data.

The service-account secret and authorized-domain setup require the account owner to configure the hosting/Firebase consoles. No production deployment or live Firebase integration is claimed by this branch.

## Not yet delivered

- Email-based team invitation and new-account provisioning.
- Subscription checkout, billing, plan enforcement and platform-admin subscription console.
- Validated full backup including payment ledger, restore/import and scheduled backups.
- Supplier, courier, HR, marketing, notification/reminder and advanced accounting modules.
- Product cost, courier cost, refunds, profit accounting and period-filtered reports.
- Full browser automation, Android/iOS device testing, accessibility audit and performance/load testing.
- Migration of legacy Manager users/data. Migration must be rehearsed on a disposable copy and explicitly approved before any live cutover.

## Release gates

1. Latest CI run is green on the exact candidate commit.
2. Preview environment has required secrets and Firebase Auth domain configuration.
3. Browser/mobile end-to-end tests pass against disposable staging data.
4. Tenant isolation and role-boundary tests pass, including payment retry and membership deactivation.
5. Backup/restore and migration rehearsal pass.
6. Owner approves a separate production deployment and Firestore rules rollout.
