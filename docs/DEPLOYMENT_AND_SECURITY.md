# Deployment and Security Checklist

This feature branch is intentionally not production-ready until every item below is completed.

## Vercel environment variable

Add `FIREBASE_SERVICE_ACCOUNT` to the Vercel project for Production, Preview and Development as appropriate. Its value must be the complete Firebase service-account JSON for the existing Firebase project. Keep it only in Vercel Environment Variables; never commit it or paste it into chat. The service account must have only the server permissions required for Firestore and Firebase Authentication token verification, plus Storage object creation for product image uploads.

After changing environment variables, redeploy the Preview deployment.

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

## Product image handling

The product editor supports JPG/PNG/WebP uploads up to 3 MB through the trusted Vercel API. The Firebase service account must also have permission to create objects in the configured Storage bucket. Images are stored under `store-products/` and served using Firebase Storage download-token URLs. These token URLs are effectively bearer links: anyone who has the URL can view the image, so do not upload private/customer images there. Verify the bucket and service-account Storage IAM permissions before testing uploads.

## External services not yet connected

- bKash and Nagad: requires a merchant account and approved payment gateway credentials. The current order API accepts Cash on Delivery only and rejects unverified online payment selections.
- SMS: requires an SMS provider account and API credentials.
- Steadfast: requires courier API credentials and account approval.
- Meta Pixel / Conversion API: intentionally deferred.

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
