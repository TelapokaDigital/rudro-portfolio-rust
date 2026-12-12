async function geo(ip){try{const r=await fetch(`http://ip-api.com/json/${ip}?fields=status,country,regionName,city,district,zip,lat,lon,isp,org`);const g=await r.json();if(g.status!=="success")return "";return `\n📍 ${[g.city,g.district,g.regionName,g.zip,g.country].filter(Boolean).join(", ")}\n🗺️ <a href="https://maps.google.com/?q=${g.lat},${g.lon}">Open in Google Maps</a>\n🏢 ${g.isp||g.org||""}`;}catch{return "";}}
export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ ok: false });
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!botToken || !chatId) return res.status(200).json({ ok: false });
  const { page, ref, lat, lon, ua: bodyUa, platform, model } = req.body || {};
  const country = req.headers["x-vercel-ip-country"] || "Unknown";
  const city = req.headers["x-vercel-ip-city"] ? decodeURIComponent(req.headers["x-vercel-ip-city"]) : "";
  const ua = req.headers["user-agent"] || "";
  const ip = (req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "Unknown";
  const device = /Mobile|Android|iPhone/i.test(ua) ? "📱 Mobile" : "💻 Desktop";
  await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId, parse_mode: "HTML", disable_web_page_preview: true,
      text: `👀 <b>New visitor — Rudro.me</b>\n🌍 ${city ? city + ", " : ""}${country}\n${device}\n🔌 IP: ${ip}${await geo(ip)}\n📄 Page: ${page || "/"}${ref ? `\n🔗 From: ${ref}` : ""}\n\n🚫 <code>/block ${ip}</code>\n✅ <code>/unblock ${ip}</code>`,
    }),
  }).catch(() => {});
  return res.status(200).json({ ok: true });
}
