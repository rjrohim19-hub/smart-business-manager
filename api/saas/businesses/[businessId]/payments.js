const { requireTenant, readBody, fail, admin } = require("../../_lib/tenant");

module.exports = async function paymentsHandler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (!["GET", "POST"].includes(req.method)) {
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "method_not_allowed" });
  }
  try {
    const { businessRef, uid } = await requireTenant(req, ["owner", "admin", "manager"]);
    const orderId = String(req.query.orderId || "").trim();
    if (!/^[A-Za-z0-9_-]{1,150}$/.test(orderId)) return res.status(400).json({ error: "invalid_order_id" });
    const orderRef = businessRef.collection("orders").doc(orderId);
    const paymentsRef = orderRef.collection("payments");

    if (req.method === "GET") {
      const snapshot = await paymentsRef.orderBy("createdAt", "desc").limit(100).get();
      return res.status(200).json({ payments: snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) });
    }

    const body = readBody(req);
    if (!body) return res.status(400).json({ error: "invalid_json_body" });
    const amount = Number(body.amount);
    const methods = ["cash", "cod", "bkash", "nagad", "rocket", "bank", "other"];
    const method = methods.includes(body.method) ? body.method : "other";
    if (!Number.isFinite(amount) || amount <= 0 || amount > 100000000) {
      return res.status(400).json({ error: "invalid_payment_amount" });
    }
    const paymentRef = paymentsRef.doc();
    const result = await businessRef.firestore.runTransaction(async tx => {
      const orderSnap = await tx.get(orderRef);
      if (!orderSnap.exists) {
        const missing = new Error("order_not_found"); missing.statusCode = 404; throw missing;
      }
      const order = orderSnap.data();
      const total = Number(order.total);
      const paid = Number(order.paidAmount || 0);
      if (!Number.isFinite(total) || total <= 0 || !Number.isFinite(paid) || paid < 0 || paid > total) {
        const invalid = new Error("order_payment_state_invalid"); invalid.statusCode = 409; throw invalid;
      }
      const remaining = Math.max(0, total - paid);
      if (amount > remaining) {
        const conflict = new Error("payment_exceeds_due"); conflict.statusCode = 409; throw conflict;
      }
      const nextPaid = Math.round((paid + amount) * 100) / 100;
      const now = admin.firestore.FieldValue.serverTimestamp();
      tx.create(paymentRef, {
        amount, method,
        reference: typeof body.reference === "string" ? body.reference.trim().slice(0, 120) : "",
        note: typeof body.note === "string" ? body.note.trim().slice(0, 500) : "",
        receivedBy: uid, createdAt: now
      });
      tx.update(orderRef, {
        paidAmount: nextPaid,
        paymentStatus: nextPaid >= total ? "paid" : "partial",
        updatedAt: now
      });
      return { paidAmount: nextPaid, dueAmount: Math.max(0, total - nextPaid) };
    });
    return res.status(201).json({ paymentId: paymentRef.id, ...result });
  } catch (error) { return fail(res, error); }
};
