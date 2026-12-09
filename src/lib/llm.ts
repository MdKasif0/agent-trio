import "server-only";
import Groq from "groq-sdk";

// The agents run on Google AI Studio's Gemini API. Every agent uses Gemini 3.5 Flash-Lite
// by default (fast, cheap, generous free tier); each can be overridden by env var.
// Groq is only used if FALLBACK_MODELS names a Groq model (and GROQ_API_KEY is set).
const env = process.env;
const GEMINI_DEFAULT = env.GEMINI_MODEL || "gemini-3.5-flash-lite";
export const MODELS = {
  mastermind: env.GEMINI_MODEL_MASTERMIND || GEMINI_DEFAULT,
  workhorse: env.GEMINI_MODEL_WORKHORSE || GEMINI_DEFAULT,
  workhorse_fix: env.GEMINI_MODEL_FIXER || GEMINI_DEFAULT,
  devils_advocate: env.GEMINI_MODEL_ADVOCATE || GEMINI_DEFAULT,
} as const;

/**
 * How hard each agent thinks. Gemini 3.5 counts thinking tokens against the output limit,
 * so the planner and the critic think a little ("low") and the builder stays at "minimal".
 */
export const THINKING = {
  mastermind: "low",
  workhorse: "minimal",
  workhorse_fix: "low",
  devils_advocate: "low",
} as const;
export type ThinkingLevel = (typeof THINKING)[keyof typeof THINKING];

/** Kept for the optional Groq fallback (Gemini 3.5 ignores sampling parameters). */
export const TEMPERATURES = {
  mastermind: 0.3,
  workhorse: 0.6,
  workhorse_fix: 0.4,
  devils_advocate: 0.3,
} as const;
export const MODEL = MODELS.mastermind;

/**
 * Models to try, in order, when the main model is rate-limited. Each has its own quota.
 * None by default (Gemini only). Opt in with FALLBACK_MODELS="model-a,model-b":
 * gemini-* models go to Gemini, anything else to Groq (needs GROQ_API_KEY).
 */
export const FALLBACK_MODELS = (env.FALLBACK_MODELS ?? "")
  .split(",")
  .map((m) => m.trim())
  .filter(Boolean);

/** The primary model first, then each fallback once. */
export function modelChain(primary: string): string[] {
  return [...new Set([primary, ...FALLBACK_MODELS])];
}

// Models whose daily budget ran out, and when to try them again (per server instance).
const exhaustedUntil = new Map<string, number>();

/** Is this provider error a rate limit that another model (or a short wait) could avoid? */
export function isRateLimit(e: unknown): boolean {
  const err = e as { status?: number; message?: string };
  return err?.status === 429 || err?.status === 413 || /rate limit|Request too large|RESOURCE_EXHAUSTED|quota/i.test(err?.message ?? "");
}

const isDaily = (msg: string) => /per day|PerDay|\(TPD\)|\(RPD\)|daily/i.test(msg);

/** Remember a model that hit its daily limit so later calls skip it straight away. */
export function markExhausted(model: string, e: unknown) {
  const err = e as { message?: string; retryAfter?: number };
  const msg = err?.message ?? "";
  if (!isDaily(msg)) return; // per-minute limits clear on their own
  const m = /try again in (?:(\d+)h)?(?:(\d+)m)?(?:([\d.]+)s)?/i.exec(msg);
  const parsed = m ? Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0) : 0;
  const secs = parsed || err?.retryAfter || 3600;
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

export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };
type Opts = { model?: string; temperature?: number; maxTokens?: number; thinking?: ThinkingLevel };

/** An error carrying the HTTP status and (when the provider gives one) how long to wait. */
class ProviderError extends Error {
  constructor(
    message: string,
    public status: number,
    public retryAfter?: number,
  ) {
    super(message);
  }
}

// ---------- Google AI Studio (Gemini API) ----------
const GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/models";

async function geminiJSON(messages: ChatMessage[], model: string, opts: Opts): Promise<string> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("GEMINI_API_KEY is not set on the server.");
  const system = messages.filter((m) => m.role === "system").map((m) => m.content).join("\n\n");
  const contents = messages
    .filter((m) => m.role !== "system")
    .map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] }));

  const res = await fetch(`${GEMINI_URL}/${encodeURIComponent(model)}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
      contents,
      generationConfig: {
        responseMimeType: "application/json",
        // thinking tokens count against this limit, so leave room for them
        maxOutputTokens: Math.min((opts.maxTokens ?? 4096) + 2048, 16384),
        thinkingConfig: { thinkingLevel: opts.thinking ?? "minimal" },
      },
    }),
    // stay well inside the host's request time limit
    signal: AbortSignal.timeout(25_000),
  });

  const data = (await res.json().catch(() => ({}))) as {
    candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] }; finishReason?: string }[];
    error?: { code?: number; message?: string; status?: string; details?: { "@type"?: string; retryDelay?: string }[] };
  };
  if (!res.ok) {
    const delay = data.error?.details?.find((d) => d["@type"]?.includes("RetryInfo"))?.retryDelay;
    const retryAfter = delay ? Math.ceil(parseFloat(delay)) : undefined;
    throw new ProviderError(
      `${res.status} ${data.error?.status ?? ""} ${data.error?.message ?? "Gemini request failed"}`.trim(),
      res.status,
      retryAfter,
    );
  }
  const text = (data.candidates?.[0]?.content?.parts ?? [])
    .filter((p) => !p.thought)
    .map((p) => p.text ?? "")
    .join("");
  if (!text) throw new ProviderError(`Gemini returned no text (${data.candidates?.[0]?.finishReason ?? "unknown"})`, 502);
  return text;
}

// ---------- Groq (optional fallback) ----------
let groqClient: Groq | null = null;
async function groqJSON(messages: ChatMessage[], model: string, opts: Opts): Promise<string> {
  if (!process.env.GROQ_API_KEY) throw new Error("GROQ_API_KEY is not set on the server.");
  // No hidden retries inside a request: the browser retries, so no single call runs long.
  groqClient ??= new Groq({ apiKey: process.env.GROQ_API_KEY, maxRetries: 0, timeout: 25_000 });
  const res = await groqClient.chat.completions.create({
    model,
    messages,
    temperature: opts.temperature ?? 0.4,
    max_completion_tokens: Math.min(opts.maxTokens ?? 4096, 8192),
    response_format: { type: "json_object" },
    ...(model.startsWith("openai/gpt-oss") ? { reasoning_effort: "low" as const } : {}),
    ...(model.startsWith("qwen/") ? { reasoning_format: "hidden" as const } : {}),
  });
  return res.choices[0]?.message?.content ?? "";
}

/** One JSON-mode completion. Gemini for gemini-* models, Groq otherwise. The caller validates it. */
export async function completeJSON(messages: ChatMessage[], opts: Opts = {}): Promise<string> {
  const model = opts.model ?? MODEL;
  return model.startsWith("gemini") ? geminiJSON(messages, model, opts) : groqJSON(messages, model, opts);
}
