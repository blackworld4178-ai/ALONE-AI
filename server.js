
import express from "express";
import rateLimit from "express-rate-limit";
import { GoogleGenAI } from "@google/genai";

const app = express();

app.use(express.json({ limit: "30kb" }));
app.get("/", (req, res) => {
  res.sendFile(process.cwd() + "/index.html");
});

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY
});

const limiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 15,
  message: { error: "Too many requests. Try again later." }
});

app.post("/api/chat", limiter, async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({
        error: "AI server key is not configured."
      });
    }

    const messages = req.body.messages;

    if (!Array.isArray(messages) || messages.length === 0 ||
        messages.length > 20) {
      return res.status(400).json({
        error: "Invalid chat messages."
      });
    }

    const contents = [];

    for (const message of messages) {
      if (
        !message ||
        !["user", "assistant"].includes(message.role) ||
        typeof message.text !== "string" ||
        message.text.length > 4000 ||
        !message.text.trim()
      ) {
        return res.status(400).json({
          error: "Invalid message format."
        });
      }

      contents.push({
        role: message.role === "assistant" ? "model" : "user",
        parts: [{ text: message.text }]
      });
    }

    const result = await ai.models.generateContent({
      model: "gemini-3.8-flash",
      contents,
      config: {
        systemInstruction:
          "You are ALONE AI, a helpful, honest and intelligent " +
          "personal AI assistant. Answer clearly and accurately. " +
          "Use simple language when appropriate. Never invent facts. " +
          "Explain code with useful examples."
      }
    });

    res.json({
      reply: result.text || "I couldn't generate a response."
    });

  } catch (error) {
    console.error("AI error:", error.message);

    res.status(500).json({
      error: "AI service failed. Please try again."
    });
  }
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, "0.0.0.0", () => {
  console.log("ALONE AI server running on port " + PORT);
});
