import { loadState, saveState, tgSend } from "./state.js";
export default async function handler(req, res) {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (req.method === "GET") {
    // one-time setup: /api/webhook?setup=1
    if (req.query.setup && botToken) {
      const url = `https://${req.headers.host}/api/webhook`;
      const r = await fetch(`https://api.telegram.org/bot${botToken}/setWebhook`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url, allowed_updates: ["message"] }),
      }).then(x => x.json()).catch(() => ({}));
      return res.status(200).json(r);
    }
    if (req.query.info && botToken) {
      const r = await fetch(`https://api.telegram.org/bot${botToken}/getWebhookInfo`).then(x => x.json()).catch(() => ({}));
      return res.status(200).json(r);
    }
    return res.status(200).json({ ok: true });
  }
  const m = req.body?.message;
  if (!m || String(m.chat.id) !== String(chatId) || !m.text) return res.status(200).json({ ok: true });
  const t = m.text.trim();
  const state = await loadState(botToken, chatId);
  let reply = null, changed = false;
  const block = t.match(/^\/(block|unblock)\s+(\S+)/i);
  if (block) {
    if (block[1].toLowerCase() === "block") state.blocks[block[2]] = true;
    else delete state.blocks[block[2]];
    reply = block[1].toLowerCase() === "block" ? `✅ Blocked successfully: ${block[2]}` : `✅ Unblocked successfully: ${block[2]}`;
    changed = true;
  } else if (/^\/(approve|delete)\b/i.test(t) && m.reply_to_message?.text?.includes("New review")) {
    const src = m.reply_to_message.text, key = m.reply_to_message.message_id;
    const idx = state.reviews.findIndex(r => r.key === key);
    if (/^\/delete/i.test(t)) { if (idx >= 0) state.reviews.splice(idx, 1); reply = "✅ Review deleted successfully"; }
    else {
      if (idx < 0) {
        const name = (src.match(/👤 (.+?)(?: \((.+?)\))?\n/) || [])[1];
        const role = (src.match(/👤 .+? \((.+?)\)\n/) || [])[1] || "Visitor";
        const stars = (src.match(/(⭐+) · (.+)/) || [])[1]?.length || 5;
        const service = (src.match(/⭐+ · (.+)/) || [])[1] || "General";
        const text = (src.match(/"([\s\S]+?)"/) || [])[1];
        if (name && text) state.reviews.push({ id: m.message_id, key, name, role, stars, service, text });
      }
      reply = "✅ Review published successfully";
    }
    changed = true;
  } else if (m.reply_to_message?.text?.includes("Portfolio chat #")) {
    const sid = (m.reply_to_message.text.match(/#(\S+)/) || [])[1];
    if (sid) {
      state.chats[sid] = state.chats[sid] || { replies: [] };
      if (/^\/(ai|lucy)\b/i.test(t)) { state.chats[sid].humanUntil = 0; reply = "✅ Lucy is back on this chat"; }
      else {
        state.chats[sid].humanUntil = Date.now() / 1000 + 300;
        state.chats[sid].replies.push({ id: m.message_id, text: t });
        reply = "✅ Takeover successful, Lucy paused";
      }
      changed = true;
    }
  }
  if (!reply && /^\//.test(t)) reply = "⚠️ Command bujhlam na. /approve /delete review message e reply diye, /block IP, /unblock IP";
  if (changed) await saveState(botToken, chatId, state);
  if (reply) await tgSend(botToken, chatId, reply, m.message_id);
  return res.status(200).json({ ok: true });
}
