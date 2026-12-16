# Existing App Audit — Smart Business Manager

> This document was reconciled against the current `main` source on 2026-12-16. Older notes describing the root `index.html` as the Manager authentication entry point were outdated.

## Current repository shape
- The Manager UI is `manager/index.html`; the root `index.html` is a small entry/redirect document.
- The Manager uses Firebase Authentication and Firestore.
- Existing Manager orders are stored under `users/{currentUser.uid}/orders`.
- The Manager reads and writes its cloud order records under the signed-in Admin's own UID path.

## Current Manager authorization flow
- `manager/index.html` listens to Firebase Auth state and calls `/api/admin-access` with the Firebase ID token before exposing the Manager workspace.
- `api/admin-access.js` verifies the ID token with Firebase Admin SDK, reads `teamMembers/{uid}`, and grants access only when `role === "admin"`.
- A failed or unavailable authorization check signs the user out or leaves the Manager gate closed.
- The client still contains a self-registration handler. Registration does not by itself grant Manager access because the server-side role check is required. Review whether self-registration should remain visible in the Admin login UI.
- The current endpoint is Admin-only; Staff access is not granted by this endpoint even though some Firestore rules allow Staff access to selected `businessData` paths. This difference must be resolved deliberately before a staff workspace is introduced.

## Data model compatibility
- The existing order record contains customer name/phone, product name, size, color, details, category, courier, price, cost, shipping, courierCost, returnCost, paid, payment, status, address, date and payment ledger.
- Storefront orders should be validated server-side and normalized into the existing shape, defaulting to `Pending`, while retaining a source order ID and an idempotency key.
- Public catalog documents must not expose internal product cost or profit fields.
- Existing UID-scoped records must not be silently moved or reinterpreted as tenant-scoped records.

## Firestore and API security
- Repository `firestore.rules` defines Admin/Staff checks for selected collections and denies direct client access to server-managed store orders and API rate-limit records.
- Repository rules and test scripts are not proof of the rules currently published in Firebase. Verify the live rules and project before any production change.
- `scripts/test-firestore-rules.mjs` provides emulator tests for Admin, Staff, customer and anonymous access. The seller-store GitHub Actions workflow invokes this suite on pull requests to `main`; inspect the exact workflow run before release.
- Server-only credentials must remain in protected hosting environment variables and must never be committed or pasted into chat.

## Items requiring read-only verification before production changes
- Actual production Firebase project, deployed Firestore rules and the exact `teamMembers` document schema.
- Verified Admin UID and role.
- Vercel project/branch mapping and deployed commit.
- Presence and least-privilege scope of required server environment variables.
- Backup and tested restore path.
- End-to-end order, customer isolation, financial and mobile tests.

## Next safe engineering task
Complete the Professional Platform foundation audit and establish a tested staging path. Do not migrate legacy records, publish new Firestore rules, or enable new public writes to Manager collections until the security and rollback gates pass.
