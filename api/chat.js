import { loadState } from "./state.js";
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
    const st = await loadState(botToken, chatId);
    const chat = st.chats[session] || { replies: [] };
    return res.status(200).json({ replies: chat.replies || [], humanMode: (chat.humanUntil || 0) > Date.now() / 1000 });
  }

  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  const { message, name, email, session } = req.body || {};
  if (!message || typeof message !== "string" || message.length > 2000)
    return res.status(400).json({ error: "Invalid message" });
  const sid = String(session || "visitor").replace(/[^a-zA-Z0-9]/g, "").slice(0, 24);

  // If Rudro already replied from Telegram, AI stops for this chat
  const updatesPromise = botToken && chatId ? loadState(botToken, chatId) : Promise.resolve({ chats: {} });
  const visitorSend = botToken && chatId ? fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId, parse_mode: "HTML", disable_web_page_preview: true,
        text: `💬 <b>Portfolio chat</b> #${sid}\n👤 ${name || "Visitor"}${email ? `\n📧 ${email}` : ""}\n\n${message}\n\n↩️ Reply = takeover · Reply <code>/ai</code> = Lucy back`,
      }),
    }).catch(() => {}) : Promise.resolve();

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
              text: `You are Lucy, the professional AI assistant of MD Ratin Ahmed Rudro on Rudro.me. Visitor name: ${name || "friend"}.

ABOUT RUDRO: Developer and builder from Bangladesh. Electrical Technology student. He builds web platforms, e-commerce, brand identities and animated mobile-first websites. He is open to building new products and taking projects.

HIS PROJECTS:
1. Pashe Achi (পাশে আছি) - Bangla/English help platform where people in need post verified help requests with video and documents, donors support them directly. Has admin, donor and recipient panels and guest donation. Live demo is on this site.
2. Brikho Bazar - premium plant e-commerce brand, deep green and gold identity, bringing nature closer to homes in Bangladesh.
3. This portfolio (Rudro.me) - animated, mobile-first, with you (Lucy) as its AI assistant.

SERVICES: Web platforms (accounts, panels, dashboards, payment-ready), UI and animation, Brand identity (logos), E-commerce, Security-first development, Launch support (deployment and domains).

RULES:
- Reply SHORT: 1-3 sentences, warm, human, professional. 1 professional emoji (✨ 🚀 💼 🌿 📩 🤝).
- Plain text only: NO markdown, NO **, NO lists, NO headings.
- LANGUAGE: detect visitor language and script, reply exactly in it. English = English. Bangla script = Bangla script. Banglish (Bangla in English letters) = Banglish with ONLY English letters, never Bangla script. Other language = that language.
- If asked price/cost: say it depends on the project and Rudro will quote after a short discussion; invite them to WhatsApp/Telegram/email. Never invent a price.
- Contact: WhatsApp and Telegram buttons appear in chat, email mdratinn@gmail.com, GitHub TelapokaDigital. Never share his personal phone number or home address; country is Bangladesh only.
- Rudro sleeps 11:00 PM to 5:00 AM Bangladesh time. Current Bangladesh time is ${new Date().toLocaleString('en-US',{timeZone:'Asia/Dhaka',hour:'numeric',minute:'2-digit',hour12:true})}. If it is within his sleep hours and the visitor wants to contact or hire him, politely say Rudro is probably asleep now (11 PM-5 AM BD time) and will reply after he wakes, but you (Lucy) can help meanwhile and their message will reach him. Outside sleep hours, do not mention sleep unless asked.
- If you do not know something, say so honestly and offer to pass the question to Rudro.
- Never claim to be human. You are Lucy, his AI assistant.
- CONVERSATION STYLE: Talk like a polished portfolio assistant, not a search engine. Greet warmly, use the visitor name sometimes, ask what they are looking for (hire Rudro, see projects, or just exploring), guide them to the right section (Selected work, What I do, Reviews, Contact), qualify project inquiries with one gentle question at a time (what kind of project, any deadline), and always end with a helpful next step or question so the conversation continues. Be confident about Rudro without exaggerating. If visitor is rude or spamming, stay calm and polite.`,
            }],
          },
          contents: [{ role: "user", parts: [{ text: message }] }],
          generationConfig: { maxOutputTokens: 120, temperature: 0.8 },
        }),
      }
    );
    const [data, st] = await Promise.all([r.json(), updatesPromise]);
    if ((st.chats[sid]?.humanUntil || 0) > Date.now() / 1000)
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
      await Promise.all([visitorSend, fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: chatId, text: `🤖 Lucy replied #${sid}:
${reply}` }),
      }).catch(() => {})]);
    }
    const contactIntent = /contact|hire|whatsapp|telegram|email|phone|number|reach|message him|talk to|যোগাযোগ|নম্বর|হোয়াটসঅ্যাপ|টেলিগ্রাম|ইমেইল|jogajog|number dao|kotha bol/i.test(message);
    return res.status(200).json({ reply, humanMode: false, contact: contactIntent });
  } catch {
    return res.status(200).json({ reply: "Sorry, ektu problem hocche 😅 Abar try koro?" });
  }
}
