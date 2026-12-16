# Sales target domain

Isolated pure calculations only. This module is not connected to the Manager UI, Firebase, or production orders.

## Supported targets
- Daily, weekly, monthly, and custom date windows.
- Revenue target (BDT amount) or delivered-order-count target.
- Progress percentage, achieved amount/count, remaining target, completion state.

## Counting rules
- Only delivered/completed orders count.
- Pending and returned orders do not count.
- Orders must match the target's businessId and inclusive date window.
- Duplicate order IDs count once.
- Revenue uses totalAmount, total, or grandTotal, in that priority order.
- Revenue target is gross delivered order value, not net profit or cash collected. These are separate financial measures.

## Safety
- Every target and calculation is business-scoped.
- The server must verify membership and source order status; client-supplied businessId is not authorization.
- This module does not create or edit targets in Firebase.
- No inventory or stock tracking.

Run: `node --test scripts/test-sales-target-domain.mjs`
