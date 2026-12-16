# SaaS security plan

## Threats
- Cross-tenant disclosure or modification.
- Business ID substitution.
- Staff privilege escalation or owner/membership tampering.
- Public projection exposing private product costs or customer data.
- Forged payment/courier callbacks.
- API abuse and unbounded expensive queries.
- Accidental production migration.

## Mandatory controls
### Authentication and authorization
- Verify Firebase ID tokens on every protected backend request.
- Resolve active membership from trusted server-side records for every request.
- Enforce role and operation permissions on the server.
- Never trust client-supplied role, email, owner flag or businessId as authorization.
- Separate platform-admin permissions and audit privileged operations.

### Database and API
- Default-deny Firestore rules; scope every access to the exact business membership.
- Clients cannot change owner, role, billing, plan, status or audit-log fields.
- Validate payload shape, lengths, numeric ranges and enums.
- Use server timestamps, idempotency keys and transactions where needed.
- Rate-limit public and authenticated endpoints.
- Do not log tokens, full addresses, phone numbers or payment secrets.

### Operations
- Separate staging and production Firebase projects.
- Back up and test restore before any migration.
- Keep service credentials in hosting secrets only.
- Provide data export and staged business closure.
- Do not activate payment collection until signed webhooks and reconciliation are tested.

## Release gate
No production rules, indexes, data, Firebase settings or deployment workflows change until emulator tests, backend authorization tests, backup/restore and an owner-approved migration rehearsal pass.
