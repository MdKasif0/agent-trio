import "server-only";
import Groq from "groq-sdk";

/** Planner + auditor: the stronger model. */
export const MODEL = process.env.GROQ_MODEL || "openai/gpt-oss-120b";
/** Workhorse: a faster model. Groq rate limits are per model, so this also spreads the load. */
export const WORKER_MODEL = process.env.GROQ_WORKER_MODEL || "openai/gpt-oss-20b";

let client: Groq | null = null;
function groq(): Groq {
  if (!process.env.GROQ_API_KEY) {
    throw new Error("GROQ_API_KEY is not set on the server.");
  }
  // No hidden retries/backoff inside a request: the browser retries, so no single
  // serverless invocation runs long enough to hit the host's time limit.
  client ??= new Groq({ apiKey: process.env.GROQ_API_KEY, maxRetries: 0, timeout: 25_000 });
  return client;
}

export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

/** One JSON-mode completion from Groq. Returns the raw text; the caller validates it. */
export async function completeJSON(
  messages: ChatMessage[],
  opts: { model?: string; temperature?: number; maxTokens?: number } = {},
): Promise<string> {
  const model = opts.model ?? MODEL;
  const res = await groq().chat.completions.create({
    model,
    messages,
    temperature: opts.temperature ?? 0.4,
    max_completion_tokens: Math.min(opts.maxTokens ?? 4096, 8192),
    response_format: { type: "json_object" },
    // gpt-oss models think before answering; "low" keeps each call to a few seconds.
    ...(model.startsWith("openai/gpt-oss") ? { reasoning_effort: "low" as const } : {}),
  });
  return res.choices[0]?.message?.content ?? "";
}
