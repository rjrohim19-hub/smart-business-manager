# Employee & HR Foundation

## Scope
- Employee directory: name, contact, job title, employment type, status, start date, monthly salary and a short note.
- Attendance: present, absent, half-day, leave, holiday; optional check-in/out; one record per employee per date.
- Leave: casual, sick, annual, unpaid and other; pending → approved/rejected; approved leave may later be cancelled by a separately audited action.
- Payroll: monthly base salary, allowances, deductions, gross and net; draft, approved or voided.
- Employee payable: derived from approved payroll less verified salary payments. Positive due means the business owes the employee.
- Finance: only an actual, verified salary payment creates an expense transaction.

## Privacy and access
Do not collect national ID, passport, bank account, passwords or biometric data in this baseline. Salary and leave details are private HR records. Future server access must be tenant-scoped and role/permission checked; staff should not see other employees' salary or private leave reasons by default. Audit all salary, attendance corrections, leave decisions and payroll changes.

## Accounting
An approved payroll creates a payable obligation but does not itself create a Finance cash expense. The Finance expense mirror is created only with the verified payment, atomically and idempotently. Payroll payment records are not separately added to P&L/cash flow. This baseline does not calculate statutory tax, provident fund, overtime or complex prorated salary.

## Safety boundary
Pure domain helpers and schema only. No UI, Firebase, live writes, employee onboarding, payroll execution or production deployment.
