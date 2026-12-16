# Dashboard notification foundation

- Pure helper module for notification normalization, tenant/role filtering, unread counts and per-user read state.
- Supported events: new order, order status, payment, customer due, due reminder ready, sales target reached, expense recorded and system notice.
- Notifications are scoped to one business and filtered by member role.
- Per-user read/dismiss state is separate from the shared event record.
- Metadata is allowlisted; phone numbers, addresses, secrets and arbitrary payload fields are discarded.
- No push delivery, SMS, WhatsApp, email, Firebase runtime or dashboard UI integration is included.
