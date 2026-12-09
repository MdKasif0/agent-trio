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

/**
 * Models to try, in order, when a model is rate-limited. Groq limits are per model
 * (per minute and per day), so another model has its own untouched budget.
 * Override with GROQ_FALLBACK_MODELS="model-a,model-b".
 */
export const FALLBACK_MODELS = (env.GROQ_FALLBACK_MODELS || "qwen/qwen3.8-27b,openai/gpt-oss-120b,openai/gpt-oss-20b")
  .split(",")
  .map((m) => m.trim())
  .filter(Boolean);

/** The primary model first, then each fallback once. */
export function modelChain(primary: string): string[] {
  return [...new Set([primary, ...FALLBACK_MODELS])];
}

// Models whose daily budget ran out, and when to try them again (per server instance).
const exhaustedUntil = new Map<string, number>();

/** Is this provider error a rate limit that another model could avoid? */
export function isRateLimit(e: unknown): boolean {
  const err = e as { status?: number; message?: string };
  return err?.status === 429 || err?.status === 413 || /rate limit|Request too large/i.test(err?.message ?? "");
}

/** Remember a model that hit its daily limit so later calls skip it straight away. */
export function markExhausted(model: string, e: unknown) {
  const msg = (e as { message?: string })?.message ?? "";
  if (!/per day|\(TPD\)|\(RPD\)/i.test(msg)) return; // per-minute limits clear on their own
  const m = /try again in (?:(\d+)h)?(?:(\d+)m)?(?:([\d.]+)s)?/i.exec(msg);
  const secs = m ? Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0) : 600;
  exhaustedUntil.set(model, Date.now() + Math.max(30, secs) * 1000);
}

/** True when every model in the chain hit its daily limit. */
export function allExhausted(chain: string[]): boolean {
  const now = Date.now();
  return chain.every((m) => (exhaustedUntil.get(m) ?? 0) > now);
}

/** Models from the chain that are worth trying now (always at least the last one). */
export function availableModels(chain: string[]): string[] {
  const now = Date.now();
  const ok = chain.filter((m) => (exhaustedUntil.get(m) ?? 0) <= now);
  return ok.length ? ok : chain.slice(-1);
}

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
