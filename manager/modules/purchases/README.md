# Supplier & Purchase Management — Design Baseline

This isolated domain provides supplier profiles, purchase bills, recorded supplier payments, and derived payable/credit balances.

## Included
- Tenant-scoped supplier records and active/inactive status.
- Purchase bills with line descriptions, quantities, unit costs, adjustments and calculated totals.
- Supplier payments with supported payment methods and optional bill references.
- Derived amount payable and supplier credit. Positive payable means the business owes the supplier.
- Voided bills and payments are excluded from account calculations.

## Explicitly excluded
- No inventory, stock count, stock-in/stock-out, warehouse or automatic product quantity changes.
- Purchase line quantity is bill arithmetic only; it is not stock quantity.
- No Firebase, UI, live accounting integration, migration or supplier messaging.
- Supplier payments must later be recorded in the finance ledger through a controlled integration to avoid duplicate expenses/cash movements.
