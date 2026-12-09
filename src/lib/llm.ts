import "server-only";
import Groq from "groq-sdk";

export const MODEL = process.env.GROQ_MODEL || "openai/gpt-oss-120b";

let client: Groq | null = null;
function groq(): Groq {
  if (!process.env.GROQ_API_KEY) {
    throw new Error("GROQ_API_KEY is not set on the server.");
  }
  client ??= new Groq({ apiKey: process.env.GROQ_API_KEY });
  return client;
}

export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

/** One JSON-mode completion from Groq. Returns the raw text; the caller validates it. */
export async function completeJSON(
  messages: ChatMessage[],
  opts: { temperature?: number; maxTokens?: number } = {},
): Promise<string> {
  const res = await groq().chat.completions.create({
    model: MODEL,
    messages,
    temperature: opts.temperature ?? 0.4,
    max_completion_tokens: Math.min(opts.maxTokens ?? 4096, 8192),
    response_format: { type: "json_object" },
  });
  return res.choices[0]?.message?.content ?? "";
}
