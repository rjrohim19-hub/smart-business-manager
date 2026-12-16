# Due reminder eligibility foundation

- Produces reminder candidates for manual review only; it never sends a message.
- Requires an explicit customer reminder-consent flag.
- Requires a positive outstanding amount and an elapsed due date.
- Enforces per-customer reminder caps and a configurable cooldown interval.
- Requires a businessId and excludes records from every other tenant.
- The caller must obtain balances and customer contact details from trusted, tenant-scoped server data.
- No SMS/WhatsApp provider, paid service, Firebase runtime integration, or UI integration is included.
