# Courier → Order Timeline → Finance Contract

## Order connection
A shipment status change creates an append-only `courier_updated` order timeline event containing only courier name, status, tracking ID and an optional short reason. Shipment and order must share one businessId. No recipient phone/address is copied to the order timeline.

## Finance connection: cash events only
- COD remittance: record an **income** transaction only after the courier has actually remitted the money and the receipt is verified. Delivered status is necessary context but is not proof of cash receipt.
- Courier fee: record an **expense** only after the business has actually paid the courier fee.
- Customer delivery charge is an order amount/receivable, not proof of cash received and not automatically a courier expense.
- Estimated fees, booked parcels, picked-up parcels and delivered statuses do not create Finance transactions.

Each verified cash event has a stable event ID, deterministic Finance transaction ID and tenant-scoped idempotency key. The future server must verify Firebase ID token, active membership, order/shipment ownership, evidence of cash movement, and persist the Finance transaction plus audit/timeline event atomically with create-only semantics. Duplicate retries return the prior result. Reversals are audited and atomic.

This is a pure contract builder. No Firebase, courier API, UI or production integration is implemented.
