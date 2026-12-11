async function telegramUpdates(botToken) {
  try {
    const r = await fetch(`https://api.telegram.org/bot${botToken}/getUpdates?limit=100`);
    const d = await r.json();
    return d.ok ? d.result : [];
  } catch {
    return [];
  }
}

function humanReplies(updates, session, chatId) {
  const replies = [];
  for (const u of updates) {
    const m = u.message;
    if (!m || String(m.chat.id) !== String(chatId) || !m.text) continue;
    const replied = m.reply_to_message?.text || "";
    if (replied.includes(`#${session}`)) replies.push({ id: m.message_id, text: m.text });
  }
  return replies;
}

export default async function handler(req, res) {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  const geminiKey = process.env.GEMINI_API_KEY;

  // Visitor polls for Rudro's Telegram replies
  if (req.method === "GET") {
    const session = String(req.query.session || "").replace(/[^a-zA-Z0-9]/g, "");
    if (!session || !botToken) return res.status(200).json({ replies: [], humanMode: false });
    const replies = humanReplies(await telegramUpdates(botToken), session, chatId);
    return res.status(200).json({ replies, humanMode: replies.length > 0 });
  }

  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  const { message, name, email, session } = req.body || {};
  if (!message || typeof message !== "string" || message.length > 2000)
    return res.status(400).json({ error: "Invalid message" });
  const sid = String(session || "visitor").replace(/[^a-zA-Z0-9]/g, "").slice(0, 24);

  // If Rudro already replied from Telegram, AI stops for this chat
  let humanMode = false;
  if (botToken && chatId) {
    humanMode = humanReplies(await telegramUpdates(botToken), sid, chatId).length > 0;
    fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: `💬 Portfolio chat #${sid}\n👤 ${name || "Visitor"}${email ? `\n📧 ${email}` : ""}\n\n${message}\n\n↩️ Reply to this message to take over from Lucy`,
      }),
    }).catch(() => {});
  }

  if (humanMode) return res.status(200).json({ reply: null, humanMode: true });
  if (!geminiKey)
    return res.status(200).json({ reply: "Thanks for your message! 😊 Rudro will get back to you soon." });

  try {
    const r = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${geminiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{
              text: `You are Lucy, Rudro's assistant on his portfolio (Rudro.me). Visitor name: ${name || "friend"}. Rudro is a developer/builder from Bangladesh, Electrical Technology student, building Pashe Achi (help platform) and Brikho Bazar (plant business). Reply SHORT (1-3 sentences), warm and human like a real person texting, use 1 emoji naturally. Plain text only: NO markdown, NO **, NO bullet lists, NO headings. Match visitor language (English/Bangla/Banglish). For hiring, suggest WhatsApp/Telegram/email mdratinn@gmail.com. Never invent prices or personal details.`,
            }],
          },
          contents: [{ role: "user", parts: [{ text: message }] }],
          generationConfig: { maxOutputTokens: 200, temperature: 0.8 },
        }),
      }
    );
    const data = await r.json();
    let reply =
      data?.candidates?.[0]?.content?.parts?.map((p) => p.text).join("") ||
      "Sorry, ektu problem hocche 😅 WhatsApp e message dio?";
    reply = reply.replace(/\*\*/g, "").replace(/^#+\s/gm, "").trim();
    return res.status(200).json({ reply, humanMode: false });
  } catch {
    return res.status(200).json({ reply: "Sorry, ektu problem hocche 😅 Abar try koro?" });
  }
}
