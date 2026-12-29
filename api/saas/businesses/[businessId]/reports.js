const { requireTenant, fail } = require("../../_lib/tenant");

function amount(value) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : 0;
}
function dateOf(value) {
  if (value && typeof value.toDate === "function") return value.toDate();
  if (value instanceof Date) return value;
  if (typeof value === "number" || typeof value === "string") {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
  }
  return null;
}
function phoneKey(value) {
  return String(value || "").replace(/\\D/g, "").replace(/^880/, "0");
}

module.exports = async function reportsHandler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "method_not_allowed" });
  }
  try {
    const { businessRef } = await requireTenant(req, ["owner", "admin", "manager", "staff"]);
    const limit = 500;
    const [ordersSnap, expensesSnap, customersSnap] = await Promise.all([
      businessRef.collection("orders").orderBy("createdAt", "desc").limit(limit).get(),
      businessRef.collection("expenses").orderBy("createdAt", "desc").limit(limit).get(),
      businessRef.collection("customers").orderBy("createdAt", "desc").limit(limit).get()
    ]);
    const orders = ordersSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    const expenses = expensesSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    const customers = customersSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    const excluded = new Set(["returned", "cancelled"]);
    const activeOrders = orders.filter(order => !excluded.has(String(order.status || "").toLowerCase()));
    const deliveredOrders = activeOrders.filter(order => String(order.status || "").toLowerCase() === "delivered");
    const totalCollected = activeOrders.reduce((sum, order) => sum + amount(order.paidAmount), 0);
    const totalDue = activeOrders.reduce((sum, order) => sum + Math.max(0, amount(order.total) - amount(order.paidAmount)), 0);
    const deliveredSales = deliveredOrders.reduce((sum, order) => sum + amount(order.total), 0);
    const expenseTotal = expenses.reduce((sum, expense) => sum + amount(expense.amount), 0);
    const dueByPhone = new Map();
    for (const order of activeOrders) {
      const key = phoneKey(order.phone);
      if (!key) continue;
      const row = dueByPhone.get(key) || { phone: String(order.phone || ""), name: String(order.customerName || ""), orderCount: 0, due: 0 };
      row.orderCount += 1;
      row.due += Math.max(0, amount(order.total) - amount(order.paidAmount));
      if (!row.name && order.customerName) row.name = String(order.customerName);
      dueByPhone.set(key, row);
    }
    const customerDues = customers.map(customer => {
      const ledger = dueByPhone.get(phoneKey(customer.phone));
      return { customerId: customer.id, name: customer.name || ledger?.name || "", phone: customer.phone || "", orderCount: ledger?.orderCount || 0, due: ledger?.due || 0 };
    }).filter(row => row.orderCount || row.due).sort((a, b) => b.due - a.due);
    const monthMap = new Map();
    for (const order of orders) {
      const date = dateOf(order.createdAt);
      if (!date) continue;
      const key = date.toISOString().slice(0, 7);
      const row = monthMap.get(key) || { month: key, orderCount: 0, deliveredSales: 0, collected: 0, due: 0 };
      row.orderCount += 1;
      if (!excluded.has(String(order.status || "").toLowerCase())) {
        row.collected += amount(order.paidAmount);
        row.due += Math.max(0, amount(order.total) - amount(order.paidAmount));
        if (String(order.status || "").toLowerCase() === "delivered") row.deliveredSales += amount(order.total);
      }
      monthMap.set(key, row);
    }
    const months = [...monthMap.values()].sort((a, b) => b.month.localeCompare(a.month)).slice(0, 12);
    return res.status(200).json({
      summary: {
        orderCount: orders.length,
        activeOrderCount: activeOrders.length,
        deliveredOrderCount: deliveredOrders.length,
        deliveredSales,
        collected: totalCollected,
        due: totalDue,
        expenses: expenseTotal,
        cashFlowAfterExpenses: totalCollected - expenseTotal
      },
      customerDues: customerDues.slice(0, 100),
      months,
      limits: { maxRecordsPerCollection: limit, ordersTruncated: ordersSnap.size === limit, expensesTruncated: expensesSnap.size === limit, customersTruncated: customersSnap.size === limit }
    });
  } catch (error) {
    return fail(res, error);
  }
};
