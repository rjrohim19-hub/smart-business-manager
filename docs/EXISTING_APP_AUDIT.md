# Existing App Audit — Unified Seller Store

## Current repository shape
- The current production app is a single `index.html` file.
- Firebase compat SDKs are loaded for Firebase App, Auth and Firestore.
- Existing manager orders are stored under `users/{currentUser.uid}/orders`.
- The current manager reads and writes orders in the signed-in user's own UID path.

## Important access-control finding
- The current auth-state handler treats every signed-in Firebase Authentication user as an allowed manager user.
- The login screen also exposes a self-registration action.
- No role lookup or admin allow-list check is present in the current `index.html` auth flow.
- Therefore, before adding a public storefront or customer registration to the same Firebase project, manager access must be changed to an explicit admin/staff authorization check. Customer accounts must never be treated as manager accounts.

## Data model compatibility
- The existing order record contains customer name/phone, product name, size, color, details, category, courier, price, cost, shipping, courierCost, returnCost, paid, payment, status, address, date and payment ledger.
- Storefront orders should be normalized into this existing shape, defaulting to `Pending`, while retaining a source order ID and an idempotency key.
- Public catalog documents must not expose internal product cost or profit fields.

## Items that require verification before production integration
- Actual Firestore Security Rules and the exact `teamMembers` document schema.
- Whether admin identity is determined by Firebase UID, verified custom claims, or a trusted team-membership document.
- Whether Firebase Cloud Functions or Vercel serverless functions are available for trusted order creation.
- Hosting rewrite/routing configuration and the deployed Vercel project settings.
- Approved payment, SMS and courier provider accounts and server-side credentials.

## Next safe engineering task
Establish and test explicit admin authorization and public/customer data isolation before enabling public order writes. Do not deploy public access to the existing manager collections.