const { requireTenant, readBody, fail, admin } = require("../../_lib/tenant");

module.exports = async function paymentsHandler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (!["GET", "POST"].includes(req.method)) {
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "method_not_allowed" });
  }
  try {
    const { businessRef, businessId, uid } = await requireTenant(req, ["owner", "admin", "manager"]);
    const orderId = String(req.query.orderId || "").trim();

    if (req.method === "GET" && !orderId) {
      const limit = Math.min(Math.max(Number(req.query.limit) || 100, 1), 100);
      const ledger = businessRef.collection("paymentLedger");
      let query = ledger.orderBy("createdAt", "desc");
      const after = typeof req.query.after === "string" ? req.query.after.trim() : "";
      if (after) {
        if (!/^[A-Za-z0-9_-]{1,150}$/.test(after)) return res.status(400).json({ error: "invalid_cursor" });
        const cursor = await ledger.doc(after).get();
        if (!cursor.exists) return res.status(400).json({ error: "cursor_not_found" });
        query = query.startAfter(cursor);
      }
      const snapshot = await query.limit(limit + 1).get();
      const hasMore = snapshot.docs.length > limit;
      const page = hasMore ? snapshot.docs.slice(0, limit) : snapshot.docs;
      return res.status(200).json({
        payments: page.map(doc => ({ id: doc.id, ...doc.data() })),
        page: { hasMore, nextCursor: hasMore && page.length ? page[page.length - 1].id : null }
      });
    }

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
    if (!methods.includes(body.method)) return res.status(400).json({ error: "invalid_payment_method" });
    const method = body.method;
    if (!Number.isFinite(amount) || amount <= 0 || amount > 100000000) {
      return res.status(400).json({ error: "invalid_payment_amount" });
    }
    const idempotencyKey = typeof body.idempotencyKey === "string" ? body.idempotencyKey.trim() : "";
    if (!/^[A-Za-z0-9_-]{16,100}$/.test(idempotencyKey)) return res.status(400).json({ error: "idempotency_key_required" });
    const roundedAmount = Math.round(amount * 100) / 100;
    if (Math.abs(amount - roundedAmount) > 0.0000001) return res.status(400).json({ error: "payment_amount_max_two_decimals" });
    const paymentRef = paymentsRef.doc(idempotencyKey);
    const ledgerRef = businessRef.collection("paymentLedger").doc(idempotencyKey);
    const result = await businessRef.firestore.runTransaction(async tx => {
      const [orderSnap, existingPayment, existingLedger] = await Promise.all([
        tx.get(orderRef), tx.get(paymentRef), tx.get(ledgerRef)
      ]);
      if (!orderSnap.exists) {
        const missing = new Error("order_not_found"); missing.statusCode = 404; throw missing;
      }
      const order = orderSnap.data();
      const total = Number(order.total);
      const paid = Number(order.paidAmount || 0);
      if (!Number.isFinite(total) || total <= 0 || !Number.isFinite(paid) || paid < 0 || paid > total) {
        const invalid = new Error("order_payment_state_invalid"); invalid.statusCode = 409; throw invalid;
      }
      if (existingPayment.exists) {
        const prior = existingPayment.data();
        const ledger = existingLedger.exists ? existingLedger.data() : null;
        if (Number(prior.amount) !== roundedAmount || prior.method !== method ||
            (ledger && (ledger.orderId !== orderId || Number(ledger.amount) !== roundedAmount || ledger.method !== method))) {
          const conflict = new Error("idempotency_key_reused"); conflict.statusCode = 409; throw conflict;
        }
        return { paidAmount: paid, dueAmount: Math.max(0, total - paid), replayed: true };
      }
      if (existingLedger.exists) {
        const conflict = new Error("idempotency_key_reused"); conflict.statusCode = 409; throw conflict;
      }
      const remaining = Math.max(0, total - paid);
      if (roundedAmount > remaining) {
        const conflict = new Error("payment_exceeds_due"); conflict.statusCode = 409; throw conflict;
      }
      const nextPaid = Math.round((paid + roundedAmount) * 100) / 100;
      const now = admin.firestore.FieldValue.serverTimestamp();
      const paymentData = {
        businessId, orderId, amount: roundedAmount, method,
        reference: typeof body.reference === "string" ? body.reference.trim().slice(0, 120) : "",
        note: typeof body.note === "string" ? body.note.trim().slice(0, 500) : "",
        receivedBy: uid, createdAt: now
      };
      tx.create(paymentRef, paymentData);
      tx.create(ledgerRef, paymentData);
      tx.update(orderRef, {
        paidAmount: nextPaid,
        paymentStatus: nextPaid >= total ? "paid" : "partial",
        updatedAt: now
      });
      return { paidAmount: nextPaid, dueAmount: Math.max(0, total - nextPaid), replayed: false };
    });
    return res.status(result.replayed ? 200 : 201).json({ paymentId: paymentRef.id, ...result });
  } catch (error) { return fail(res, error); }
};
