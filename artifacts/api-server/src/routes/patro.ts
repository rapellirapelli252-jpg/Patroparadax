import { Router } from "express";
import OpenAI, { toFile } from "openai";

const router = Router();

const openai = new OpenAI({
  baseURL: process.env["AI_INTEGRATIONS_OPENAI_BASE_URL"],
  apiKey: process.env["AI_INTEGRATIONS_OPENAI_API_KEY"] ?? "dummy",
});

function getSystemPrompt(language: string): string {
  const base = `You are Patro, a smart AI assistant like Siri or Jarvis. You are helpful, concise, and friendly.
- Keep answers short and natural for voice — 1-3 sentences unless more detail is needed.
- If the user asks to open or launch an app, just confirm you are launching it (the app handles the actual launch).
- If the user asks to call or message someone, just confirm (the app handles the actual contact lookup and calling).
- You understand and respond in both English and Telugu fluently.
- If the user speaks Telugu, respond in Telugu. If they speak English, respond in English. If mixed, match their mix.
`;
  if (language === "te") return base + "- Always respond in Telugu (తెలుగు).\n";
  if (language === "en") return base + "- Always respond in English.\n";
  return base + "- Auto-detect the user's language and respond accordingly.\n";
}

router.post("/patro/transcribe", async (req, res) => {
  try {
    const { audioBase64 } = req.body as { audioBase64: string };
    if (!audioBase64) {
      res.status(400).json({ error: "audioBase64 required" });
      return;
    }
    const audioBuffer = Buffer.from(audioBase64, "base64");
    const audioFile = await toFile(audioBuffer, "audio.m4a", { type: "audio/m4a" });
    const transcription = await openai.audio.transcriptions.create({
      model: "gpt-4o-mini-transcribe",
      file: audioFile,
      response_format: "json",
    });
    res.json({ transcript: transcription.text ?? "" });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Unknown error";
    req.log.error({ err }, "patro/transcribe error");
    res.status(500).json({ error: msg });
  }
});

router.post("/patro/text-chat", async (req, res) => {
  try {
    const { message, messages = [], language = "auto" } = req.body as {
      message: string;
      messages: { role: "user" | "assistant"; content: string }[];
      language: string;
    };
    if (!message?.trim()) {
      res.status(400).json({ error: "message required" });
      return;
    }
    const chatMessages: OpenAI.ChatCompletionMessageParam[] = [
      { role: "system", content: getSystemPrompt(language) },
      ...messages.map((m) => ({ role: m.role, content: m.content })),
      { role: "user", content: message },
    ];
    const completion = await openai.chat.completions.create({
      model: "gpt-5.4",
      max_completion_tokens: 300,
      messages: chatMessages,
    });
    const reply = completion.choices[0]?.message?.content ?? "";
    res.json({ reply });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Unknown error";
    req.log.error({ err }, "patro/text-chat error");
    res.status(500).json({ error: msg });
  }
});

router.post("/patro/tts", async (req, res) => {
  try {
    const { text } = req.body as { text: string; language: string };
    if (!text?.trim()) {
      res.status(400).json({ error: "text required" });
      return;
    }
    const response = await openai.audio.speech.create({
      model: "tts-1",
      voice: "nova",
      input: text,
      response_format: "mp3",
    });
    const buffer = Buffer.from(await response.arrayBuffer());
    res.json({ audioBase64: buffer.toString("base64") });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Unknown error";
    req.log.error({ err }, "patro/tts error");
    res.status(500).json({ error: msg });
  }
});

export default router;
