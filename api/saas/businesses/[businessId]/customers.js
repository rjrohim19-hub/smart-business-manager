const { requireTenant, readBody, fail, admin } = require("../../_lib/tenant");

module.exports = async function customersHandler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (!["GET", "POST"].includes(req.method)) { res.setHeader("Allow", "GET, POST"); return res.status(405).json({ error: "method_not_allowed" }); }
  try {
    const { businessRef, uid } = await requireTenant(req, ["owner", "admin", "manager", "staff"]);
    const collection = businessRef.collection("customers");
    if (req.method === "GET") {
      const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 100);
      const snapshot = await collection.orderBy("createdAt", "desc").limit(limit).get();
      return res.status(200).json({ customers: snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) });
    }
    const body = readBody(req);
    if (!body) return res.status(400).json({ error: "invalid_json_body" });
    const name = typeof body.name === "string" ? body.name.trim().slice(0, 120) : "";
    const phone = typeof body.phone === "string" ? body.phone.trim().slice(0, 30) : "";
    if (!name || !phone) return res.status(400).json({ error: "customer_name_and_phone_required" });
    const now = admin.firestore.FieldValue.serverTimestamp();
    const ref = await collection.add({
      name, phone,
      address: typeof body.address === "string" ? body.address.trim().slice(0, 500) : "",
      notes: typeof body.notes === "string" ? body.notes.trim().slice(0, 1000) : "",
      createdBy: uid, createdAt: now, updatedAt: now
    });
    return res.status(201).json({ customerId: ref.id });
  } catch (error) { return fail(res, error); }
};