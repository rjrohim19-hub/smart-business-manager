const { requireTenant, readBody, fail, admin } = require("../../_lib/tenant");

module.exports = async function customersHandler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (!["GET", "POST"].includes(req.method)) { res.setHeader("Allow", "GET, POST"); return res.status(405).json({ error: "method_not_allowed" }); }
  try {
    const { businessRef, uid } = await requireTenant(req, req.method === "GET" ? ["owner", "admin", "manager", "staff"] : ["owner", "admin", "manager"]);
    const collection = businessRef.collection("customers");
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
        customers: page.map(doc => ({ id: doc.id, ...doc.data() })),
        page: { hasMore, nextCursor: hasMore && page.length ? page[page.length - 1].id : null }
      });
    }
    const body = readBody(req);
    if (!body) return res.status(400).json({ error: "invalid_json_body" });
    const name = typeof body.name === "string" ? body.name.trim().slice(0, 120) : "";
    const phone = typeof body.phone === "string" ? body.phone.trim().slice(0, 30) : "";
    if (!name || !phone) return res.status(400).json({ error: "customer_name_and_phone_required" });
    const phoneKey = phone.replace(/\D/g, "").replace(/^880/, "0");
    if (phoneKey.length < 6 || phoneKey.length > 20) return res.status(400).json({ error: "invalid_phone" });
    const keyed = await collection.where("phoneKey", "==", phoneKey).limit(1).get();
    const existing = keyed.empty ? await collection.where("phone", "==", phone).limit(1).get() : keyed;
    if (!existing.empty) return res.status(409).json({ error: "customer_phone_already_exists" });
    const now = admin.firestore.FieldValue.serverTimestamp();
    const ref = await collection.add({
      name, phone, phoneKey,
      address: typeof body.address === "string" ? body.address.trim().slice(0, 500) : "",
      notes: typeof body.notes === "string" ? body.notes.trim().slice(0, 1000) : "",
      createdBy: uid, createdAt: now, updatedAt: now
    });
    return res.status(201).json({ customerId: ref.id });
  } catch (error) { return fail(res, error); }
};