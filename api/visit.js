export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ ok: false });
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!botToken || !chatId) return res.status(200).json({ ok: false });
  const { page, ref } = req.body || {};
  const country = req.headers["x-vercel-ip-country"] || "Unknown";
  const city = req.headers["x-vercel-ip-city"] ? decodeURIComponent(req.headers["x-vercel-ip-city"]) : "";
  const ua = req.headers["user-agent"] || "";
  const ip = (req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "Unknown";
  const device = /Mobile|Android|iPhone/i.test(ua) ? "📱 Mobile" : "💻 Desktop";
  await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text: `👀 New visitor on Rudro.me\n🌍 ${city ? city + ", " : ""}${country}\n${device}\n🔌 IP: ${ip}\n📄 Page: ${page || "/"}${ref ? `\n🔗 From: ${ref}` : ""}\n\n🚫 Block: /block ${ip} · Unblock: /unblock ${ip}`,
    }),
  }).catch(() => {});
  return res.status(200).json({ ok: true });
}
