# Deployment and Security Checklist

This feature branch is intentionally not production-ready until every item below is completed.

## Vercel environment variable

Add `FIREBASE_SERVICE_ACCOUNT` to the Vercel project for Production, Preview and Development as appropriate. Its value must be the complete Firebase service-account JSON for the existing Firebase project. Keep it only in Vercel Environment Variables; never commit it or paste it into chat. The service account must have only the server permissions required for Firestore and Firebase Authentication token verification.

After changing environment variables, redeploy the Preview deployment.

## Admin membership

The current implementation expects the existing Firestore collection:
- `teamMembers/{firebaseAuthUid}`
- `role: "admin"`

The existing admin's Firebase Auth UID must match the document ID and the role must be exactly `admin`. Do not grant this role to customer accounts. The public customer signup flow creates ordinary Firebase Auth users only.

## Firestore rules are a production blocker

The current production Firestore rules were not present in this repository and were not read or changed. Before enabling the store:
- Allow a signed-in user to read only their own `teamMembers/{uid}` membership document.
- Allow only Admin members to read/write `publicProducts` and `internalProducts` from trusted admin surfaces.
- Deny all direct client access to `storeOrders` and `adminNotifications`; the Vercel API uses Firebase Admin SDK and bypasses client rules.
- Restrict `users/{uid}/orders` to the authorized Admin role. Do not rely only on hidden navigation or browser-side checks.
- Preserve any existing team-management and Smart Business Manager rules after reviewing the actual current rules. Do not replace the live rules with a guessed file.

## Product image handling

The product editor supports JPG/PNG/WebP uploads up to 3 MB through the trusted Vercel API. The Firebase service account must also have permission to create objects in the configured Storage bucket. Images are stored under `store-products/` and served using Firebase Storage download-token URLs. These token URLs are effectively bearer links: anyone who has the URL can view the image, so do not upload private/customer images there. Verify the bucket and service-account Storage IAM permissions before testing uploads.

## External services not yet connected

- bKash and Nagad: requires a merchant account and approved payment gateway credentials. The current order API accepts Cash on Delivery only and rejects unverified online payment selections.
- SMS: requires an SMS provider account and API credentials.
- Steadfast: requires courier API credentials and account approval.
- Meta Pixel / Conversion API: intentionally deferred.

## Test plan before production release

1. Confirm the admin UID and `teamMembers/{uid}.role == "admin"`.
2. Set the Vercel service-account environment variable securely.
3. Apply reviewed Firestore rules and verify unauthorized reads/writes are denied.
4. Create and publish a product; verify the public catalog never exposes cost.
5. Place a guest COD order and an account COD order.
6. Verify each order appears exactly once in the Admin Smart Business Manager and an admin notification is created.
7. Verify a customer can read only their own order history.
8. Verify an ordinary customer cannot open the manager or read private costs, profit, customer balances, or other customers' orders.
9. Test mobile layout and the full order lifecycle before promoting the branch to production.