const { requireTenant, fail } = require("../../_lib/tenant");
const { readAll, buildReport } = require("../../_lib/reporting");

module.exports = async function reportsHandler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "method_not_allowed" });
  }
  try {
    const { businessRef } = await requireTenant(req, ["owner", "admin", "manager"]);
    const [orders, expenses, customers] = await Promise.all([
      readAll(businessRef.collection("orders")),
      readAll(businessRef.collection("expenses")),
      readAll(businessRef.collection("customers"))
    ]);
    const report = buildReport({
      orders: orders.records,
      expenses: expenses.records,
      customers: customers.records,
      truncation: {
        orders: orders.truncated,
        expenses: expenses.truncated,
        customers: customers.truncated
      }
    });
    return res.status(200).json(report);
  } catch (error) {
    return fail(res, error);
  }
};
