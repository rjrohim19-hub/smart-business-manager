# Unified Seller Store + Smart Business Manager

## Product decision
One website and one Firebase project, with two role-separated experiences:
- Public/customer storefront: product browsing, guest checkout, optional customer accounts, customer-only order history/tracking.
- Admin workspace: existing Smart Business Manager plus seller-store management. Only authorized admins can access it.

## Confirmed requirements
- Guest checkout and registered-customer checkout are both supported.
- Public catalog shows product photos, title, description, regular price, offer price, available size/color and published status.
- Admin can create, edit, publish/unpublish and archive products from the admin workspace.
- Customer orders are created automatically in the manager as Pending.
- Duplicate submissions must be prevented with an idempotency key.
- Admin receives new-order notifications in the admin workspace.
- Payments: Cash on Delivery, bKash and Nagad. Online payments require an approved payment gateway and server-side verification; never trust a browser-supplied paid flag.
- SMS updates for order received, confirmed, dispatched and delivered require an SMS provider.
- Steadfast booking/tracking requires provider credentials stored server-side.
- Meta Pixel / Conversion API deferred until the core store and order flow are stable.
- No stock/inventory tracking.

## Proposed architecture
- Keep the existing Smart Business Manager as the protected admin workspace.
- Add a customer-facing storefront route/page on the same domain.
- Reuse the existing Firebase project only after checking its current Auth and Firestore rules.
- Suggested Firestore collections: publicProducts/{productId} for published customer-safe catalog fields; storeOrders/{orderId} for trusted order intake; users/{uid}/orders/{orderId} for admin-side manager records; customerProfiles/{uid} for customer-owned profile and order references.
- Admin authorization must be enforced by verified Firebase ID tokens and server-side role checks, not by hiding menu items in the browser.
- Public clients must never read business costs, profit, customer account balances, private admin notes, or other customers' orders.
- Prefer a trusted server endpoint (Firebase Cloud Functions or Vercel serverless function) to validate orders and create the manager record atomically/idempotently.

## Safe implementation sequence
1. Audit existing Firebase configuration, auth flow, order schema and deployed hosting setup.
2. Define and test role separation and Firestore security rules before exposing public reads/writes.
3. Build responsive public catalog and product detail views.
4. Build guest and account checkout with server-side validation and duplicate protection.
5. Map accepted storefront orders into the existing Smart Business Manager order format as Pending.
6. Add admin product management and in-app new-order notifications.
7. Integrate courier, payment gateway and SMS providers only after credentials, provider accounts and test environments are available.
8. Test unauthorized access, customer data isolation, duplicate orders, mobile layout, and end-to-end order lifecycle before production release.

## Safety / data preservation
- Do not delete or migrate existing orders automatically.
- Do not publish incomplete features to the production branch.
- Do not put Firebase Admin credentials, payment secrets, SMS tokens or courier API keys in browser code or Git.
- Keep all work on feature/unified-seller-store until reviewed and explicitly ready for production.