import "server-only";
import Groq from "groq-sdk";

// Each agent gets its own model. Groq rate limits are per model, so a full run
// (8-12 calls) is spread across three token budgets instead of hammering one.
// Defaults were picked from Groq's live /models list on event day: gpt-oss-120b (strong)
// and gpt-oss-20b (fast). The reviewer shares the fast model's budget on the free tier.
const env = process.env;
export const MODELS = {
  mastermind: env.GROQ_MODEL_MASTERMIND || env.GROQ_MODEL || "openai/gpt-oss-120b",
  workhorse: env.GROQ_MODEL_WORKHORSE || env.GROQ_WORKER_MODEL || "openai/gpt-oss-20b",
  workhorse_fix: env.GROQ_MODEL_FIXER || env.GROQ_MODEL || "openai/gpt-oss-120b",
  devils_advocate: env.GROQ_MODEL_ADVOCATE || env.GROQ_REVIEW_MODEL || "openai/gpt-oss-20b",
} as const;

/** Planner and reviewer stay precise; the executor gets a little more creative room. */
export const TEMPERATURES = {
  mastermind: 0.3,
  workhorse: 0.6,
  workhorse_fix: 0.4,
  devils_advocate: 0.3,
} as const;
export const MODEL = MODELS.mastermind;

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
    // Qwen reasons too; keep its thinking out of the JSON answer.
    ...(model.startsWith("qwen/") ? { reasoning_format: "hidden" as const } : {}),
  });
  return res.choices[0]?.message?.content ?? "";
}
