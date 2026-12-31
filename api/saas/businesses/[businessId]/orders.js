const { requireTenant, readBody, fail, admin } = require("../../_lib/tenant");

module.exports = async function ordersHandler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (!["GET", "POST", "PATCH"].includes(req.method)) {
    res.setHeader("Allow", "GET, POST, PATCH");
    return res.status(405).json({ error: "method_not_allowed" });
  }
  try {
    const roles = req.method === "GET"
      ? ["owner", "admin", "manager", "staff"]
      : ["owner", "admin", "manager"];
    const { businessRef, uid } = await requireTenant(req, roles);
    const collection = businessRef.collection("orders");

    if (req.method === "GET") {
      const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 100);
      let query = collection.orderBy("createdAt", "desc");
      const after = typeof req.query.after === "string" ? req.query.after.trim() : "";
      if (after) {
        if (!/^[A-Za-z0-9_-]{1,150}$/.test(after)) return res.status(400).json({ error: "invalid_cursor" });
        const cursor = await collection.doc(after).get();
        if (!cursor.exists) return res.status(400).json({ error: "cursor_not_found" });
        query = query.startAfter(cursor);
      }
      const snapshot = await query.limit(limit + 1).get();
      const hasMore = snapshot.docs.length > limit;
      const page = hasMore ? snapshot.docs.slice(0, limit) : snapshot.docs;
      return res.status(200).json({
        orders: page.map(doc => ({ id: doc.id, ...doc.data() })),
        page: { hasMore, nextCursor: hasMore && page.length ? page[page.length - 1].id : null }
      });
    }

    const body = readBody(req);
    if (!body) return res.status(400).json({ error: "invalid_json_body" });

    if (req.method === "PATCH") {
      const orderId = String(req.query.orderId || body.orderId || "").trim();
      if (!/^[A-Za-z0-9_-]{1,150}$/.test(orderId)) return res.status(400).json({ error: "invalid_order_id" });
      const updates = {};
      const allowedStatus = ["pending", "processing", "delivered", "returned", "cancelled"];
      if (body.status !== undefined) {
        if (!allowedStatus.includes(body.status)) return res.status(400).json({ error: "invalid_order_status" });
        updates.status = body.status;
      }
      if (body.notes !== undefined) {
        if (typeof body.notes !== "string") return res.status(400).json({ error: "invalid_notes" });
        updates.notes = body.notes.trim().slice(0, 1000);
      }
      if (body.address !== undefined) {
        if (typeof body.address !== "string") return res.status(400).json({ error: "invalid_address" });
        updates.address = body.address.trim().slice(0, 500);
      }
      if (!Object.keys(updates).length) return res.status(400).json({ error: "no_allowed_fields" });
      updates.updatedAt = admin.firestore.FieldValue.serverTimestamp();
      const orderRef = collection.doc(orderId);
      await orderRef.update(updates).catch(error => {
        if (error.code === 5 || error.code === "not-found") {
          const missing = new Error("order_not_found"); missing.statusCode = 404; throw missing;
        }
        throw error;
      });
      return res.status(200).json({ success: true, orderId });
    }

    const customerName = typeof body.customerName === "string" ? body.customerName.trim().slice(0, 120) : "";
    const phone = typeof body.phone === "string" ? body.phone.trim().slice(0, 30) : "";
    const productName = typeof body.productName === "string" ? body.productName.trim().slice(0, 160) : "";
    const total = Number(body.total);
    const quantity = body.quantity === undefined || body.quantity === "" ? 1 : Number(body.quantity);
    const roundedTotal = Math.round(total * 100) / 100;
    if (!customerName || !phone || !productName || !Number.isFinite(total) || total <= 0 || total > 100000000 || Math.abs(total - roundedTotal) > 0.0000001 || !Number.isInteger(quantity) || quantity < 1 || quantity > 9999) {
      return res.status(400).json({ error: "invalid_order_fields" });
    }
    const allowedStatus = ["pending", "processing", "delivered", "returned", "cancelled"];
    if (body.status !== undefined && !allowedStatus.includes(body.status)) return res.status(400).json({ error: "invalid_order_status" });
    const status = body.status || "pending";
    const now = admin.firestore.FieldValue.serverTimestamp();
    const address = typeof body.address === "string" ? body.address.trim().slice(0, 500) : "";
    const notes = typeof body.notes === "string" ? body.notes.trim().slice(0, 1000) : "";
    const phoneKey = phone.replace(/\D/g, "").replace(/^880/, "0");
    if (phoneKey.length < 6 || phoneKey.length > 20) return res.status(400).json({ error: "invalid_phone" });
    const customersRef = businessRef.collection("customers");
    const orderRef = collection.doc();
    let customerId = null;
    await businessRef.firestore.runTransaction(async tx => {
      const keyedMatches = phoneKey
        ? await tx.get(customersRef.where("phoneKey", "==", phoneKey).limit(1))
        : { empty: true, docs: [] };
      let customerMatch = keyedMatches.docs[0] || null;
      if (!customerMatch) {
        const exactMatches = await tx.get(customersRef.where("phone", "==", phone).limit(1));
        customerMatch = exactMatches.docs[0] || null;
      }
      if (customerMatch) {
        customerId = customerMatch.id;
        tx.update(customerMatch.ref, {
          name: customerName,
          phoneKey,
          ...(address ? { address } : {}),
          lastOrderAt: now,
          updatedAt: now
        });
      } else {
        const customerRef = customersRef.doc();
        customerId = customerRef.id;
        tx.create(customerRef, {
          name: customerName, phone, phoneKey, address, notes: "",
          createdBy: uid, createdAt: now, lastOrderAt: now, updatedAt: now
        });
      }
      tx.create(orderRef, {
        customerId, customerName, phone, phoneKey, productName, total: roundedTotal,
        quantity,
        status, paymentStatus: "unpaid", paidAmount: 0,
        address, notes,
        createdBy: uid, createdAt: now, updatedAt: now
      });
    });
    return res.status(201).json({ orderId: orderRef.id, customerId });
  } catch (error) { return fail(res, error); }
};
