export const config = { matcher: ["/", "/api/chat", "/api/review", "/api/visit", "/Cargo.toml", "/Cargo.lock", "/src/:path*", "/middleware.js", "/README.md", "/vercel.json"] };

export default async function middleware(req) {
  const p = new URL(req.url).pathname;
  if (p === "/Cargo.toml" || p === "/Cargo.lock" || p.startsWith("/src/") || p === "/middleware.js" || p === "/README.md" || p === "/vercel.json") {
    return new Response("Not found", { status: 404, headers: { "Content-Type": "text/plain", "X-Content-Type-Options": "nosniff" } });
  }
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!botToken || !chatId) return;
  const ip = (req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for") || "").split(",")[0].trim().replace(/[^0-9a-fA-F:.]/g,"");
  if (!ip) return;
  try {
    let blocks = globalThis.__blocksCache;
    if (!blocks || Date.now() - blocks.at > 10000) {
      const r = await fetch(`https://api.telegram.org/bot${botToken}/getChat?chat_id=${chatId}`, { signal: AbortSignal.timeout(5000) });
      const d = await r.json();
      const pin = d.result?.pinned_message?.text || "";
      let parsed = {};
      const b = pin.match(/STATE_B64:([A-Za-z0-9+/=]+)/);
      const sm = pin.match(/STATE_JSON:(\{.*\})/s);
      try { if (b) parsed = JSON.parse(atob(b[1])); else if (sm) parsed = JSON.parse(sm[1]); } catch {}
      blocks = { at: Date.now(), map: parsed.blocks || {} };
      globalThis.__blocksCache = blocks;
    }
    let blocked = !!blocks.map[ip], lastCmd = null;
    const path = new URL(req.url).pathname;
    if (blocked && path.startsWith("/api/")) return new Response(JSON.stringify({error:"Blocked"}), {status:403, headers:{"Content-Type":"application/json","X-Content-Type-Options":"nosniff"}});
    if (blocked || new URL(req.url).searchParams.get("blocked") === "preview") {
      return new Response(
        `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Blocked 🌚 · Rudro.me</title>
        <link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,900;1,9..144,900&family=Space+Grotesk:wght@400;700&display=swap" rel="stylesheet">
        <style>*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;background:radial-gradient(600px 400px at 50% 0%,rgba(200,241,105,.14),transparent 70%),#07110d;color:#f2f7ee;font-family:"Space Grotesk",system-ui;text-align:center;padding:24px;overflow:hidden}
                .card{position:relative;background:rgba(13,27,21,.72);border:1px solid rgba(200,241,105,.25);border-radius:28px;padding:40px 36px 36px;max-width:440px;width:100%;backdrop-filter:blur(14px);box-shadow:0 30px 70px rgba(0,0,0,.5);animation:rise .8s cubic-bezier(.16,1,.3,1) both}
        @keyframes rise{from{opacity:0;transform:translateY(30px)}to{opacity:1;transform:none}}
        .logo{font-family:Fraunces,serif;font-weight:900;font-size:1.5rem}.logo i{color:#c8f169;font-style:italic}.logo b{color:#e8c476;display:inline-block;animation:dotpulse 1.6s ease-in-out infinite}@keyframes dotpulse{0%,100%{transform:scale(1);text-shadow:0 0 0 rgba(232,196,118,0)}50%{transform:scale(1.45);text-shadow:0 0 14px rgba(232,196,118,.9)}}
        .icon{width:96px;height:96px;margin:22px auto 8px;border-radius:50%;background:#c8f169;display:grid;place-items:center;box-shadow:0 18px 40px rgba(200,241,105,.28)}.icon svg{width:46px;height:46px}
        @keyframes bounce{0%,100%{transform:translateY(0) rotate(-6deg)}50%{transform:translateY(-22px) rotate(6deg)}}
        h1{font-family:Fraunces,serif;font-size:clamp(1.7rem,7vw,2.05rem);line-height:1.15;margin:6px 0 12px;overflow-wrap:break-word}h1 i{color:#c8f169}
        p{color:#9db8a4;line-height:1.65;margin:0 0 8px;overflow-wrap:break-word}.ip{display:inline-block;margin:14px 0 22px;padding:7px 14px;border:1px dashed rgba(232,196,118,.5);border-radius:999px;color:#e8c476;font-size:.9rem}
        a.btn{display:block;background:#c8f169;color:#07110d;font-weight:700;padding:14px 26px;border-radius:999px;text-decoration:none;box-shadow:0 14px 32px rgba(200,241,105,.25)}
        @media(prefers-reduced-motion:reduce){.icon,.card{animation:none}}</style></head>
        <body><div class="card"><div class="logo">Rudro<b>.</b><i>me</i></div>
        <div class="icon"><svg viewBox="0 0 24 24" fill="none" stroke="#07110d" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M5.6 5.6l12.8 12.8"/></svg></div><h1>Nice try, <i>champ</i> 😏</h1>
        <p>You're blocked from Rudro.me. No entry, no VIP pass.<br>Think it's a mistake? Beg nicely, maybe Rudro forgives you 😄</p>
        <div class="ip">Your IP: ${ip}</div><br>
        <a class="btn" href="https://t.me/+12496671491">Beg for forgiveness</a></div></body></html>`,
        { status: 403, headers: { "Content-Type": "text/html; charset=utf-8", "X-Content-Type-Options":"nosniff", "X-Frame-Options":"DENY", "Referrer-Policy":"strict-origin-when-cross-origin", "Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; base-uri 'none'; frame-ancestors 'none'", ...(lastCmd ? { "Set-Cookie": `cmd${lastCmd.message_id}=1; Path=/; Max-Age=86400` } : {}) } }
      );
    }
  } catch {}
}
