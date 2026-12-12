async function geo(ip){try{const r=await fetch(`http://ip-api.com/json/${ip}?fields=status,country,regionName,city,district,zip,lat,lon,isp,org`);const g=await r.json();if(g.status!=="success")return "";return `\n📍 ${[g.city,g.district,g.regionName,g.zip,g.country].filter(Boolean).join(", ")}\n🗺️ https://maps.google.com/?q=${g.lat},${g.lon}\n🏢 ${g.isp||g.org||""}`;}catch{return "";}}
export default async function handler(req, res) {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;

  // Approved reviews: Rudro replies /approve to the review message in Telegram
  if (req.method === "GET") {
    if (!botToken) return res.status(200).json({ reviews: [] });
    try {
      const r = await fetch(`https://api.telegram.org/bot${botToken}/getUpdates?limit=100`);
      const d = await r.json();
      const reviews = [];
      for (const u of d.result || []) {
        const m = u.message;
        if (!m || String(m.chat.id) !== String(chatId) || !m.text) continue;
        const cmd = m.text.trim().match(/^\/(approve|delete)\b/i);
        if (!cmd) continue;
        const src = m.reply_to_message?.text || "";
        const name = (src.match(/👤 (.+?)(?: \((.+?)\))?\n/) || [])[1];
        const role = (src.match(/👤 .+? \((.+?)\)\n/) || [])[1] || "Visitor";
        const stars = (src.match(/(⭐+) · (.+)/) || [])[1]?.length || 5;
        const service = (src.match(/⭐+ · (.+)/) || [])[1] || "General";
        const text = (src.match(/"([\s\S]+?)"/) || [])[1];
        if (Date.now() / 1000 - m.date < 900 && !(globalThis.__rvDone ||= new Set()).has(m.message_id)) {
          globalThis.__rvDone.add(m.message_id);
          fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, { method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ chat_id: chatId, reply_to_message_id: m.message_id,
              text: cmd[1].toLowerCase() === "approve" ? "✅ Review published successfully" : "✅ Review deleted successfully" }) }).catch(() => {});
        }
        if (name && text) {
          const key = m.reply_to_message.message_id;
          const existing = reviews.findIndex((r) => r.key === key);
          if (existing >= 0) reviews.splice(existing, 1);
          if (cmd[1].toLowerCase() === "approve")
            reviews.push({ id: m.message_id, key, name, role, stars, service, text });
        }
      }
      return res.status(200).json({ reviews: reviews.reverse() });
    } catch {
      return res.status(200).json({ reviews: [] });
    }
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
        chat_id: chatId,
        text: `⭐ New review for Rudro.me\n👤 ${name}${role ? ` (${role})` : ""}\n${stars} · ${service || "General"}\n\n"${text}"\n\n🌍 ${city ? city + ", " : ""}${country}\n🔌 IP: ${ip}${await geo(ip)}\n\n↩️ Reply /approve to publish · /delete to remove · ignore to reject`,
      }),
    }).catch(() => {});
  }
  return res.status(200).json({ ok: true });
}
