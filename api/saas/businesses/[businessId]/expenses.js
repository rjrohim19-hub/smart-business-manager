const { requireTenant, readBody, fail, admin } = require("../../_lib/tenant");

module.exports = async function expensesHandler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (!["GET", "POST"].includes(req.method)) { res.setHeader("Allow", "GET, POST"); return res.status(405).json({ error: "method_not_allowed" }); }
  try {
    const { businessRef, uid } = await requireTenant(req, ["owner", "admin"]);
    const collection = businessRef.collection("expenses");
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
        expenses: page.map(doc => ({ id: doc.id, ...doc.data() })),
        page: { hasMore, nextCursor: hasMore && page.length ? page[page.length - 1].id : null }
      });
    }
    const body = readBody(req);
    if (!body) return res.status(400).json({ error: "invalid_json_body" });
    const amount = Number(body.amount);
    const roundedAmount = Math.round(amount * 100) / 100;
    const category = typeof body.category === "string" ? body.category.trim().slice(0, 80) : "";
    if (!Number.isFinite(amount) || amount <= 0 || amount > 100000000 || Math.abs(amount - roundedAmount) > 0.0000001 || !category) return res.status(400).json({ error: "invalid_expense_fields" });
    const rawDate = typeof body.expenseDate === "string" ? body.expenseDate : "";
    const date = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? new Date(rawDate + "T00:00:00.000Z") : null;
    const validDate = !rawDate || (!!date && !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === rawDate);
    if (!validDate) return res.status(400).json({ error: "invalid_expense_date" });
    const methods = ["cash", "bkash", "nagad", "rocket", "bank", "other"];
    if (body.paymentMethod !== undefined && !methods.includes(body.paymentMethod)) return res.status(400).json({ error: "invalid_expense_payment_method" });
    const now = admin.firestore.FieldValue.serverTimestamp();
    const ref = await collection.add({
      amount: roundedAmount, category,
      description: typeof body.description === "string" ? body.description.trim().slice(0, 500) : "",
      paymentMethod: ["cash", "bkash", "nagad", "rocket", "bank", "other"].includes(body.paymentMethod) ? body.paymentMethod : "cash",
      expenseDate: validDate ? rawDate : new Date().toISOString().slice(0, 10),
      createdBy: uid, createdAt: now, updatedAt: now
    });
    return res.status(201).json({ expenseId: ref.id });
  } catch (error) { return fail(res, error); }
};