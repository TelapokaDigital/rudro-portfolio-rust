import { esc, clean, clientIp, rateLimit } from "./_state.js";
export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ ok: false });
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!botToken || !chatId) return res.status(200).json({ ok: false });
  const ip = clientIp(req) || "Unknown";
  if (!rateLimit("visit:"+ip, 1, 600000)) return res.status(200).json({ ok: true });
  const page=clean(req.body?.page,200)||"/", ref=clean(req.body?.ref,300);
  const country = clean(req.headers["x-vercel-ip-country"],60) || "Unknown";
  let city=""; try{ city=decodeURIComponent(req.headers["x-vercel-ip-city"]||""); }catch{}
  const device = /Mobile|Android|iPhone/i.test(req.headers["user-agent"]||"") ? "📱 Mobile" : "💻 Desktop";
  await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
    method: "POST", headers: { "Content-Type": "application/json" }, signal: AbortSignal.timeout(8000),
    body: JSON.stringify({ chat_id: chatId, parse_mode: "HTML", disable_web_page_preview: true,
      text: `👀 <b>New visitor — Rudro.me</b>\n🌍 ${esc(city?city+", ":"")}${esc(country)}\n${device}\n🔌 IP: ${esc(ip)}\n📄 Page: ${esc(page)}${ref?`\n🔗 From: ${esc(ref)}`:""}\n\n🚫 <code>/block ${esc(ip)}</code>\n✅ <code>/unblock ${esc(ip)}</code>` }),
  }).catch(() => {});
  return res.status(200).json({ ok: true });
}
