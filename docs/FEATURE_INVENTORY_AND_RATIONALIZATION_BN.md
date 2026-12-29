# Smart Business Manager — Feature Inventory & Rationalization (বাংলা)

**Audit snapshot:** `main` at `ca560711da3f541a2ccff3cdc94ae535af29a8d9`  
**Working branch:** `work/saas-transformation-roadmap-bn`  
**Status:** Source-level inventory; not a runtime or user-analytics report.  
**Safety:** No production code, Firebase data, Firestore rules, or deployment settings changed.

## 1. Confirmed current structure

- Main Manager UI: `manager/index.html` (453,876 characters at audit time).
- 14 page sections found: `dashboard`, `neworder`, `orders`, `customers`, `growthhub`, `aibrain`, `reports`, `backup`, `settings`, `invoicepage`, `cashbook`, `businesssuite`, `smarttools`, `sbmIntelligencePage`.
- 125 inline `onclick` handlers were found. This is a source count, not proof that all handlers work.
- Existing Firestore collections/rules include `teamMembers`, `businessData`, `users/{uid}/orders`, `customerProfiles`, `adminNotifications`, `storeOrders`, `publicProducts` and `internalProducts` (exact access varies by rule).
- `/api/admin-access` verifies a Firebase ID token and checks `teamMembers/{uid}.role === "admin"`.
- A Firestore emulator test file exists at `scripts/test-firestore-rules.mjs`; its execution result is not confirmed by this inventory.
- `package.json` contains Firebase / Firebase Admin / rules-testing / Firebase CLI dependencies but no npm test script.
- SaaS design documents already exist under `saas/`: schema, tenant model, security plan, migration plan and API contract. They are design documents, not an implemented multi-tenant service.
- The push workflow for the audited main commit reports GitHub Pages deployment success. This does not prove Firebase or Vercel runtime correctness.

## 2. Preliminary feature classification

| Current area | Classification | Decision / evidence required |
|---|---|---|
| Dashboard | KEEP (P0) | Keep sales, collected, due and profit figures only when their calculation and source are verified. |
| New Order + Order List | KEEP (P0) | Core order lifecycle; test create/edit/status/return/payment and duplicate prevention. |
| Customer Accounts | KEEP (P0) | Core customer history and receivable ledger; reconcile against orders and payments. |
| Cashbook | KEEP (P0) | Preserve income, expense, investment and purchase distinctions; test profit/cashflow separately. |
| Reports | KEEP (P0) | Retain only reports with traceable data and tested formulas. |
| Invoice | KEEP (P0) | Preserve invoice IDs and customer-facing receipt workflow; test print/export. |
| Backup & Restore | KEEP (P0) | Mandatory safety feature; restore must be tested on disposable data before any migration. |
| Settings / Auth / Roles | KEEP (P0) | Security-critical; no cleanup until auth and permission tests pass. |
| AI Assistant + Business Intelligence + Smart Tools | MERGE candidate | Evaluate overlap; target one explainable Business Intelligence & Assistant workspace. Do not delete handlers or data until dependencies are mapped. |
| Growth Hub + sales targets | MERGE candidate | Consolidate growth targets and actionable performance insights into Dashboard. |
| Notifications + reminders | MERGE candidate | One Notification Center, preserving due/order events and read state. |
| Business Suite | REVIEW / HIDE unused entries only | Identify which modules have real UI, persistence and authorization; keep incomplete prototypes out of primary navigation. |
| Supplier / purchase / courier / HR helpers | BUILD or HIDE prototype | Promote only when a complete user workflow, persistence, rules and tests exist. |
| Static/demo metrics and duplicate shortcuts | RETIRE candidate | Remove from navigation only after usage, references and data impact are checked. Never delete stored records as part of UI cleanup. |

**Important:** The source cannot reveal which features the user actually uses. Do not call a feature “unused” without usage evidence or owner confirmation. First-pass cleanup means simplifying navigation and grouping tools, not deleting code or records.

## 3. SaaS readiness gaps confirmed from repository

1. Existing Manager authorization is admin-account based (`teamMembers/{uid}`), not tenant-membership based.
2. Current Firestore rules are written for legacy user/admin paths. They are not yet the tenant-scoped rules described in `saas/SECURITY_PLAN.md`.
3. SaaS schema and API contract describe `businesses/{businessId}` and membership checks, but this inventory found no evidence that the tenant provisioning routes are implemented.
4. No subscription billing or plan enforcement was confirmed in the reviewed Manager entry file and design baseline.
5. The current UID-scoped data must not be assumed to belong to a tenant until ownership is verified and migration is rehearsed.

## 4. First execution backlog

### Sprint A — Core reliability (do before feature removal)
- [x] Add repeatable `npm run test:rules` command to run the existing Firestore rules suite inside the local emulator. Execution still requires a Node environment with dependencies and emulator runtime; this command has not been run in this session.\n- [ ] Add/execute repeatable syntax and API authorization tests.
- [ ] Verify current login/admin access flow and error states.
- [ ] Test order create/edit/status/return and customer-history consistency using disposable test data.
- [ ] Test payment, due, expense, purchase and profit calculations with known expected values.
- [ ] Test backup creation and restore/rollback on a disposable copy.
- [ ] Record mobile and desktop runtime findings with screenshots and exact build SHA.

### Sprint B — Feature cleanup
- [ ] Map each navigation item to its page, handlers, data reads/writes and dependencies.
- [ ] Merge AI / Intelligence / Smart Tools navigation into one workspace without deleting underlying code.
- [ ] Move Growth Hub content into a coherent Dashboard section where appropriate.
- [ ] Combine notifications and reminders into one entry point.
- [ ] Hide incomplete or duplicate entries only after dependency review.
- [ ] Re-run regression tests after each change.

### Sprint C — SaaS staging foundation
- [ ] Create/verify a separate staging Firebase project; never experiment against production.
- [ ] Implement server-side business creation and immutable businessId.
- [ ] Implement active membership + role checks on every protected API.
- [ ] Add default-deny tenant-scoped rules and cross-tenant read/write emulator tests.
- [ ] Rehearse data export, migration reconciliation and rollback with disposable data.
- [ ] Obtain explicit owner approval before any production migration or billing activation.

## 5. Release gates

- No destructive removal of features or data in this audit.
- No live Firestore rules or production data changes.
- No claim of SaaS readiness until cross-tenant isolation, backend authorization, backup/restore and migration rehearsal pass.
- No production deployment from this working branch without preview review and explicit approval.
