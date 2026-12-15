# SaaS security plan

## Threats to prevent

- Cross-tenant data disclosure or modification.
- User changing a business ID in a request to access another business.
- Staff escalating privileges or editing membership/ownership.
- Public storefront endpoints exposing internal product costs or customer information.
- Forged webhook/payment callbacks.
- Unbounded API abuse and expensive queries.
- Accidental production migration or destructive rollout.

## Required controls before launch

### Authentication and authorization
- Verify Firebase ID tokens on every protected backend request.
- Resolve tenant membership from trusted Firestore records for each request.
- Require active business and active membership.
- Enforce role and operation permissions on the server.
- Never authorize using a client-supplied role, email, owner flag, or business ID alone.
- Keep platform-admin permissions separate and audit every privileged action.

### Firestore
- Default deny.
- Explicitly scope every read/write to the authenticated user's active membership in the exact business path.
- Prevent client writes to owner, role, billing, plan, status, and audit-log fields.
- Deny all cross-tenant access.
- Keep service-account credentials only in server environment secrets; never in browser or Android bundles.
- Rules must be validated in the Firestore emulator and reviewed before production publication.

### API and data
- Validate payload shape, lengths, numeric ranges, and allowed enums.
- Use server timestamps and server-generated identifiers where appropriate.
- Apply rate limits to unauthenticated and authenticated endpoints.
- Use idempotency keys for order/payment creation.
- Avoid logging tokens, full addresses, phone numbers, or payment secrets.
- Use transactions for operations that must remain consistent.

### Operations
- Separate development/staging/production Firebase projects.
- Back up and test restore before any migration.
- Keep an append-only audit trail for sensitive operations.
- Provide account export and business closure workflow.
- Do not enable payment collection until provider webhook signatures and reconciliation are tested.

## Release gate

No production rules, indexes, data, Firebase settings, or deployment workflows may be changed until automated emulator tests and a documented owner-approved migration rehearsal pass.
