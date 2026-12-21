export const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
export const clean = (s, max) => typeof s === "string" ? s.replace(/[\r\n]+/g, " ").trim().slice(0, max) : "";
const T = (ms=8000) => AbortSignal.timeout(ms);
export function clientIp(req){ const h=req.headers||{}; return String(h["x-real-ip"]||h["x-forwarded-for"]||"").split(",")[0].trim(); }
const rl = globalThis.__rl || (globalThis.__rl = new Map());
export function rateLimit(key, limit, windowMs){
  const now=Date.now(); const arr=(rl.get(key)||[]).filter(t=>now-t<windowMs);
  if(arr.length>=limit){ rl.set(key,arr); return false; }
  arr.push(now); rl.set(key,arr);
  if(rl.size>5000) rl.clear();
  return true;
}
export async function loadState(botToken, chatId) {
  const fallback = { reviews: [
    { id: 32, key: 31, name: "Nasifa Akter", role: "CEO", stars: 5, service: "General", text: "Feeling great to work with Rudro" },
  ], blocks: {}, chats: {} };
  try {
    const r = await fetch(`https://api.telegram.org/bot${botToken}/getChat?chat_id=${chatId}`, { signal: T() });
    const d = await r.json();
    const pin = d.result?.pinned_message?.text || "";
    const b = pin.match(/STATE_B64:([A-Za-z0-9+/=]+)/);
    if (b) { const s = JSON.parse(Buffer.from(b[1], "base64").toString("utf8")); return { ...fallback, ...s, _ok:true }; }
    const m = pin.match(/STATE_JSON:(\{.*\})/s);
    if (m) { const s = JSON.parse(m[1]); return { ...fallback, ...s, _ok:true }; }
    const old = pin.match(/REVIEWS_JSON:(\[.*\])/s);
    if (old) fallback.reviews = JSON.parse(old[1]);
    return { ...fallback, _ok:true };
  } catch { return { ...fallback, _ok:false }; }
}
export async function saveState(botToken, chatId, state) {
  if (state._ok === false) return false;
  const { _ok, ...s } = state;
  // prune to stay under Telegram message limit
  const chatKeys = Object.keys(s.chats||{});
  if (chatKeys.length > 30) for (const k of chatKeys.slice(0, chatKeys.length-30)) delete s.chats[k];
  for (const k of Object.keys(s.chats||{})) if (s.chats[k].replies?.length > 20) s.chats[k].replies = s.chats[k].replies.slice(-20);
  const b64 = Buffer.from(JSON.stringify(s), "utf8").toString("base64");
  if (b64.length > 3800) { s.chats = {}; }
  const payload = Buffer.from(JSON.stringify(s), "utf8").toString("base64");
  const sent = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
    method: "POST", headers: { "Content-Type": "application/json" }, signal: T(),
    body: JSON.stringify({ chat_id: chatId, text: `📌 <tg-spoiler>STATE_B64:${payload}</tg-spoiler>`, parse_mode: "HTML", disable_notification: true }),
  }).then(r => r.json()).catch(() => ({}));
  if (!sent.result?.message_id) return false;
  await fetch(`https://api.telegram.org/bot${botToken}/pinChatMessage`, {
    method: "POST", headers: { "Content-Type": "application/json" }, signal: T(),
    body: JSON.stringify({ chat_id: chatId, message_id: sent.result.message_id, disable_notification: true }),
  }).catch(() => {});
  return true;
}
export async function tgSend(botToken, chatId, text, replyTo) {
  const r = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
    method: "POST", headers: { "Content-Type": "application/json" }, signal: T(),
    body: JSON.stringify({ chat_id: chatId, text: String(text).slice(0,4000), parse_mode: "HTML", disable_web_page_preview: true,
      ...(replyTo ? { reply_to_message_id: replyTo } : {}) }),
  }).then(x=>x.json()).catch(() => ({}));
  return !!r.ok;
}
