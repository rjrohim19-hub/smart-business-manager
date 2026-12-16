# Smart Business Manager — Professional Platform Roadmap

Status: Planning and technical audit in progress  
Working branch: `development/professional-platform`  
Production branch: `main` (must remain unchanged until explicit approval)

## Product vision
Build a complete, professional business-management platform that can first serve the owner's business and later support multiple independent businesses as a SaaS product.

## Non-negotiable product decisions
- Smart Business Manager and Rubaiya Garments Seller Website remain separate products/projects. Integrations must use explicit, secured APIs only.
- Do not introduce inventory or stock tracking as a required workflow.
- Preserve existing orders, customers, payment ledgers, and business records.
- Build and verify on preview/development branches first. Never merge or deploy to production without explicit approval.
- Mobile and desktop experiences must both be tested; improving one must not regress the other.
- Keep current Firebase Spark/free-tier constraints visible. No paid service or billing-triggering integration without approval.
- Never expose service-account credentials, payment secrets, customer private data, or business costs to browser clients.

## Target modules
1. Executive dashboard and business overview.
2. Sales, orders, returns, exchanges, and delivery lifecycle.
3. Customer CRM, profiles, notes, retention and customer history.
4. Accounting: income, expenses, cashbook, receivables, payables, payment ledger, cash flow, profit/loss.
5. Product catalog and pricing analytics (without stock tracking).
6. Supplier and purchase records.
7. Courier and delivery operations.
8. Staff, HR, roles, permissions and approval workflows.
9. Marketing, campaigns, discounts and order-source analytics.
10. Reports and business intelligence.
11. AI business assistant with privacy-safe, evidence-based answers.
12. Notifications, reminders and automation.
13. Invoices, receipts, quotations and PDF exports.
14. Security, audit logs and access management.
15. Settings, backup/restore, integrations and future SaaS administration.

## Delivery phases
### Phase 0 — Technical audit and safety baseline
- Map repository structure, production entry points and deployment configuration.
- Inspect authentication and authorization end-to-end, including server-side admin access.
- Inspect Firestore rules, data paths, data ownership and emulator tests.
- Map current order schema, payment ledger, customer data and reports.
- Identify all serverless/API routes, secrets expected, and external dependencies.
- Establish baseline build, lint, rules tests and mobile/desktop smoke tests.
- Produce a risk register and a phased implementation backlog.

### Phase 1 — Core foundation
- Stabilize authentication, role checks, data loading, error handling and navigation.
- Establish modular boundaries while preserving existing data and UI behavior.
- Add regression tests for existing order and customer workflows.
- Improve backup/restore and data validation.

### Phase 2 — Financial management
- Add expense categories, daily cashbook, income/expense entries, receivables/payables and financial summaries.
- Define accounting rules for refunds, returns, courier charges, discounts and partial payments before implementation.
- Reconcile financial reports against order/payment ledgers.

### Phase 3 — Operations and CRM
- Add return/exchange workflows, customer profiles/retention, supplier records, courier operations and product performance analytics.
- Keep product cost and customer data private to authorized roles.

### Phase 4 — Team and automation
- Add staff roles, fine-grained permissions, approval flows, activity audit trail and configurable reminders.
- Add automation only where actions are reversible or explicitly confirmed.

### Phase 5 — Intelligence
- Add reliable reports, campaign analytics and AI summaries grounded only in authorized business data.
- AI must not invent figures or make financial changes.

### Phase 6 — SaaS readiness
- Design tenant isolation, business onboarding, multi-branch support, subscription/billing and API integrations.
- Do not enable multi-tenant production use until isolation tests pass.

## Initial technical observations (from repository inspection)
- The manager is currently a large single-page HTML application (about 198 KB in the inspected main-branch file), with styles and scripts embedded. This increases regression risk as modules grow.
- The manager uses Firebase Authentication and Firestore.
- The inspected main-branch auth-state flow calls a server endpoint at `/api/admin-access` and rejects users unless the response says `isAdmin`. This endpoint and its token verification still need direct inspection and tests.
- The login code also contains a client-side account-registration function. Its UI exposure and whether registration is intended for admin provisioning must be verified; public self-registration must not grant manager access.
- A root `firestore.rules` draft and `firebase.json` Firestore emulator configuration are present. Rules must be tested against the real current data paths before any deployment.
- Existing rules distinguish Admin/Staff membership, admin-only data and public product catalog paths. Actual production rules and all collection paths must be reconciled before changes.
- The current repository contains Seller Website-related work. This roadmap explicitly keeps the Manager and Seller Website separate; storefront code must not be modified as part of Manager development.

## Phase 0 audit checklist
- [ ] Confirm default/production branch and Vercel project/deployment mapping.
- [ ] Inspect all repository paths and serverless API endpoints.
- [ ] Inspect `/api/admin-access` implementation and all other API authorization.
- [ ] Inspect Firebase config initialization, Auth state handling and registration UI.
- [ ] Inspect every Firestore collection/path read or written by the Manager.
- [ ] Run Firestore Rules Emulator tests and review denied/allowed cases.
- [ ] Inspect backup/export/import and data migration behavior.
- [ ] Inspect report calculations, payment ledger and return/refund handling.
- [ ] Establish automated checks and responsive smoke-test checklist.
- [ ] Publish a risk register and implementation order.

## Release gates
A phase is not complete until its tests pass, data compatibility is verified, desktop/mobile behavior is reviewed, and the preview is explicitly approved. Production deployment requires separate explicit approval.
