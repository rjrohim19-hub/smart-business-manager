# Phase 0 — Technical Audit Findings

Audit date: 2026-12-16  
Audit branch: `development/professional-platform`  
Inspected baseline: `main`  
Production files changed: No  
Seller Website files changed: No  
Firebase production configuration changed: No

## Executive summary
The current Manager has useful working foundations, but it is not yet structured like a scalable professional platform. The safest route is to stabilize and test the existing application first, then extract modules gradually without replacing the current data model in one step.

## Verified findings

### Application structure
- `manager/index.html` is approximately 198,344 characters (about 198 KB) and contains the application UI, CSS and JavaScript in one file.
- The page contains 128 HTML IDs and seven script tags. This monolithic structure raises the risk of CSS/JavaScript regressions when adding many modules.
- The current main-branch entry page redirects to `/manager/`.
- The manager includes dashboard, orders, customer accounts, reports, AI assistant, backup/export, settings, sales target, notifications, due reminders, profit/loss analysis, order timeline and customer notes UI/features.

### Authentication and authorization
- Firebase Auth state changes call `GET /api/admin-access` with a Firebase ID token.
- The server endpoint verifies the ID token with Firebase Admin SDK and checks `teamMembers/{uid}.role === "admin"`.
- The visible login gate contains email/password login and password reset; it does not expose a registration button.
- A client-side `registerApp()` function still exists in the source but is not present in the inspected login-gate markup. It should be removed or explicitly constrained during the auth hardening pass so it cannot be accidentally exposed later.
- Current server-side access is Admin-only. Firestore rules allow Admin/Staff access to `businessData`, but the Manager's current admin gate does not grant Staff access. This role policy needs an explicit product decision before HR/team modules are built.

### Data and synchronization
- Manager order data is cached in browser localStorage under `sbm_glass_orders_v1`.
- Cloud orders are read/written under `users/{currentUser.uid}/orders`.
- Cloud synchronization includes deletion-marker documents. The code comments explicitly avoid deleting cloud records merely because local data is missing.
- The sync path writes orders in batches of up to 400. This needs stress/regression testing and safer reconciliation before multi-user or multi-business support.
- Customer totals and due balances are derived from order records. Financial features must preserve a single source of truth and reconcile payment ledger entries, refunds, returns and partial payments.

### Notifications and storefront boundary
- The Manager listens to `adminNotifications/{uid}/items` for unread notices.
- There are Seller Website-related APIs and collections in the repository. They must remain outside Manager UI development. Any future connection must be through explicitly authenticated, narrowly scoped APIs.
- The user-facing requirement is separate Manager and Seller Website projects; no storefront UI or routes should be redesigned as part of this roadmap.

### Firestore rules and tests
- Root `firestore.rules` uses role helpers for Admin/Staff and separate rules for Manager orders, notifications, products and storefront order documents.
- `firebase.json` points to `firestore.rules` and configures a Firestore emulator on localhost port 8080.
- `scripts/test-firestore-rules.mjs` exists and covers Admin, Staff, ordinary customer and anonymous access, Manager order isolation, notification access, product visibility and private product costs.
- The test script was inspected but was not executed in this environment. No claim is made that the rules tests currently pass.
- The rules file is a repository draft. It must not be deployed to the live Firebase project until compared with the actual live rules and tested against the real schema.

### Server-side admin endpoint
- `api/admin-access.js` requires `FIREBASE_SERVICE_ACCOUNT`, verifies the Firebase ID token and checks the Admin membership document.
- It returns no-store responses and rejects non-GET methods.
- Endpoint behavior still needs automated tests for missing token, invalid token, non-admin, missing membership, missing service-account configuration and successful admin access.

## Risks and recommended actions

| Priority | Risk | Recommended action |
|---|---|---|
| Critical | Live Firestore rules may differ from repository draft | Export/review live rules before any rule change |
| High | Large monolithic Manager page | Gradually modularize with regression tests; do not rewrite all at once |
| High | Auth and Staff policy is not yet a complete role model | Define roles and enforce them server-side and in Firestore |
| High | Local cache + cloud sync + deletion markers can create reconciliation edge cases | Add tests for offline edits, stale browser, duplicate IDs and restore |
| High | Financial calculations are spread across order records | Define accounting rules and centralize calculation functions before new finance modules |
| Medium | AI depends on Firebase AI Logic/App Check setup | Keep AI optional; validate data access and provide local analytics fallback |
| Medium | Test suite exists but has not been run in this audit | Run emulator suite in CI and preview before each rules change |
| Medium | External API/service account setup is environment-dependent | Validate Preview configuration without exposing secrets |

## Phase 0 next steps
1. Map every Manager page section, action and JavaScript function to its data dependencies.
2. Map every Firestore read/write path, including dynamic paths and legacy local-only data.
3. Inspect backup/export/import behavior and verify restore safety with a disposable test dataset.
4. Inventory API routes and verify authorization on every route.
5. Run the Firestore Rules Emulator suite in CI; add missing cases if required.
6. Establish baseline smoke tests for login, dashboard, order create/edit/delete, customer accounts, reports, backup/restore and mobile/desktop navigation.
7. Produce the data dictionary and financial calculation specification.
8. Only then begin Phase 1 implementation in small, reviewable commits.

## Explicitly not done
- No production deployment or merge.
- No live Firestore rules update.
- No migration or deletion of existing customer/order data.
- No changes to Seller Website pages or APIs.
- No new inventory/stock tracking.
- No claim that automated tests or mobile/desktop visual tests passed.
