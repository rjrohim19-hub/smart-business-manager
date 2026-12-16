const admin = require("firebase-admin");
const consumeRateLimit = require("../lib/rate-limit");

function getDb() {
  if (!process.env.FIREBASE_SERVICE_ACCOUNT) throw new Error("FIREBASE_SERVICE_ACCOUNT is not configured");
  if (!admin.apps.length) {
    admin.initializeApp({
      credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT))
    });
  }
  return admin.firestore();
}

function clean(value, max = 700) {
  return String(value ?? "").replace(/[<>]/g, "").trim().slice(0, max);
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const apiKey = process.env.TAVILY_API_KEY;
  if (!apiKey) {
    return res.status(503).json({
      error: "ওয়েব সার্চ এখনো চালু হয়নি। Vercel Environment Variables-এ TAVILY_API_KEY যোগ করতে হবে।"
    });
  }

  try {
    const db = getDb();
    const shortLimit = await consumeRateLimit(db, req, "business-web-search-10m", 12, 10 * 60 * 1000);
    if (!shortLimit.allowed) {
      res.setHeader("Retry-After", String(shortLimit.retryAfter));
      return res.status(429).json({ error: "অল্প সময়ে অনেক সার্চ হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।" });
    }
    const dailyLimit = await consumeRateLimit(db, req, "business-web-search-daily", 30, 24 * 60 * 60 * 1000);
    if (!dailyLimit.allowed) {
      res.setHeader("Retry-After", String(dailyLimit.retryAfter));
      return res.status(429).json({ error: "আজকের ওয়েব সার্চ সীমা শেষ। আগামীকাল আবার চেষ্টা করুন।" });
    }

    const body = req.body && typeof req.body === "object" ? req.body : {};
    const question = clean(body.question, 700);
    if (!question) return res.status(400).json({ error: "প্রশ্ন লিখুন।" });

    const upstream = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(18000),
      body: JSON.stringify({
        api_key: apiKey,
        query: question,
        search_depth: "basic",
        topic: "general",
        max_results: 5,
        include_answer: "basic",
        include_raw_content: false,
        include_images: false
      })
    });

    if (!upstream.ok) {
      const detail = await upstream.text().catch(() => "");
      console.error("Business web search provider:", upstream.status, detail.slice(0, 500));
      return res.status(502).json({ error: "ওয়েব সার্চ সেবা এই মুহূর্তে উত্তর দিতে পারছে না। পরে আবার চেষ্টা করুন।" });
    }

    const data = await upstream.json();
    const sources = (Array.isArray(data.results) ? data.results : [])
      .slice(0, 5)
      .map(item => ({
        title: clean(item.title, 180),
        url: /^https?:\/\//i.test(String(item.url || "")) ? String(item.url) : "",
        snippet: clean(item.content, 420)
      }))
      .filter(item => item.url);

    const answer = clean(data.answer, 3500);
    if (!answer && !sources.length) {
      return res.status(404).json({ error: "নির্ভরযোগ্য ওয়েব ফলাফল পাওয়া যায়নি। প্রশ্নটি একটু অন্যভাবে লিখুন।" });
    }

    return res.status(200).json({
      answer: answer || "সার্চে কিছু প্রাসঙ্গিক পেজ পাওয়া গেছে। নিচের সূত্রগুলো দেখে তথ্য যাচাই করুন।",
      sources
    });
  } catch (error) {
    console.error("Business web search failed:", error);
    return res.status(503).json({ error: "ওয়েব সার্চে সাময়িক সমস্যা হয়েছে। ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।" });
  }
};
