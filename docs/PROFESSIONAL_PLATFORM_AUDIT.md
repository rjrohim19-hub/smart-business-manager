# Smart Business Manager — Professional Platform Technical Audit

**Status:** Initial repository audit; planning and implementation baseline only.  
**Base:** `main` (production source snapshot).  
**Working branch:** `work/professional-platform-foundation`.  
**Release status:** Not approved for production deployment by this document.

## Product boundaries

- Smart Business Manager is the core business-management product.
- Rubaiya Garments Seller Website remains a separate product/repository and release surface. Any future connection must use a documented, authenticated API; do not combine the storefront UI and Manager into one application.
- No stock or inventory tracking module is to be introduced.
- Preserve existing orders, customer records, financial values, authentication identity, and current working screens.
- Build and verify a preview first. Production changes require completed release gates and a separately verified deployment.

## Findings confirmed from repository source

1. The Manager interface is present at `manager/index.html`; the root `index.html` is only a small entry file.
2. The Manager's current auth-state flow calls `/api/admin-access` before exposing the workspace. The API verifies the Firebase ID token and checks `teamMembers/{uid}.role === "admin"`. This is stronger than the older `docs/EXISTING_APP_AUDIT.md` description, which refers to a previous root `index.html` flow. That audit note is stale and must be reconciled before future security changes.
3. The Manager still offers a self-registration handler in its client code. Registration alone does not grant Manager access because the server-side admin check is required; nevertheless, the UI and registration policy should be reviewed to avoid confusion and unnecessary customer accounts in the admin Auth project.
4. Existing Firestore rules include role-based access for `teamMembers`, `businessData`, admin orders, notifications, product projections and private products. These rules are committed in the repository, but repository content alone does not prove they match the currently deployed Firebase rules.
5. An emulator test script exists at `scripts/test-firestore-rules.mjs`. It covers Admin, Staff, customer and anonymous access for several existing collections. Its execution status has not yet been verified in this audit.
6. The current SaaS design baseline already defines immutable `businessId`, server-verified membership, business-scoped collections, owner/admin/manager/staff roles, API contracts, security requirements and a cautious migration plan. It is a design baseline, not an implemented SaaS runtime.
7. The current root package has Firebase, Firebase Admin, Firebase Rules Unit Testing and Firebase CLI dependencies. No confirmed production-safe multi-tenant runtime, subscription billing, tenant provisioning or business-scoped API implementation was found in the reviewed files.
8. The current Firestore config points to `firestore.rules` and a local emulator. No evidence from repository files alone confirms the live Firebase project configuration, live rules, service-account permissions, Vercel environment variables or current production deployment SHA.

## Immediate risks / items to verify

- Reconcile the stale audit document with the actual Manager auth flow and endpoint.
- Verify the deployed `/api/admin-access` route, Firebase project, owner UID and `teamMembers` role in a safe, read-only way.
- Confirm the exact deployed Firestore rules before any rules change. Never overwrite live rules based only on the repository copy.
- Confirm backup and restore capability before any data migration.
- Verify the emulator test suite and add it to CI if it is not currently run.
- Inspect all business data reads/writes and local-storage fallback paths before introducing a tenant identifier.
- Confirm Vercel project/branch mapping before assuming a branch produces a preview URL.
- Keep credentials and service-account JSON out of Git and chat.

## Product module map

### Core workspace
1. Executive dashboard and configurable KPI cards.
2. Sales and order lifecycle: new order, list, confirmation, dispatch, delivery, cancellation, return and exchange.
3. Customer profiles: contacts, address book, order history, notes, follow-up and due balance.
4. Finance: income, expenses, cashbook, payment ledger, receivables/payables, profit/loss and cash flow.
5. Product and pricing catalogue: categories, variants, purchase cost, sale price, discounts and performance. **No stock quantity or inventory tracking.**
6. Supplier and purchase records.
7. Courier and delivery management.
8. Team, roles, permissions and approvals.
9. Marketing and campaign attribution.
10. Reports and business intelligence.
11. AI business assistant with permission-aware data access and usage limits.
12. Notifications, reminders and automation.
13. Invoice, receipt and document centre.
14. Security, sessions, audit history and access management.
15. Settings, export/backup, integrations and business profile.

### SaaS capabilities (later phase)
- Multi-business and multi-branch context.
- Owner-managed memberships and granular permissions.
- Tenant isolation at API and Firestore layers.
- Subscription plans, limits, onboarding and billing.
- Account export, closure and recoverable migration.
- Web and Android clients sharing one authenticated API contract.

## Recommended delivery order

### Phase 0 — Foundation and safety
- Reconcile source-of-truth docs and repository branches.
- Verify CI, emulator tests, lint/syntax checks and preview deployment mapping.
- Confirm current Firebase project/rules and backup/restore procedure without changing production.
- Add a repeatable staging configuration and release checklist.

### Phase 1 — Core Manager reliability
- Stabilize authentication and admin/team authorization.
- Normalize order/customer/payment data access without breaking legacy records.
- Add robust validation, error handling, idempotency and audit events.
- Test desktop and mobile separately.

### Phase 2 — Finance and customer operations
- Customer profiles and notes.
- Receivable/due collection ledger and reminders.
- Expense and income entries, cashbook, profit/loss and cash-flow reports.
- Preserve payment history; do not silently recalculate or overwrite historical amounts.

### Phase 3 — Operations and team
- Returns/exchanges, courier lifecycle, supplier records.
- Team roles, permissions, approvals and activity history.
- Notifications and scheduled reminders.

### Phase 4 — Intelligence
- Business reports, targets, comparisons and forecasting.
- AI assistant only after scoped access, privacy controls and a cost/usage policy are implemented.

### Phase 5 — SaaS readiness
- Tenant provisioning, membership, business switching and strict isolation.
- Migration rehearsal on a disposable copy.
- Subscription/billing and onboarding only after tenant isolation and export/closure are proven.

## Release gates

No production deployment, Firestore rules publication, production data migration, or paid service activation until:
1. Emulator and automated tests pass.
2. Security review proves cross-user and cross-tenant denial.
3. Backup is created and restore is tested.
4. Preview end-to-end tests pass for login, order creation/update, customer balances and reports.
5. Desktop and mobile checks pass.
6. The exact production diff, migration/rollback plan, and deployment target are reviewed.
7. The owner gives final approval for that specific release.

## Current completion statement

This file records an initial source audit and implementation plan. It does not claim that the listed modules have been built, that tests have passed, that Firebase production settings were inspected, or that anything has been deployed.


## Mainline verification addendum — 2026-12-16

**Audited source:** `main` at `04147a593f9751da9fd445e402201529aecdd810`.  
**GitHub Pages workflow:** run `49771487470`; both build and deploy jobs completed successfully. This verifies publication of the static `manager/` artifact only; it does not verify Firebase sign-in, API authorization, or live data operations.

### Confirmed UI and integration state

- The actual Manager workspace and its nine sidebar destinations are in `manager/index.html`: Dashboard, New Order, Orders, Customer Accounts, Smart Tools, AI Assistant, Reports, Backup, and Settings.
- The current Manager auth listener sends its Firebase ID token to the relative URL `/api/admin-access`.
- The GitHub Pages workflow publishes only the `manager/` directory. GitHub Pages is static hosting and does not execute the repository's `api/admin-access.js` serverless function. Therefore the relative API request is not a valid same-origin backend route on the GitHub Pages site. This is a confirmed architecture mismatch and a login-release blocker until a separately hosted API origin and its CORS/authorization behavior are verified.
- `api/admin-access.js` requires the Vercel environment variable `FIREBASE_SERVICE_ACCOUNT`. Repository access cannot establish whether that secret is configured in the active Vercel Production deployment. Never add the secret to Git or request it in chat.
- The Manager contains local browser storage for order fallback, theme and some Smart Tools preferences. Browser-local values are not a substitute for a verified cloud backup.
- The current visible sidebar does not yet expose dedicated Finance, Supplier/Purchase, Courier, HR, Marketing, Documents/Invoice, or Security/Permissions workspaces.

### Module implementation classification

The following files are pure domain/test helpers, not live UI or Firebase integrations: customer profile/ledger, finance transactions and cashflow, sales targets, due-reminder eligibility, order timeline, supplier/purchase, courier, HR/payroll, and dashboard notification helpers. Their source comments explicitly state that they are isolated or not wired to Firebase/UI. Treat them as prototypes/contracts until persistence, screens, access rules, and end-to-end tests are implemented.

The repository contains SaaS schema, API, tenant, security and migration documents. These are architecture specifications; no production-ready tenant provisioning, business switching, subscription billing, or proven cross-tenant isolation runtime was confirmed.

### Branch reconciliation

At audit time, `work/professional-platform-foundation` was two commits behind `main` and had no unique commits ahead. Do not use it as a release source without rebasing. The audit changes are being prepared on a fresh branch from the audited main SHA.

### Release blockers and safe next steps

1. Resolve the GitHub Pages-to-serverless API origin mismatch using an explicitly configured, separately hosted backend endpoint; add strict origin allowlisting and CORS preflight handling. Verify the actual production deployment and required environment variables without exposing secrets.
2. Run the Manager inline JavaScript syntax checker in CI alongside the isolated domain tests.
3. Run Firestore Rules Emulator tests and confirm the live deployed rules separately; do not publish repository rules blindly.
4. Verify an export and restore using a disposable copy before any schema migration.
5. Only after the above, connect one module at a time to authenticated persistence and its UI. First candidates: customer profile/notes and a separate immutable due-payment ledger; then finance cashbook. Do not rewrite historical order amounts or payment ledgers.
6. Keep production changes behind a reviewed pull request and successful preview checks. No production data migration, Firestore rules publication, or paid service activation is authorized by this audit.

**Completion status:** source-level audit and CI hardening only. No new business module is claimed as fully implemented, no live Firebase configuration was inspected, and no live login/API success is claimed.
