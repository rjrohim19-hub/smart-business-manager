# Courier & Delivery Domain

Pure, isolated domain foundation for courier shipments. Supports Steadfast, Sundarban and a named Other provider; tracking IDs; delivery charges; COD amount; recipient/destination snapshot; validated shipment lifecycle; and tenant-scoped append-only shipment timeline events.

## Status lifecycle
`booking_pending → booked → picked_up → in_transit → delivered`
Failure paths may move to `delivery_failed`, then retry transit, return or cancellation. Delivered, returned and cancelled are terminal in this baseline. Tracking ID is required after booking.

## Accounting boundary
Delivery charge and COD are shipment/order facts, not automatically received cash. Record actual courier remittance or customer collection separately in the Finance ledger when verified. Do not treat a delivered status as proof that COD cash has reached the business. Avoid duplicate delivery-charge expense entries.

## Safety and scope
- No courier API calls, automatic parcel booking, label purchase, webhooks or SMS/WhatsApp notifications.
- Future server must verify Firebase identity, active tenant membership, and order ownership before writing.
- Shipment and order must share the same businessId.
- Events are append-only; corrections are new audited events.
- Recipient details are operationally sensitive; restrict role access and do not copy them into timeline metadata.
- No stock/inventory tracking or mutation.
- This module is not connected to the current UI, Firebase or production.
