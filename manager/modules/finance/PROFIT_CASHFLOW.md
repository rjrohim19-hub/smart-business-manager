# Profit & Cash Flow Reporting — Design Baseline

This module is an isolated calculation layer. It is not connected to the live Manager UI, Firebase, or production data.

## Reporting rules

- **Sales revenue:** total value of delivered/completed orders in the selected tenant and date range. Pending and returned orders do not count.
- **Other income:** recorded income transactions that are not linked to order/customer payments.
- **Operating expenses:** recorded expense transactions in the selected period.
- **Profit before unrecorded product costs:** sales revenue + other income − recorded expenses. It is deliberately not labelled final net profit because product purchase costs may not yet be recorded consistently.
- **Cash received / paid:** only actual recorded income/expense transactions. Order-linked customer payments affect cash flow but are not counted again as sales revenue.
- **Closing cash:** opening cash + actual cash received − actual cash paid.
- **Customer receivables:** not cash received; customer ledger remains the authoritative due-balance source.

All summaries require businessId and exclude other tenants and voided transactions. Dates are inclusive. BDT is assumed by the application.

## Safety / scope

No inventory or stock tracking is introduced. No live data migration, Firebase changes, automatic payment matching, or UI integration is included. Before production reporting, the app must consistently link order payments to their source order and record product purchase costs/expenses.
