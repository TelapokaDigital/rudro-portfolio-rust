export async function loadState(botToken, chatId) {
  const fallback = { reviews: [
    { id: 32, key: 31, name: "Nasifa Akter", role: "CEO", stars: 5, service: "General", text: "Feeling great to work with Rudro" },
  ], blocks: {}, chats: {} };
  try {
    const r = await fetch(`https://api.telegram.org/bot${botToken}/getChat?chat_id=${chatId}`);
    const d = await r.json();
    const pin = d.result?.pinned_message?.text || "";
    const m = pin.match(/STATE_JSON:(\{.*\})/s);
    if (m) { const s = JSON.parse(m[1]); return { ...fallback, ...s }; }
    const old = pin.match(/REVIEWS_JSON:(\[.*\])/s);
    if (old) fallback.reviews = JSON.parse(old[1]);
  } catch {}
  return fallback;
}
export async function saveState(botToken, chatId, state) {
  const sent = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text: `📌 <tg-spoiler>STATE_JSON:${JSON.stringify(state)}</tg-spoiler>`, parse_mode: "HTML", disable_notification: true }),
  }).then(r => r.json()).catch(() => ({}));
  if (sent.result?.message_id) {
    await fetch(`https://api.telegram.org/bot${botToken}/pinChatMessage`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, message_id: sent.result.message_id, disable_notification: true }),
    }).catch(() => {});
  }
}
export async function tgSend(botToken, chatId, text, replyTo) {
  await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text, parse_mode: "HTML", disable_web_page_preview: true,
      ...(replyTo ? { reply_to_message_id: replyTo } : {}) }),
  }).catch(() => {});
}
export const esc = (s) => String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
