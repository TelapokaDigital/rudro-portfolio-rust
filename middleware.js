export const config = { matcher: ["/"] };

export default async function middleware(req) {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!botToken || !chatId) return;
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim();
  if (!ip) return;
  try {
    const r = await fetch(`https://api.telegram.org/bot${botToken}/getUpdates?limit=50`);
    const d = await r.json();
    if (!d.ok) return;
    let blocked = false;
    for (const u of d.result) {
      const m = u.message;
      if (!m || String(m.chat.id) !== String(chatId) || !m.text) continue;
      const match = m.text.trim().match(/^\/(block|unblock)\s+(\S+)/i);
      if (match && match[2] === ip) blocked = match[1].toLowerCase() === "block";
    }
    if (blocked) {
      return new Response(
        `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Blocked 🌚</title>
        <style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#07110d;color:#f2f7ee;font-family:system-ui;text-align:center;padding:24px}
        .moon{font-size:110px;animation:bounce 1.6s ease-in-out infinite}@keyframes bounce{0%,100%{transform:translateY(0) rotate(-6deg)}50%{transform:translateY(-24px) rotate(6deg)}}
        h1{font-size:2.2rem;margin:10px 0}p{color:#9db8a4;line-height:1.6}</style></head>
        <body><div><div class="moon">🌚</div><h1>Oops! You're blocked</h1>
        <p>Rudro has blocked your IP from Rudro.me.<br>Think it's a mistake? Beg nicely on Telegram 😄</p></div></body></html>`,
        { status: 403, headers: { "Content-Type": "text/html; charset=utf-8" } }
      );
    }
  } catch {}
}
