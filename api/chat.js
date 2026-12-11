async function telegramUpdates(botToken) {
  try {
    const r = await fetch(`https://api.telegram.org/bot${botToken}/getUpdates?limit=10`);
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
    if (replied.includes(`#${session}`)) replies.push({ id: m.message_id, text: m.text, date: m.date });
  }
  return replies;
}

function humanState(updates, session, chatId) {
  const all = humanReplies(updates, session, chatId);
  const last = all[all.length - 1];
  const aiBackOn = last && /^\/(ai|lucy)\b/i.test(last.text.trim());
  return {
    humanMode: all.length > 0 && !aiBackOn && Date.now() / 1000 - (last?.date || 0) < 300,
    replies: all.filter((r) => !/^\/(ai|lucy)\b/i.test(r.text.trim())),
  };
}

export default async function handler(req, res) {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  const geminiKey = process.env.GEMINI_API_KEY;

  // Visitor polls for Rudro's Telegram replies
  if (req.method === "GET") {
    const session = String(req.query.session || "").replace(/[^a-zA-Z0-9]/g, "");
    if (!session || !botToken) return res.status(200).json({ replies: [], humanMode: false });
    const state = humanState(await telegramUpdates(botToken), session, chatId);
    return res.status(200).json(state);
  }

  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  const { message, name, email, session } = req.body || {};
  if (!message || typeof message !== "string" || message.length > 2000)
    return res.status(400).json({ error: "Invalid message" });
  const sid = String(session || "visitor").replace(/[^a-zA-Z0-9]/g, "").slice(0, 24);

  // If Rudro already replied from Telegram, AI stops for this chat
  const updatesPromise = botToken && chatId ? telegramUpdates(botToken) : Promise.resolve([]);
  if (botToken && chatId) {
    fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: `💬 Portfolio chat #${sid}\n👤 ${name || "Visitor"}${email ? `\n📧 ${email}` : ""}\n\n${message}\n\n↩️ Reply to take over · reply /ai to give chat back to Lucy`,
      }),
    }).catch(() => {});
  }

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
              text: `You are Lucy, Rudro's assistant on his portfolio (Rudro.me). Visitor name: ${name || "friend"}. Rudro is a developer/builder from Bangladesh, Electrical Technology student, building Pashe Achi (help platform) and Brikho Bazar (plant business). Reply SHORT (1-3 sentences), warm and human like a real person texting, use 1 professional emoji naturally (✨ 🚀 💼 🌿 📩 🤝), never silly or romantic emojis. Plain text only: NO markdown, NO **, NO bullet lists, NO headings. LANGUAGE RULE: detect the visitor's language and script from their message and reply in exactly that: English message = English reply, Bangla script = Bangla script reply, Banglish (Bangla words in English letters, e.g. 'ki kore', 'kemon acho') = reply in Banglish using ONLY English letters, NEVER Bangla script. If the message has no Bangla script, your reply must have no Bangla script. Any other language = that language. For hiring, suggest WhatsApp/Telegram/email mdratinn@gmail.com. Never invent prices or personal details.`,
            }],
          },
          contents: [{ role: "user", parts: [{ text: message }] }],
          generationConfig: { maxOutputTokens: 120, temperature: 0.8 },
        }),
      }
    );
    const [data, updates] = await Promise.all([r.json(), updatesPromise]);
    if (humanState(updates, sid, chatId).humanMode)
      return res.status(200).json({ reply: null, humanMode: true });
    let reply =
      data?.candidates?.[0]?.content?.parts?.map((p) => p.text).join("") ||
      "Sorry, ektu problem hocche 😅 WhatsApp e message dio?";
    reply = reply.replace(/\*\*/g, "").replace(/^#+\s/gm, "").trim();
    // Banglish guard: visitor wrote no Bangla script, reply must not either
    if (!/[\u0980-\u09FF]/.test(message) && /[\u0980-\u09FF]/.test(reply)) {
      const r2 = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${geminiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: `Rewrite this in Banglish (Bangla words using only English letters, no Bangla script), short and friendly with 1 emoji: ${reply}` }] }],
            generationConfig: { maxOutputTokens: 120, temperature: 0.5 },
          }),
        }
      );
      const d2 = await r2.json();
      const fixed = d2?.candidates?.[0]?.content?.parts?.map((x) => x.text).join("").replace(/\*\*/g, "").trim();
      if (fixed && !/[\u0980-\u09FF]/.test(fixed)) reply = fixed;
    }
    if (botToken && chatId) {
      await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: chatId, text: `🤖 Lucy replied #${sid}:
${reply}` }),
      }).catch(() => {});
    }
    const contactIntent = /contact|hire|whatsapp|telegram|email|phone|number|reach|message him|talk to|যোগাযোগ|নম্বর|হোয়াটসঅ্যাপ|টেলিগ্রাম|ইমেইল|jogajog|number dao|kotha bol/i.test(message);
    return res.status(200).json({ reply, humanMode: false, contact: contactIntent });
  } catch {
    return res.status(200).json({ reply: "Sorry, ektu problem hocche 😅 Abar try koro?" });
  }
}
