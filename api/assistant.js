const crypto = require("node:crypto");
const admin = require("firebase-admin");

function send(res, status, data) {
  return res.status(status)
    .setHeader("Content-Type", "application/json; charset=utf-8")
    .setHeader("Cache-Control", "no-store")
    .send(data);
}

function authorized(req) {
  const expected = process.env.ASSISTANT_API_KEY || "";
  const header = req.headers.authorization || "";
  const supplied = header.startsWith("Bearer ")
    ? header.slice(7)
    : "";

  if (expected.length < 32 || supplied.length !== expected.length) {
    return false;
  }

  return crypto.timingSafeEqual(
    Buffer.from(expected),
    Buffer.from(supplied)
  );
}

function getDb() {
  if (!admin.apps.length) {
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
    if (!raw) throw new Error("Firebase credentials missing");

    admin.initializeApp({
      credential: admin.credential.cert(JSON.parse(raw))
    });
  }

  return admin.firestore();
}

function num(value) {
  const n = Number(value || 0);
  return Number.isFinite(n) ? n : 0;
}

function profit(order) {
  if (order.status === "Delivery Done") {
    return num(order.price) -
      num(order.cost) -
      num(order.courierCost);
  }

  if (order.status === "Returned") {
    return -(num(order.returnCost) + num(order.courierCost));
  }

  return 0;
}

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return send(res, 405, {
      ok: false,
      error: "POST method required"
    });
  }

  if (!authorized(req)) {
    return send(res, 401, {
      ok: false,
      error: "Unauthorized"
    });
  }

  const ownerUid = process.env.ASSISTANT_OWNER_UID || "";

  if (!ownerUid) {
    return send(res, 503, {
      ok: false,
      error: "Owner UID is not configured"
    });
  }

  if (req.body?.operation !== "business_summary") {
    return send(res, 400, {
      ok: false,
      error: "Unsupported operation. Read-only API."
    });
  }

  try {
    const db = getDb();

    const snap = await db
      .collection("users")
      .doc(ownerUid)
      .collection("orders")
      .limit(5000)
      .get();

    const orders = snap.docs.map(doc => doc.data());

    const delivered = orders.filter(
      o => o.status === "Delivery Done"
    );

    const pending = orders.filter(
      o => o.status === "Pending"
    );

    const returned = orders.filter(
      o => o.status === "Returned"
    );

    const now = new Date();

    const monthOrders = orders.filter(o => {
      const d = new Date(o.date);

      return !Number.isNaN(d.getTime()) &&
        d.getFullYear() === now.getFullYear() &&
        d.getMonth() === now.getMonth();
    });

    const categories = {};

    for (const o of orders) {
      const key = String(o.category || "অন্যান্য").slice(0, 60);
      categories[key] = (categories[key] || 0) + 1;
    }

    const sum = (items, fn) =>
      items.reduce((total, item) => total + fn(item), 0);

    return send(res, 200, {
      ok: true,
      readOnly: true,

      summary: {
        totalOrders: orders.length,
        delivered: delivered.length,
        pending: pending.length,
        returned: returned.length,

        totalSales: sum(delivered, o => num(o.price)),
        totalProfit: sum(orders, profit),

        totalDue: sum(
          orders,
          o => Math.max(
            0,
            num(o.price) + num(o.shipping) - num(o.paid)
          )
        ),

        totalPaid: sum(orders, o => num(o.paid)),

        monthOrders: monthOrders.length,

        monthSales: sum(
          monthOrders.filter(o => o.status === "Delivery Done"),
          o => num(o.price)
        ),

        monthProfit: sum(monthOrders, profit),
        categories
      },

      note: "Only business totals are returned. No customer names, phone numbers, addresses, or individual orders are returned. No data is changed."
    });

  } catch (error) {
    console.error("Assistant API error:", error.message);

    return send(res, 500, {
      ok: false,
      error: "Backend configuration or Firestore access failed."
    });
  }
};
