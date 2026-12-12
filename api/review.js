async function geo(ip){try{const r=await fetch(`http://ip-api.com/json/${ip}?fields=status,country,regionName,city,district,zip,lat,lon,isp,org`);const g=await r.json();if(g.status!=="success")return "";return `\n📍 ${[g.city,g.district,g.regionName,g.zip,g.country].filter(Boolean).join(", ")}\n🗺️ https://maps.google.com/?q=${g.lat},${g.lon}\n🏢 ${g.isp||g.org||""}`;}catch{return "";}}
export default async function handler(req, res) {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;

  // Approved reviews stored in pinned Telegram message (permanent)
  if (req.method === "GET") {
    if (!botToken) return res.status(200).json({ reviews: [] });
    try {
      const [chatR, updR] = await Promise.all([
        fetch(`https://api.telegram.org/bot${botToken}/getChat?chat_id=${chatId}`).then(r => r.json()).catch(() => ({})),
        fetch(`https://api.telegram.org/bot${botToken}/getUpdates?limit=30`).then(r => r.json()).catch(() => ({})),
      ]);
      let stored = [
        { id: 32, key: 31, name: "Nasifa Akter", role: "CEO", stars: 5, service: "General", text: "Feeling great to work with Rudro" },
        { id: 159, key: 158, name: "Sojib Hossen", role: "Client", stars: 5, service: "App Development", text: "Very nice and professional work ☺️" },
      ];
      const pin = chatR.result?.pinned_message?.text || "";
      const pinMatch = pin.match(/REVIEWS_JSON:(\[.*\])/s);
      if (pinMatch) { try { const parsed = JSON.parse(pinMatch[1]); if (Array.isArray(parsed)) for (const r of parsed) if (!stored.find(s => s.key === r.key)) stored.push(r); } catch {} }
      // seed from old approved if storage empty
      let changed = false;
      for (const u of updR.result || []) {
        const m = u.message;
        if (!m || String(m.chat.id) !== String(chatId) || !m.text) continue;
        const cmd = m.text.trim().match(/^\/(approve|delete)\b/i);
        if (!cmd || !m.reply_to_message) continue;
        const key = m.reply_to_message.message_id;
        const src = m.reply_to_message.text || "";
        if (!src.includes("New review")) continue;
        const exists = stored.findIndex(r => r.key === key);
        if (cmd[1].toLowerCase() === "delete") {
          if (exists >= 0) { stored.splice(exists, 1); changed = true; }
        } else if (exists < 0) {
          const name = (src.match(/👤 (.+?)(?: \((.+?)\))?\n/) || [])[1];
          const role = (src.match(/👤 .+? \((.+?)\)\n/) || [])[1] || "Visitor";
          const stars = (src.match(/(⭐+) · (.+)/) || [])[1]?.length || 5;
          const service = (src.match(/⭐+ · (.+)/) || [])[1] || "General";
          const text = (src.match(/"([\s\S]+?)"/) || [])[1];
          if (name && text) { stored.push({ id: m.message_id, key, name, role, stars, service, text }); changed = true; }
        }
        if (Date.now() / 1000 - m.date < 900 && !(globalThis.__rvDone ||= new Set()).has(m.message_id)) {
          globalThis.__rvDone.add(m.message_id);
          fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, { method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ chat_id: chatId, reply_to_message_id: m.message_id,
              text: cmd[1].toLowerCase() === "approve" ? "✅ Review published successfully" : "✅ Review deleted successfully" }) }).catch(() => {});
        }
      }
      if (changed) {
        const sent = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, { method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ chat_id: chatId, text: `📌 REVIEWS_JSON:${JSON.stringify(stored)}`, disable_notification: true }) }).then(r => r.json()).catch(() => ({}));
        if (sent.result?.message_id) {
          await fetch(`https://api.telegram.org/bot${botToken}/pinChatMessage`, { method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ chat_id: chatId, message_id: sent.result.message_id, disable_notification: true }) }).catch(() => {});
        }
      }
      return res.status(200).json({ reviews: [...stored].reverse() });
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
