import { loadState, esc } from "./state.js";
async function geo(ip){try{const r=await fetch(`http://ip-api.com/json/${ip}?fields=status,country,regionName,city,district,zip,lat,lon,isp,org`);const g=await r.json();if(g.status!=="success")return "";return `\n📍 ${[g.city,g.district,g.regionName,g.zip,g.country].filter(Boolean).join(", ")}\n🗺️ <a href="https://maps.google.com/?q=${g.lat},${g.lon}">Open in Google Maps</a>\n🏢 ${g.isp||g.org||""}`;}catch{return "";}}
export default async function handler(req, res) {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;

  if (req.method === "GET") {
    if (!botToken) return res.status(200).json({ reviews: [] });
    const state = await loadState(botToken, chatId);
    return res.status(200).json({ reviews: [...state.reviews].reverse() });
  }

  if (req.method !== "POST") return res.status(405).json({ ok: false });
  const { name, role, rating, text, service } = req.body || {};
  if (!name || !text || text.length > 1000) return res.status(400).json({ ok: false });
  const ip = (req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "Unknown";
  const country = req.headers["x-vercel-ip-country"] || "Unknown";
  const city = req.headers["x-vercel-ip-city"] ? decodeURIComponent(req.headers["x-vercel-ip-city"]) : "";
  const stars = "⭐".repeat(Math.min(5, Math.max(1, Number(rating) || 5)));
  if (botToken && chatId) {
    await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId, parse_mode: "HTML", disable_web_page_preview: true,
        text: `⭐ <b>New review — Rudro.me</b>\n👤 ${name}${role ? ` (${role})` : ""}\n${stars} · ${service || "General"}\n\n"${text}"\n\n🌍 ${city ? city + ", " : ""}${country}\n🔌 IP: ${ip}${await geo(ip)}\n\n↩️ Reply <code>/approve</code> publish · <code>/delete</code> remove`,
      }),
    }).catch(() => {});
  }
  return res.status(200).json({ ok: true });
}
