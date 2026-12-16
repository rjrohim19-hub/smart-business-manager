# Order timeline domain

This module is an isolated, pure domain layer. It is not connected to the current Manager UI, Firebase, or production order records.

## Events
- order_created
- status_changed
- payment_recorded
- return_recorded
- courier_updated
- note_added

Every event requires businessId, orderId, actorId, event ID, timestamp and a short description. Timeline reads require both businessId and orderId and are sorted oldest-first.

## Safety
- Append-only event design: corrections should be represented by a new event, not silent mutation/deletion.
- Server must generate IDs/timestamps and verify active business membership before writing.
- Client-supplied businessId is never authorization.
- Metadata is allowlisted and excludes customer phone/address, tokens and payment secrets.
- No inventory or stock events are included.

Run: `node --test scripts/test-order-timeline.mjs`
