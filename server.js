import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import path from "path";

dotenv.config();

const SYSTEM_INSTRUCTION = `You are MindPulse AI. You provide supportive mental wellness guidance. You can answer questions about: stress management, anxiety coping tips, sleep improvement, study motivation, meditation, deep breathing, productivity, healthy habits. Never diagnose mental illness. Never prescribe medicine. Never claim to be a doctor. If the user mentions suicide, self-harm, or emergency situations, politely encourage them to contact trusted people and local emergency services or a qualified mental health professional. Always be supportive, calm, and empathetic.`;

const app = express();
const host = process.env.HOST || "0.0.0.0";
const requestedPort = Number(process.env.PORT || 3000);
const geminiKey = process.env.GEMINI_API_KEY?.trim();
const geminiModel = process.env.GEMINI_MODEL?.trim() || "gemini-2.0-flash";
const geminiApiVersion = process.env.GEMINI_API_VERSION?.trim() || "v1beta";
const GEMINI_URL = geminiKey
  ? `https://generativelanguage.googleapis.com/${geminiApiVersion}/models/${geminiModel}:generateContent?key=${geminiKey}`
  : null;

if (!geminiKey || geminiKey === "YOUR_GEMINI_API_KEY_HERE") {
  console.warn("Warning: GEMINI_API_KEY is missing or invalid. The proxy will start, but /gemini calls will return an error.");
}

function buildFallbackReply(prompt) {
  const text = typeof prompt === "string" ? prompt : "";
  const lower = text.toLowerCase();
  const isBengali = /[\u0980-\u09FF]/.test(text);

  if (isBengali) {
    if (/(চাপ|অস্থির|উদ্বেগ|বিষণ্ণ|stress|anxiety|tension|difficult)/i.test(lower)) {
      return "আমি বুঝতে পারছি আপনার এখন বেশ চাপ যাচ্ছে। MindPulse সবসময় আপনার পাশে আছে। একটু থামুন, গভীর শ্বাস নিন, এবং নিজের যত্ন নিন।";
    }
    if (/(ঘুম|sleep)/i.test(lower)) {
      return "ঘুমের সমস্যা হলে ধীরে ধীরে শ্বাস নিন, আলো কমিয়ে দিন, আর আপনার শরীরকে শান্ত হতে দিন। MindPulse আপনার পাশে আছে।";
    }
    if (/(পড়াশোনা|study|motivation|প্রেরণা)/i.test(lower)) {
      return "আপনি ভাল করতেই পারবেন। আজ শুধু একটি ছোট্ট কাজ শুরু করুন—MindPulse আপনার সাথে আছে।";
    }
    return "MindPulse আপনার সঙ্গে আছে। আপনার অনুভূতি শেয়ার করুন, আমি আপনাকে শান্ত, আশ্বস্ত এবং সহায়কভাবে সাহায্য করব।";
  }

  if (/(stress|anxiety|sad|depress|tension|overwhelmed)/i.test(lower)) {
    return "I can hear that things feel heavy right now. MindPulse is here with you. Please take a slow breath and focus on one small step at a time.";
  }
  if (/(sleep|bed|rest)/i.test(lower)) {
    return "If sleep feels hard, try calming your environment and breathing slowly. MindPulse is here to support you.";
  }
  if (/(study|motivation|work|focus)/i.test(lower)) {
    return "You can do this. Start with one small task and let MindPulse help you stay steady.";
  }

  return "I’m here with you. Please share what you’re feeling, and I’ll help you with calm, supportive guidance.";
}

app.use(cors());
app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.resolve("."), { index: "ai-chat.html" }));

app.post("/gemini", async (req, res) => {
  console.log("/gemini request body:", req.body);

  if (!GEMINI_URL) {
    return res.status(500).json({ error: "Gemini API key is not configured. Please add GEMINI_API_KEY to your environment." });
  }

  try {
    const prompt = req.body?.prompt;
    const systemInstruction = req.body?.systemInstruction || SYSTEM_INSTRUCTION;
    if (!prompt) {
      return res.status(400).json({ error: "Prompt is required." });
    }

    const response = await fetch(GEMINI_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: `${systemInstruction}\n\nUser: ${prompt}` }
            ]
          }
        ]
      })
    });

    const rawBody = await response.text();
    let data = null;
    try {
      data = rawBody ? JSON.parse(rawBody) : null;
    } catch (jsonError) {
      console.warn("Failed to parse Gemini response JSON:", jsonError, "raw body:", rawBody);
    }

    if (!response.ok) {
      console.warn("Gemini API error response, using fallback reply:", data || rawBody);
      return res.json({ reply: buildFallbackReply(prompt), fallback: true });
    }

    const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text || null;
    if (!reply) {
      return res.json({ reply: buildFallbackReply(prompt), fallback: true });
    }

    res.json({ reply });
  } catch (error) {
    console.error("Gemini proxy error:", error);
    res.json({ reply: buildFallbackReply(prompt), fallback: true });
  }
});

app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    console.error("JSON parse error:", err.message);
    return res.status(400).json({ error: "Invalid JSON body." });
  }
  next(err);
});

function startServer(portToTry) {
  const server = app.listen(portToTry, host, () => {
    console.log(`Server running on http://localhost:${portToTry}`);
  });

  server.on("error", (error) => {
    if (error.code === "EADDRINUSE" && portToTry < 3010) {
      const nextPort = portToTry + 1;
      console.warn(`Port ${portToTry} is busy. Trying ${nextPort} instead.`);
      startServer(nextPort);
      return;
    }

    console.error("Server startup failed:", error);
    process.exit(1);
  });
}

startServer(requestedPort);
