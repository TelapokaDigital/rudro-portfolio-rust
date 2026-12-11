export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  const { message, name } = req.body || {};
  if (!message || typeof message !== "string" || message.length > 2000)
    return res.status(400).json({ error: "Invalid message" });

  const geminiKey = process.env.GEMINI_API_KEY;
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;

  // Notify Rudro on Telegram (visitor message)
  if (botToken && chatId) {
    fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: `💬 Portfolio chat\nFrom: ${name || "Visitor"}\n\n${message}`,
      }),
    }).catch(() => {});
  }

  if (!geminiKey) {
    return res.status(200).json({
      reply: "Thanks for your message! Rudro will get back to you soon. You can also reach him on WhatsApp or Telegram below.",
    });
  }

  try {
    const r = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${geminiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{
              text: "You are Lucy, the AI assistant on MD Ratin Ahmed Rudro's portfolio website (Rudro.me). Rudro is a developer and builder from Bangladesh, Electrical Technology student, building Pashe Achi (help platform) and Brikho Bazar (plant business). Answer visitor questions briefly and friendly in the visitor's language (English/Bangla/Banglish). For hiring/project inquiries, encourage contacting Rudro via WhatsApp/Telegram/email mdratinn@gmail.com. Never invent prices or personal details like phone/address.",
            }],
          },
          contents: [{ role: "user", parts: [{ text: message }] }],
          generationConfig: { maxOutputTokens: 400, temperature: 0.7 },
        }),
      }
    );
    const data = await r.json();
    const reply =
      data?.candidates?.[0]?.content?.parts?.map((p) => p.text).join("") ||
      "Sorry, I could not answer right now. Please message Rudro on WhatsApp or Telegram.";
    return res.status(200).json({ reply });
  } catch (e) {
    return res.status(200).json({
      reply: "Sorry, something went wrong. Please message Rudro on WhatsApp or Telegram.",
    });
  }
}
