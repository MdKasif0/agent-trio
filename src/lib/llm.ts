import Groq from "groq-sdk";
import type { z } from "zod";

const MODEL = process.env.GROQ_MODEL || "openai/gpt-oss-120b";

let client: Groq | null = null;
function groq(): Groq {
  if (!process.env.GROQ_API_KEY) {
    throw new Error("GROQ_API_KEY is not set on the server.");
  }
  client ??= new Groq({ apiKey: process.env.GROQ_API_KEY });
  return client;
}

function extractJson(text: string): unknown {
  const trimmed = text.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    // Some models wrap JSON in prose or code fences: take the outermost object.
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start >= 0 && end > start) return JSON.parse(trimmed.slice(start, end + 1));
    throw new Error("Model did not return JSON");
  }
}

/**
 * Ask the model for a JSON object and validate it with a zod schema.
 * Retries once, feeding the validation error back so the model can correct itself.
 */
export async function chatJSON<T>(
  system: string,
  user: string,
  schema: z.ZodType<T>,
  opts: { temperature?: number; maxTokens?: number } = {},
): Promise<T> {
  const messages: { role: "system" | "user" | "assistant"; content: string }[] = [
    { role: "system", content: system },
    { role: "user", content: user },
  ];
  let lastError = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await groq().chat.completions.create({
      model: MODEL,
      messages,
      temperature: opts.temperature ?? 0.4,
      max_completion_tokens: opts.maxTokens ?? 4096,
      response_format: { type: "json_object" },
    });
    const text = res.choices[0]?.message?.content ?? "";
    try {
      const parsed = schema.safeParse(extractJson(text));
      if (parsed.success) return parsed.data;
      lastError = parsed.error.issues
        .slice(0, 5)
        .map((i) => `${i.path.join(".")}: ${i.message}`)
        .join("; ");
    } catch (e) {
      lastError = (e as Error).message;
    }
    messages.push(
      { role: "assistant", content: text },
      {
        role: "user",
        content: `Your JSON was invalid (${lastError}). Reply again with ONLY the corrected JSON object that matches the required shape.`,
      },
    );
  }
  throw new Error(`Model output failed validation: ${lastError}`);
}

export const modelName = MODEL;
