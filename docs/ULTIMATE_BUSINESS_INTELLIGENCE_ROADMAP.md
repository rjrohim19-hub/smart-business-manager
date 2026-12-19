# Ultimate Business Intelligence Platform — Delivery Roadmap

**Status:** Approved feature scope; implementation is staged and not production-ready.
**Working branch:** `feature/business-intelligence-ultimate`
**Product:** Smart Business Manager
**Business context:** Rubaiya Garments

## Product promise

Evolve Smart Business Manager from an order and accounts manager into a decision-support platform. The system must explain its calculations, use verified business records, show uncertainty, and never silently change financial or customer records.

## Non-negotiable boundaries

- Preserve all existing orders, payments, customer balances, authentication, and working screens.
- Do not add inventory or stock quantity tracking.
- Do not silently migrate or rewrite legacy records.
- No external AI/search provider is required for the first implementation. Prefer deterministic, explainable local calculations over invented AI answers.
- No customer messages, courier bookings, payments, or financial mutations without an explicit user action and confirmation.
- Treat customer data as private. Use only the signed-in business owner's authorized data.
- Keep the existing seller storefront separate; integrate only through a documented authenticated API.
- Support mobile-first layouts and the current free Firebase Spark constraints where practical.

## Complete requested feature scope

### A. Business intelligence and financial insight
1. Business Digital Twin — scenario model of revenue, costs, delivery outcomes and cash position.
2. Profit Leak Detector — identify duplicate costs, inconsistent paid/due values, unexplained margin changes and return-cost anomalies.
3. What-if Business Simulator — test price, discount, delivery subsidy, order-volume and cost scenarios without changing live records.
4. Business Health Score — transparent 0–100 score with visible sub-scores, data coverage and reasons.
5. Automatic Business Auditor — read-only checks for duplicates, missing fields, inconsistent totals, payment mismatches and unusual values.
6. Sales Forecasting — baseline forecasts with sample size, assumptions and uncertainty ranges.
7. Opportunity Radar — surface explainable growth opportunities from historical orders.
8. Crisis Early Warning — flag sustained drops, unusual return rates, rising due balances or courier deterioration.
9. Smart Pricing Lab — compare price/discount scenarios against recorded costs and delivery assumptions.
10. Customer Lifetime Value — estimate historical customer value from completed, paid orders.
11. Growth Missions — actionable weekly goals with measurable completion criteria.
12. Business Memory — searchable log of owner-approved decisions, assumptions and measured outcomes.

### B. Customer intelligence
13. Customer 360 profile — contact/address, order history, payment ledger, due balance, notes and follow-up history.
14. Customer Behavior Intelligence — repeat-purchase, inactive, high-return and high-value segments.
15. Consent-aware due reminder drafts — manual review and copy/share only; no automatic WhatsApp/SMS sending.
16. Repeat Order — create a new order from a prior order while requiring confirmation of current price, size, color and address.

### C. Order and delivery operations
17. Order lifecycle timeline — append-only events for creation, status, payment, courier, return and notes.
18. Courier Risk Analyzer — compare delivery success, returns, delivery time and recorded charges by provider/area when enough data exists.
19. Courier performance dashboard — separate recorded facts from estimates; no fabricated live tracking.
20. Delivery exception alerts — identify stalled or inconsistent order states for review.

### D. Command centre and notifications
21. Business Command Center — natural-language-like search over known local business metrics and shortcuts to relevant pages; no hallucinated answers.
22. Smart Notification Center — explainable alerts for orders, payments, due balances, target progress and audit findings.
23. Permission-aware Action Engine — safe navigation and draft creation; financial or external actions require confirmation.
24. Business health and risk overview on the dashboard.

## Data and calculation rules

- Revenue, collected cash, receivables, accounting profit and cashflow are separate measures and must never be conflated.
- Preserve the existing rule: recognized order profit is zero until a delivered order is fully paid; returned-order loss follows the recorded return condition and courier/return costs.
- Exclude returned, cancelled, pending or unpaid orders from completed-paid customer value unless a metric explicitly says otherwise.
- Forecasts and scores must show sample size, date window, calculation method and a low-confidence state when data is insufficient.
- Detect anomalies for review; never auto-correct financial records.
- Use idempotent event IDs and append-only audit/timeline records for future persisted events.
- Do not assume all historical orders have a tenant/businessId. Legacy UID-scoped data needs a reviewed compatibility adapter before any tenant migration.

## Existing source assets to reuse

The repository already contains isolated domain helpers (not yet live UI/Firebase integrations) under:
- `manager/modules/customers/`
- `manager/modules/finance/`
- `manager/modules/targets/`
- `manager/modules/reminders/`
- `manager/modules/orders/`
- `manager/modules/courier/`
- `manager/modules/notifications/`
- `manager/modules/purchases/`
- `manager/modules/hr/`

These modules must be reviewed and tested before integration. Their presence does not mean the corresponding feature is already available in the app.

## Implementation sequence

### Phase 0 — safety and source audit
- Confirm current main source and working branch.
- Reconcile the recent dashboard markup fix with current main before integration.
- Run syntax checks and existing tests; establish baseline screenshots and data backups.
- Confirm Vercel preview mapping, Firebase project, live rules and API origin without changing production.

### Phase 1 — read-only intelligence foundation
- Add a dedicated Business Intelligence workspace.
- Build normalized read-only selectors for existing orders, payment ledger and cashbook.
- Implement Business Health Score, Automatic Business Auditor, Profit Leak Detector and transparent metrics.
- Add What-if Simulator and Business Digital Twin with isolated, non-persistent scenario state.
- Add unit tests for all calculations and the existing profit recognition rules.

### Phase 2 — customer and order intelligence
- Connect Customer 360, customer segmentation, repeat order draft and order timeline.
- Add manual due-reminder drafts with consent/cooldown safeguards.
- Add audit and timeline persistence only after data access and security review.

### Phase 3 — courier and operating insight
- Add courier performance and risk analysis based only on recorded data.
- Add delivery exception alerts and Smart Notification Center.
- Keep real-time courier tracking out unless a verified provider API is configured.

### Phase 4 — growth and prediction
- Add targets, sales forecasts, opportunity radar, crisis early warning, pricing lab, customer lifetime value, growth missions and Business Memory.
- Clearly label estimates and low-confidence results.

### Phase 5 — command centre and controlled actions
- Add Business Command Center with a strict allowlist of metrics and navigation actions.
- Add permission-aware drafts and confirmation gates.
- No autonomous payment, message sending, courier booking, deletion or financial edits.

## Current branch implementation status

The following is implemented on `feature/business-intelligence-ultimate` and remains preview-only:

- Read-only Business Intelligence workspace with health score, profit/due/return summaries, audit checks, customer behavior summaries, forecasting caveats, lifetime-value estimates, opportunity/risk signals, growth suggestions and pricing summaries.
- Courier analysis now excludes orders with no recorded courier, separates delivered/returned/pending counts, and marks small outcome samples.
- Delivery exception review flags pending orders older than seven days, courier-assigned pending orders without a tracking number, and pending orders with missing/invalid dates. These are review prompts, not live courier tracking.
- Read-only order timeline view reconstructs available creation, status-history and payment-ledger entries from existing order records. It does not claim to persist a new append-only event log; legacy gaps remain visible.
- Customer profile UI now mirrors owner profile fields (name, phone, address, notes and tags) to `customerProfiles/{uid}/items`, a dedicated Admin-only Firestore path, while retaining local-first behavior. On login, the app reads both the new private path and legacy `businessData/{uid}/customerProfiles`, merges by `updatedAt`, writes profiles to the private path, and deletes legacy documents only after all copies succeed. This migration path is implemented but still requires emulator/runtime verification. Full normalized Customer 360 ledger integration and cross-device/browser runtime verification remain outstanding.
- Security review remediation staged on the feature branch: the recursive team-wide `businessData/{document=**}` grant has been removed. Legacy `businessData/{uid}/customerProfiles/{profileId}` and `businessData/{uid}/backups/{backupId}` are now explicitly restricted to the owning Admin; unrelated paths default to deny. Emulator tests now cover Admin access and Staff/customer/anonymous denial for legacy profiles, plus Admin-only backup access. These revised rules still require CI and live Firebase deployment verification before production. The application migration continues to copy legacy profiles to `customerProfiles/{uid}/items` and delete legacy docs only after successful copies; malformed records are preserved for Admin review.
- The existing `adminNotifications/{uid}/items` inbox now opens in an in-app modal, displays the latest 20 records, and allows marking individual items read using the existing restricted `read`-only Firestore update. This surfaces existing server-created notifications; automatic generation of all planned business/payment/due/audit event types is still outstanding.

Not yet release-complete: authenticated timeline persistence, full Customer 360 ledger integration, automatic notification generation beyond new storefront orders, verified courier lifecycle/API integration, business memory and command-center actions, end-to-end browser regression testing, and verification of Admin-only customer profile rules and safe legacy migration, full Customer 360 ledger integration.

## Required release gates

Before merging or deploying any phase:
1. Existing order, customer, payment, profit, return and report behavior passes regression tests.
2. New domain functions have unit tests, including malformed and boundary inputs.
3. Firestore rules and API authorization are reviewed; cross-user access is denied.
4. No secrets or customer contact details are written to public logs or source.
5. Mobile and desktop previews are checked.
6. Backup and restore are confirmed before any data migration.
7. The exact preview commit and deployment target are verified.
8. Production release is a separate, explicit decision.

## Completion tracking

A feature is only marked complete when its UI, data source, permissions, tests and user-visible behavior are implemented and verified. A design document or isolated helper alone is not completion.
