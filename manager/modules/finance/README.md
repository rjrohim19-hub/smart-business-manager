# Finance domain foundation

This folder contains isolated, pure finance-domain logic for the future Professional Business Manager.

- Financial transactions represent money actually recorded as income or expense.
- Customer receivables/order due remain a separate customer-account concept.
- A sale/order total is not automatically counted as cash received.
- Every aggregation requires an explicit `businessId`; records belonging to another business are excluded.
- Amounts are positive BDT values; `type` determines income or expense.
- Voided entries are excluded from summaries.
- This module is not imported by the current Manager UI and does not connect to Firebase.

No production behavior, UI, data, or Firestore rules are changed by this milestone.
