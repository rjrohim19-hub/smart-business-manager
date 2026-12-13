const crypto = require("node:crypto");
const admin = require("firebase-admin");

function authorized(req) {
  const expected = process.env.ASSISTANT_API_KEY || "";
  const header = req.headers.authorization || "";
  const supplied = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (expected.length < 32 || supplied.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(supplied));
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
    return num(order.price) - num(order.cost) - num(order.courierCost);
  }
  if (order.status === "Returned") {
    return -(num(order.returnCost) + num(order.courierCost));
  }
  return 0;
}

function buildSummary(orders) {
  const delivered = orders.filter(o => o.status === "Delivery Done");
  const pending = orders.filter(o => o.status === "Pending");
  const returned = orders.filter(o => o.status === "Returned");
  const now = new Date();

  const monthOrders = orders.filter(o => {
    const d = new Date(o.date);
    return !Number.isNaN(d.getTime()) &&
      d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth();
  });

  const categories = {};
  for (const order of orders) {
    const key = String(order.category || "অন্যান্য").slice(0, 60);
    categories[key] = (categories[key] || 0) + 1;
  }

  const sum = (items, fn) => items.reduce((total, item) => total + fn(item), 0);

  return {
    totalOrders: orders.length,
    delivered: delivered.length,
    pending: pending.length,
    returned: returned.length,
    totalSales: sum(delivered, o => num(o.price)),
    totalProfit: sum(orders, profit),
    totalDue: sum(orders, o => Math.max(0, num(o.price) + num(o.shipping) - num(o.paid))),
    totalPaid: sum(orders, o => num(o.paid)),
    monthOrders: monthOrders.length,
    monthSales: sum(monthOrders.filter(o => o.status === "Delivery Done"), o => num(o.price)),
    monthProfit: sum(monthOrders, profit),
    categories
  };
}

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "POST method required" });
  }

  if (!authorized(req)) {
    res.setHeader("WWW-Authenticate", 'Bearer realm="Smart Business Manager MCP"');
    return res.status(401).json({ error: "Unauthorized" });
  }

  try {
    const ownerUid = process.env.ASSISTANT_OWNER_UID || "";
    if (!ownerUid) return res.status(503).json({ error: "Owner UID is not configured" });

    const [{ McpServer }, { NodeStreamableHTTPServerTransport }, zod] = await Promise.all([
      import("@modelcontextprotocol/server"),
      import("@modelcontextprotocol/node"),
      import("zod/v4")
    ]);
    const z = zod.z;

    const server = new McpServer({ name: "smart-business-manager", version: "1.0.0" });

    server.registerTool(
      "get_business_summary",
      {
        title: "Get business summary",
        description: "Read-only totals for the owner's Smart Business Manager. Returns aggregate business figures only; never customer names, phone numbers, addresses, or individual orders. Does not change data.",
        inputSchema: z.object({})
      },
      async () => {
        const snap = await getDb()
          .collection("users")
          .doc(ownerUid)
          .collection("orders")
          .limit(5000)
          .get();
        const summary = buildSummary(snap.docs.map(doc => doc.data()));
        return {
          content: [{ type: "text", text: JSON.stringify({ readOnly: true, summary }, null, 2) }],
          structuredContent: { readOnly: true, summary }
        };
      }
    );

    const transport = new NodeStreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true
    });

    await server.connect(transport);
    res.on("close", () => {
      transport.close().catch(() => {});
      server.close().catch(() => {});
    });
    await transport.handleRequest(req, res, req.body);
  } catch (error) {
    console.error("Assistant MCP error:", error.message);
    if (!res.headersSent) {
      res.status(500).json({ error: "MCP backend configuration or request failed" });
    }
  }
};
