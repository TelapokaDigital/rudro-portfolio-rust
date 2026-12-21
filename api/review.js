import { loadState, esc, clean, clientIp, rateLimit } from "./_state.js";
export default async function handler(req, res) {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  res.setHeader("X-Content-Type-Options","nosniff");
  if (req.method === "GET") {
    if (!botToken) return res.status(200).json({ reviews: [] });
    const state = await loadState(botToken, chatId);
    const reviews = [...state.reviews].reverse().map(({name,role,stars,service,text})=>({name,role,stars,service,text}));
    return res.status(200).json({ reviews });
  }
  if (req.method !== "POST") return res.status(405).json({ ok: false });
  if (!rateLimit("review:"+clientIp(req), 3, 3600000)) return res.status(429).json({ ok:false, error:"Too many reviews, try later" });
  const name=clean(req.body?.name,60), role=clean(req.body?.role,40)||"Visitor", service=clean(req.body?.service,40)||"General";
  const text = typeof req.body?.text==="string" ? req.body.text.trim().slice(0,1000) : "";
  if (!name || !text) return res.status(400).json({ ok: false });
  const ip = clientIp(req) || "Unknown";
  const country = clean(req.headers["x-vercel-ip-country"],60) || "Unknown";
  let city=""; try{ city=decodeURIComponent(req.headers["x-vercel-ip-city"]||""); }catch{}
  const stars = "⭐".repeat(Math.min(5, Math.max(1, Number(req.body?.rating) || 5)));
  if (botToken && chatId) {
    const state = await loadState(botToken, chatId);
    if (state.blocks?.[ip]) return res.status(403).json({ ok:false });
    await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: "POST", headers: { "Content-Type": "application/json" }, signal: AbortSignal.timeout(8000),
      body: JSON.stringify({ chat_id: chatId, parse_mode: "HTML", disable_web_page_preview: true,
        text: `⭐ <b>New review — Rudro.me</b>\n👤 ${esc(name)} (${esc(role)})\n${stars} · ${esc(service)}\n\n"${esc(text)}"\n\n🌍 ${esc(city?city+", ":"")}${esc(country)}\n🔌 IP: ${esc(ip)}\n\n↩️ Reply <code>/approve</code> publish · <code>/delete</code> remove` }),
    }).catch(() => {});
  }
  return res.status(200).json({ ok: true });
}
