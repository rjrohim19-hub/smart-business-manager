const admin = require("firebase-admin");
const consumeRateLimit = require("../lib/rate-limit");

function getDb() {
  if (!process.env.FIREBASE_SERVICE_ACCOUNT) {
    throw new Error("FIREBASE_SERVICE_ACCOUNT is not configured");
  }
  if (!admin.apps.length) {
    const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
    admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
  }
  return admin.firestore();
}

function clean(value, max = 500) {
  return String(value ?? "").trim().slice(0, max);
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  let db;
  try {
    db = getDb();
  } catch (error) {
    console.error("Store API setup:", error.message);
    return res.status(503).json({ error: "অর্ডার সার্ভার এখনো কনফিগার করা হয়নি।" });
  }

  if (req.method === "GET") {
    try {
      const header = String(req.headers.authorization || "");
      if (!header.startsWith("Bearer ")) {
        const rate = await consumeRateLimit(db, req, "guest-order-tracking", 20, 10 * 60 * 1000);
        if (!rate.allowed) {
          res.setHeader("Retry-After", String(rate.retryAfter));
          return res.status(429).json({error:"অনেকবার চেষ্টা করা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।"});
        }
        const orderId=clean(req.query?.orderId,80),phone=clean(req.query?.phone,20).replace(/[\s-]/g,"");
        if(!/^web_[a-f0-9-]{20,60}$/i.test(orderId)||!/^01[3-9]\d{8}$/.test(phone))return res.status(400).json({error:"অর্ডার নম্বর ও মোবাইল নম্বর দিন।"});
        const one=await db.collection("storeOrders").doc(orderId).get();
        if(!one.exists||String(one.data().phone||"").replace(/[\s-]/g,"")!==phone)return res.status(404).json({error:"অর্ডার পাওয়া যায়নি। তথ্য যাচাই করুন।"});
        const x=one.data();return res.status(200).json({orderId,productName:x.productName,status:x.status,trackingNumber:x.trackingNumber||"",courier:x.courier||"",createdAt:x.createdAt||null});
      }
      const decoded = await admin.auth().verifyIdToken(header.slice(7));
      const snap = await db.collection("storeOrders").where("customerUid", "==", decoded.uid).limit(50).get();
      const orders = snap.docs.map(d => ({ orderId: d.id, ...d.data() })).sort((a,b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
      return res.status(200).json({ orders });
    } catch (error) {
      console.error("Customer order history:", error);
      return res.status(500).json({ error: "অর্ডারের ইতিহাস লোড করা যায়নি।" });
    }
  }
  if (req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const rate = await consumeRateLimit(db, req, "store-order-create", 5, 10 * 60 * 1000);
    if (!rate.allowed) {
      res.setHeader("Retry-After", String(rate.retryAfter));
      return res.status(429).json({error:"অল্প সময়ে অনেক অর্ডার চেষ্টা করা হয়েছে। ১০ মিনিট পর আবার চেষ্টা করুন।"});
    }
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const orderId = clean(body.orderId, 80);
    const productId = clean(body.productId, 120);
    const name = clean(body.name, 80);
    const phone = clean(body.phone, 20);
    const division = clean(body.division, 60);
    const district = clean(body.district, 60);
    const upazila = clean(body.upazila, 60);
    const address = clean(body.address, 500);
    const size = clean(body.size, 30);
    const color = clean(body.color, 40);
    const note = clean(body.note, 300);
    const quantity = Number(body.quantity);
    const payment = clean(body.payment, 40);
    let customerUid = null;
    const authHeader = String(req.headers.authorization || "");
    if (authHeader.startsWith("Bearer ")) {
      const customer = await admin.auth().verifyIdToken(authHeader.slice(7));
      customerUid = customer.uid;
    }

    if (!/^web_[a-f0-9-]{20,60}$/i.test(orderId) || !productId || !name || !phone || !division || !district || !upazila || !address) {
      return res.status(400).json({ error: "অর্ডারের তথ্য অসম্পূর্ণ বা সঠিক নয়।" });
    }
    if (!/^01[3-9]\d{8}$/.test(phone.replace(/[\s-]/g, ""))) {
      return res.status(400).json({ error: "সঠিক বাংলাদেশি মোবাইল নম্বর দিন।" });
    }
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10) {
      return res.status(400).json({ error: "পরিমাণ ১ থেকে ১০-এর মধ্যে হতে হবে।" });
    }
    if (payment !== "Cash on Delivery") {
      return res.status(400).json({ error: "bKash/Nagad পেমেন্ট গেটওয়ে চালু হওয়ার পর এই পদ্ধতি ব্যবহার করা যাবে। আপাতত Cash on Delivery নির্বাচন করুন।" });
    }

    const productRef = db.collection("publicProducts").doc(productId);
    const internalRef = db.collection("internalProducts").doc(productId);
    const adminsSnap = await db.collection("teamMembers").where("role", "==", "admin").get();
    if (adminsSnap.empty) {
      return res.status(503).json({ error: "Admin account configuration is incomplete." });
    }
    const [productSnap, internalSnap] = await Promise.all([productRef.get(), internalRef.get()]);
    if (!productSnap.exists || !productSnap.data().published) {
      return res.status(404).json({ error: "এই পণ্যটি এখন অর্ডারের জন্য উপলভ্য নয়।" });
    }

    const product = productSnap.data();
    const internal = internalSnap.exists ? internalSnap.data() : {};
    const allowedSizes = Array.isArray(product.sizes) ? product.sizes.map(x => clean(x, 30)) : [];
    const allowedColors = Array.isArray(product.colors) ? product.colors.map(x => clean(x, 40)) : [];
    if ((allowedSizes.length && !size) || (size && !allowedSizes.includes(size))) {
      return res.status(400).json({ error: "নির্বাচিত সাইজটি এই পণ্যের জন্য বৈধ নয়।" });
    }
    if ((allowedColors.length && !color) || (color && !allowedColors.includes(color))) {
      return res.status(400).json({ error: "নির্বাচিত রংটি এই পণ্যের জন্য বৈধ নয়।" });
    }
    const unitPrice = Number(product.offerPrice ?? product.price);
    const unitCost = Number(internal.cost ?? 0);
    if (!Number.isFinite(unitPrice) || unitPrice <= 0 || !Number.isFinite(unitCost) || unitCost < 0) {
      return res.status(400).json({ error: "পণ্যের মূল্য/ক্রয়মূল্য Admin-কে সম্পূর্ণ করতে হবে।" });
    }

    const orderRef = db.collection("storeOrders").doc(orderId);
    const adminRefs = adminsSnap.docs.map(doc => ({
      uid: doc.id,
      orderRef: db.collection("users").doc(doc.id).collection("orders").doc(orderId),
      notificationRef: db.collection("adminNotifications").doc(doc.id).collection("items").doc(orderId)
    }));

    const result = await db.runTransaction(async tx => {
      const existing = await tx.get(orderRef);
      if (existing.exists) return { duplicate: true, total: Number(existing.data().total || 0) };

      const existingManagerOrders = await Promise.all(adminRefs.map(x => tx.get(x.orderRef)));
      if (existingManagerOrders.some(x => x.exists)) return { duplicate: true };

      const now = new Date().toISOString();
      const totalPrice = Math.round(unitPrice * quantity * 100) / 100;
      const shipping = Math.max(0, Number(product.deliveryCharge || 0));
      const order = {
        id: orderId, source: "seller-store", sourceStoreOrderId: orderId,
        name, phone, productName: clean(product.name, 120), size, color,
        details: note, category: clean(product.category || "অন্যান্য", 40),
        courier: "", price: totalPrice, cost: Math.round(unitCost * quantity * 100) / 100,
        shipping, courierCost: 0, returnCost: 0, paid: 0,
        payment, status: "Pending", address: [division, district, upazila, address].join(", "),
        date: now, payments: [], quantity
      };
      tx.create(orderRef, {
        orderId, productId, name, phone, division, district, upazila, address,
        productName: order.productName, quantity, size, color, note, price: totalPrice, shipping, total: totalPrice + shipping,
        payment, status: "Pending", customerUid, createdAt: admin.firestore.FieldValue.serverTimestamp()
      });
      adminRefs.forEach((target, i) => {
        tx.create(target.orderRef, order);
        tx.create(target.notificationRef, {
          type: "new-store-order", orderId, title: "নতুন অনলাইন অর্ডার",
          message: name + " — " + order.productName,
          createdAt: admin.firestore.FieldValue.serverTimestamp(), read: false
        });
      });
      return { duplicate: false, total: totalPrice + shipping };
    });

    return res.status(200).json({ ok: true, orderId, duplicate: result.duplicate, total: result.total ?? null });
  } catch (error) {
    console.error("Store order error:", error);
    return res.status(500).json({ error: "অর্ডার জমা করা যায়নি। পরে আবার চেষ্টা করুন।" });
  }
};
