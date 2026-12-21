import { loadState, saveState, tgSend, esc } from "./_state.js";
import crypto from "node:crypto";
const CANONICAL = "https://rudro-portfolio-rust.vercel.app/api/webhook";
function secret(botToken, chatId){ return crypto.createHash("sha256").update(`${botToken}:${chatId}:webhook`).digest("hex"); }
export default async function handler(req, res) {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!botToken || !chatId) return res.status(200).json({ ok: true });
  if (req.method === "GET") {
    if (req.query.setup) {
      const r = await fetch(`https://api.telegram.org/bot${botToken}/setWebhook`, {
        method: "POST", headers: { "Content-Type": "application/json" }, signal: AbortSignal.timeout(8000),
        body: JSON.stringify({ url: CANONICAL, allowed_updates: ["message"], secret_token: secret(botToken, chatId) }),
      }).then(x => x.json()).catch(() => ({}));
      return res.status(200).json({ ok: !!r.ok });
    }
    return res.status(404).json({ error: "Not found" });
  }
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  const given = String(req.headers["x-telegram-bot-api-secret-token"] || "");
  const want = secret(botToken, chatId);
  const a = Buffer.from(given), b = Buffer.from(want);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return res.status(401).json({ ok: false });
  const m = req.body?.message;
  if (!m || String(m.chat.id) !== String(chatId) || String(m.from?.id) !== String(chatId) || !m.text) return res.status(200).json({ ok: true });
  const t = m.text.trim().replace(/^\/(\w+)@\S+/,"/$1");
  const state = await loadState(botToken, chatId);
  let reply = null, changed = false;
  if (/^\/(help|commands|start)\b/i.test(t)) {
    reply = "🤖 <b>Rudro.me Bot Commands</b>\n\n⭐ <b>Review:</b> review message e Reply → <code>/approve</code> ba <code>/delete</code>\n🚫 <b>Block:</b> <code>/block IP</code>\n✅ <b>Unblock:</b> <code>/unblock IP</code>\n💬 <b>Chat takeover:</b> visitor message e Reply\n🤖 <b>Lucy back:</b> Reply → <code>/ai</code>";
  } else if (/^\/reviews\b/i.test(t)) {
    reply = "⭐ <b>Published reviews</b>\n" + (state.reviews.map((r,i)=>`${i+1}. ${esc(r.name)} — ${esc(r.service)}`).join("\n") || "None");
  }
  const block = t.match(/^\/(block|unblock)\s+(\S+)/i);
  const ipOk = block && /^[0-9a-fA-F:.]{3,45}$/.test(block[2]) && block[2] !== "__proto__";
  if (block && !ipOk) {
    reply = "⚠️ Valid IP dau, jemon <code>/block 1.2.3.4</code>";
  } else if (block) {
    if (block[1].toLowerCase() === "block") state.blocks[block[2]] = true;
    else delete state.blocks[block[2]];
    reply = block[1].toLowerCase() === "block" ? `✅ Blocked successfully: ${esc(block[2])}` : `✅ Unblocked successfully: ${esc(block[2])}`;
    changed = true;
  } else if (/^\/(approve|delete)\b/i.test(t) && m.reply_to_message?.from?.is_bot && m.reply_to_message?.text?.includes("New review")) {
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
  } else if (m.reply_to_message?.from?.is_bot && m.reply_to_message?.text?.includes("Portfolio chat #")) {
    const sid = (m.reply_to_message.text.match(/#([A-Za-z0-9-]{8,40})/) || [])[1];
    if (sid && sid !== "__proto__") {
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
  if (!reply && /^\//.test(t)) reply = "⚠️ <b>Command bujhlam na</b>\n\n⭐ Review: message e Reply → <code>/approve</code> / <code>/delete</code>\n🚫 <code>/block IP</code> · ✅ <code>/unblock IP</code>\n📋 Shob command: <code>/help</code>";
  if (changed) { const ok = await saveState(botToken, chatId, state); if (!ok) reply = "⚠️ Save hoyni, abar try koro"; }
  if (reply) await tgSend(botToken, chatId, reply, m.message_id);
  return res.status(200).json({ ok: true });
}
