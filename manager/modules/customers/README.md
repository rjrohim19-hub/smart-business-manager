# Customer profile and ledger foundation

This is an isolated, pure domain module for the future Smart Business Manager Customer Accounts area.

- Customer profiles are scoped to a `businessId`; Bangladesh mobile formats are normalized.
- Ledger event types: `charge`, `payment`, and signed `adjustment`.
- Positive balance means the customer owes the business; negative balance means the business owes customer credit.
- Payment history and chronological timeline are preserved as separate ledger events.
- Corrections should be recorded as reversing/new entries; do not silently overwrite history.
- All summaries require both `businessId` and `customerId`; cross-business and cross-customer records are excluded.
- This module is not connected to the existing UI, Firebase, or production data.

Customer due collection belongs in Customer Accounts, not in the Customer List. No stock/inventory tracking is included.
