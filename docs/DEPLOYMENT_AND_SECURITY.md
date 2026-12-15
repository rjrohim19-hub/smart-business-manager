# Deployment and Security Checklist

This feature branch is intentionally not production-ready until every item below is completed.

## Vercel environment variable

Add `FIREBASE_SERVICE_ACCOUNT` to the Vercel project for Production, Preview and Development as appropriate. Its value must be the complete Firebase service-account JSON for the existing Firebase project. Keep it only in Vercel Environment Variables; never commit it or paste it into chat. The service account must have only the server permissions required for Firestore and Firebase Authentication token verification, plus Storage object creation for product image uploads.

After changing environment variables, redeploy the Preview deployment.

## AI voice shopping assistant

The public storefront now includes browser speech input (Bangla recognition where supported), spoken Bengali replies where a Bengali speech voice is installed, and live product cards selected by the AI from published products. Typed chat remains available as a fallback. AI requests are sent only to the server-side `/api/shop-assistant` route; the OpenAI key is never sent to the browser.

Add `OPENAI_API_KEY` to the Vercel **Preview** environment only to test this feature. Optionally set `OPENAI_MODEL`; the default is `gpt-5.5`. Redeploy the Preview after adding the variable. API usage may incur OpenAI charges under the account that owns the key. If the key is absent, the assistant intentionally returns a setup message rather than pretending to be AI. Browser speech recognition depends on browser/device support and microphone permission; typed chat remains available.

## Admin membership

The current implementation expects the existing Firestore collection:
- `teamMembers/{firebaseAuthUid}`
- `role: "admin"`

The existing admin's Firebase Auth UID must match the document ID and the role must be exactly `admin`. Do not grant this role to customer accounts. The public customer signup flow creates ordinary Firebase Auth users only.

## Firestore rules

A reviewed draft is now included at the repository root as `firestore.rules`. It is committed only to this feature branch; it has NOT been published to Firebase and production rules have NOT been changed.

Important behavior:
- A signed-in user can read only their own `teamMembers/{uid}` membership document. Client-side membership writes are denied.
- Existing `businessData` read/write access remains available to Admin and Staff members.
- `users/{uid}/orders` is accessible only to the Admin whose UID matches the path. This preserves the Manager's own-account cloud sync while preventing customer accounts from reading or changing business order records.
- Direct client access to `storeOrders` is denied. The Vercel API uses Firebase Admin SDK, which bypasses Firestore client rules.
- The Manager currently reads its own `adminNotifications/{uid}/items` and marks the `read` field. Therefore the draft allows only that Admin to read/update only the `read` field on their own notification items; client creation and deletion are denied. New notifications are created by the trusted Firebase Admin SDK.
- Public visitors can read only published `publicProducts`; Admins can read/manage the catalog. `internalProducts` is Admin-only.
- Legacy `storeProducts` remains publicly readable and Admin-writable to avoid unexpectedly breaking an older page that may still use it.

Do not paste these rules into the live Firebase Console until the current production rules and the Admin UID/role have been checked, and the draft has passed a Firebase Rules Emulator test. Preserve any additional live rules or collections not represented here.

## Public API abuse protection

The guest order API applies a Firestore-backed fixed-window limit per Vercel client IP:
- Order submission: 5 attempts per 10 minutes.
- Guest order tracking: 20 lookups per 10 minutes.
- Rejected requests return HTTP 429 with a Retry-After header.
- Client identifiers are HMAC-SHA256 hashed using the service-account private key; raw IP addresses are not stored in the rate-limit documents.
- Browser clients are explicitly denied access to the `apiRateLimits` collection. Trusted Admin SDK API code alone updates these counters.

Vercel documents that it overwrites `X-Forwarded-For` with the public client IP to prevent spoofing. This application-level limiter is a basic abuse guard, not a substitute for platform firewall/DDoS controls; distributed traffic from many IP addresses can still bypass per-IP limits. Rate-limit documents are reused per IP and API scope, so they do not need a new document for each request.

## Product image handling

The product editor supports JPG/PNG/WebP uploads up to 3 MB through the trusted Vercel API. The Firebase service account must also have permission to create objects in the configured Storage bucket. Images are stored under `store-products/` and served using Firebase Storage download-token URLs. These token URLs are effectively bearer links: anyone who has the URL can view the image, so do not upload private/customer images there. Verify the bucket and service-account Storage IAM permissions before testing uploads.

## External services not yet connected

- bKash and Nagad: requires a merchant account and approved payment gateway credentials. The current order API accepts Cash on Delivery only and rejects unverified online payment selections.
- SMS: requires an SMS provider account and API credentials.
- Steadfast: requires courier API credentials and account approval.
- Meta Pixel / Conversion API: intentionally deferred.

## Seller Admin order operations

The Seller Admin page at `/store/admin.html` now includes an online-order panel. It reads orders only through the Admin-authenticated `/api/admin-store-orders` endpoint. Admins can update order status, courier name and tracking number through `/api/store-order-status`; the API mirrors those status fields to the existing Smart Business Manager order copies. Customer and guest tracking reads only the allowed public status fields. The Admin order list is limited to the latest 200 orders; the Manager remains the full business ledger.

## Test plan before production release

1. Confirm the Admin UID and `teamMembers/{uid}.role == "admin"`.
2. Set the Vercel service-account environment variable securely.
3. Run the automated Firestore Rules Emulator suite (`scripts/test-firestore-rules.mjs`) from GitHub Actions. It checks allowed and denied access for Admin, Staff, ordinary customers and anonymous visitors, including Manager orders, notifications, product visibility and private costs. Repeat the same suite locally before production release.
4. Verify a customer cannot read or write `teamMembers`, private products, Manager orders, notifications, or store orders directly.
5. Verify an Admin can read their own Manager orders and notifications, mark only their own notification `read` field, and manage products.
6. Create and publish a product; verify the public catalog never exposes cost.
7. Place a guest COD order and an account COD order.
8. Verify each order appears exactly once in the Admin Smart Business Manager and an Admin notification is created.
9. Verify a customer can read only their own order history through the server API.
10. Verify an ordinary customer cannot open the Manager or read private costs, profit, customer balances, or other customers' orders.
11. Test mobile layout and the full order lifecycle before promoting the branch to production.
