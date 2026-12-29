const { requireTenant, readBody, fail, admin } = require("../../_lib/tenant");

module.exports = async function ordersHandler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (!["GET", "POST"].includes(req.method)) { res.setHeader("Allow", "GET, POST"); return res.status(405).json({ error: "method_not_allowed" }); }
  try {
    const { db, businessRef, uid } = await requireTenant(req, ["owner", "admin", "manager", "staff"]);
    const collection = businessRef.collection("orders");
    if (req.method === "GET") {
      const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 100);
      const snapshot = await collection.orderBy("createdAt", "desc").limit(limit).get();
      return res.status(200).json({ orders: snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) });
    }
    const body = readBody(req);
    if (!body) return res.status(400).json({ error: "invalid_json_body" });
    const customerName = typeof body.customerName === "string" ? body.customerName.trim().slice(0, 120) : "";
    const phone = typeof body.phone === "string" ? body.phone.trim().slice(0, 30) : "";
    const productName = typeof body.productName === "string" ? body.productName.trim().slice(0, 160) : "";
    const total = Number(body.total);
    if (!customerName || !phone || !productName || !Number.isFinite(total) || total < 0 || total > 100000000) return res.status(400).json({ error: "invalid_order_fields" });
    const allowedStatus = ["pending", "processing", "delivered", "returned", "cancelled"];
    const allowedPayment = ["unpaid", "partial", "paid"];
    const status = allowedStatus.includes(body.status) ? body.status : "pending";
    const paymentStatus = allowedPayment.includes(body.paymentStatus) ? body.paymentStatus : "unpaid";
    const now = admin.firestore.FieldValue.serverTimestamp();
    const ref = await collection.add({
      customerName, phone, productName, total,
      quantity: Math.min(Math.max(Number(body.quantity) || 1, 1), 9999),
      status, paymentStatus,
      paidAmount: Math.min(Math.max(Number(body.paidAmount) || 0, 0), total),
      address: typeof body.address === "string" ? body.address.trim().slice(0, 500) : "",
      notes: typeof body.notes === "string" ? body.notes.trim().slice(0, 1000) : "",
      createdBy: uid, createdAt: now, updatedAt: now
    });
    return res.status(201).json({ orderId: ref.id });
  } catch (error) { return fail(res, error); }
};