# Smart Business Manager + Seller Store

একই ডোমেইনে গ্রাহকদের অনলাইন দোকান এবং Admin-এর ব্যবসার হিসাব।

## Routes
- `/` — Public Seller Website (guest checkout + customer account)
- `/manager/` — Protected Smart Business Manager (Admin only)
- `/store/admin.html` — Protected Seller Store product management

## Main features in this feature branch
- Published product catalog with regular/offer prices, images, category, size/color variants and delivery charge.
- Admin-only product management, private product cost, image upload.
- Guest and optional customer-account checkout.
- Trusted server-side order endpoint with idempotency; orders are created as Pending and mirrored into each Admin's existing Smart Business Manager order collection.
- Admin notification records and in-app notification indicator.
- Customer account order history and guest order tracking by order ID + phone.
- Admin order status/courier changes sync back to the customer order record.
- No inventory/stock tracking.

## Important setup and release gates
Read:
- [Existing app audit](docs/EXISTING_APP_AUDIT.md)
- [Unified store architecture](docs/UNIFIED_SELLER_STORE_PLAN.md)
- [Deployment and security checklist](docs/DEPLOYMENT_AND_SECURITY.md)

The production branch is intentionally unchanged. Do not merge this feature branch until the service account, Firestore security rules, Storage permissions, and end-to-end tests are complete.

External integrations that still need approved provider accounts: bKash/Nagad gateway, SMS, Steadfast courier. Meta Pixel/Conversion API is deferred.
