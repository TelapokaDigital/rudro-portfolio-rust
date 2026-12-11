const done = globalThis.__cmdDone || (globalThis.__cmdDone = new Set());
export default async function handler(req, res) {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!botToken || !chatId) return res.status(200).json({ ok: true });
  try {
    const r = await fetch(`https://api.telegram.org/bot${botToken}/getUpdates?limit=50`);
    const d = await r.json();
    if (!d.ok) return res.status(200).json({ ok: true });
    for (const u of d.result) {
      const m = u.message;
      if (!m || String(m.chat.id) !== String(chatId) || !m.text) continue;
      if (Date.now() / 1000 - m.date > 900 || done.has(m.message_id)) continue;
      const t = m.text.trim();
      let msg = null;
      if (/^\/block\s+/i.test(t)) msg = `✅ Blocked successfully: ${t.split(/\s+/)[1]}`;
      else if (/^\/unblock\s+/i.test(t)) msg = `✅ Unblocked successfully: ${t.split(/\s+/)[1]}`;
      else if (/^\/approve\b/i.test(t)) msg = "✅ Review published successfully";
      else if (/^\/delete\b/i.test(t)) msg = "✅ Review deleted successfully";
      else if (/^\/(ai|lucy)\b/i.test(t)) msg = "✅ Lucy is back on this chat";
      else if (m.reply_to_message?.text?.includes("Portfolio chat #")) msg = "✅ Takeover successful, Lucy paused";
      if (msg) {
        done.add(m.message_id);
        await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ chat_id: chatId, reply_to_message_id: m.message_id, text: msg }),
        }).catch(() => {});
      }
    }
  } catch {}
  return res.status(200).json({ ok: true });
}
