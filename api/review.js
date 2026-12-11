export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ ok: false });
  const { name, role, rating, text, service } = req.body || {};
  if (!name || !text || text.length > 1000) return res.status(400).json({ ok: false });
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  const ip = (req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "Unknown";
  const country = req.headers["x-vercel-ip-country"] || "Unknown";
  const city = req.headers["x-vercel-ip-city"] ? decodeURIComponent(req.headers["x-vercel-ip-city"]) : "";
  const stars = "⭐".repeat(Math.min(5, Math.max(1, Number(rating) || 5)));
  if (botToken && chatId) {
    await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: `⭐ New review for Rudro.me\n👤 ${name}${role ? ` (${role})` : ""}\n${stars} · ${service || "General"}\n\n"${text}"\n\n🌍 ${city ? city + ", " : ""}${country}\n🔌 IP: ${ip}\n\nReply /approve to publish it on the site`,
      }),
    }).catch(() => {});
  }
  return res.status(200).json({ ok: true });
}
