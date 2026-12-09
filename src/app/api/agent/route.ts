import { createHash } from "node:crypto";
import { z } from "zod";
import { allExhausted, availableModels, completeJSON, isRateLimit, markExhausted, modelChain, MODELS, TEMPERATURES, THINKING } from "@/lib/llm";
import { clientIp, declaredTooLarge, isAllowedOrigin, MAX_BODY_BYTES } from "@/lib/security";
import { DEVILS_ADVOCATE_SYSTEM, MASTERMIND_SYSTEM, WORKHORSE_FIX_SYSTEM, WORKHORSE_SYSTEM } from "@/lib/prompts";

// Only these four agent personas can be called: this route is not an open LLM proxy.
const SYSTEM_PROMPTS = {
  mastermind: MASTERMIND_SYSTEM,
  workhorse: WORKHORSE_SYSTEM,
  workhorse_fix: WORKHORSE_FIX_SYSTEM,
  devils_advocate: DEVILS_ADVOCATE_SYSTEM,
} as const;

export type AgentRole = keyof typeof SYSTEM_PROMPTS;

const BodySchema = z.object({
  role: z.enum(["mastermind", "workhorse", "workhorse_fix", "devils_advocate"]),
  messages: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().min(1).max(30_000) }))
    .min(1)
    .max(6)
    .refine((m) => m.reduce((n, x) => n + x.content.length, 0) <= 40_000, "Request too large"),
  maxTokens: z.number().int().min(256).max(6000).optional(),
});

// Simple in-memory per-IP limit (per server instance): 30 agent calls per minute.
// One full planning run makes 8-12 calls, so this allows ~3 runs/min per visitor.
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 30;
const hits = new Map<string, number[]>();

function pruneRateLimits(now: number) {
  for (const [key, timestamps] of hits) {
    const fresh = timestamps.filter((t) => now - t < WINDOW_MS);
    if (fresh.length === 0) hits.delete(key);
    else hits.set(key, fresh);
  }
  while (hits.size > 5_000) {
    const oldest = hits.keys().next().value;
    if (oldest === undefined) break;
    hits.delete(oldest);
  }
}

function rateLimited(ip: string): number {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_PER_WINDOW) {
    hits.set(ip, recent);
    return Math.ceil((WINDOW_MS - (now - recent[0])) / 1000);
  }
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5_000) pruneRateLimits(now);
  return 0;
}

// Small in-memory cache: an identical agent request (same role, same messages) gets the
// same answer without another model call. Presets re-run by several visitors are free,
// and because each step's input depends on the previous answers, a cached run replays
// end to end. Bounded and short-lived; per server instance.
const CACHE_TTL_MS = 6 * 60 * 60_000;
const CACHE_MAX = 300;
const cache = new Map<string, { text: string; model: string; at: number }>();
function cacheGet(key: string) {
  const hit = cache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.at > CACHE_TTL_MS) {
    cache.delete(key);
    return null;
  }
  cache.delete(key); // refresh LRU position
  cache.set(key, hit);
  return hit;
}
function cacheSet(key: string, text: string, model: string) {
  cache.set(key, { text, model, at: Date.now() });
  if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value!);
}

export async function POST(request: Request) {
  if (!isAllowedOrigin(request.headers)) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }
  if (declaredTooLarge(request.headers)) {
    return Response.json({ error: "Request too large" }, { status: 413 });
  }
  const wait = rateLimited(clientIp(request.headers));
  if (wait > 0) {
    return Response.json(
      { error: "Too many requests. Please wait a moment.", retryAfter: wait },
      { status: 429, headers: { "Retry-After": String(wait) } },
    );
  }

  let raw: unknown;
  try {
    const body = await request.text();
    if (body.length > MAX_BODY_BYTES) return Response.json({ error: "Request too large" }, { status: 413 });
    raw = JSON.parse(body);
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const parsed = BodySchema.safeParse(raw);
  if (!parsed.success) {
    const tooLarge = parsed.error.issues.some((i) => i.message === "Request too large" || i.code === "too_big");
    return Response.json(
      { error: tooLarge ? "Request too large" : "Invalid request" },
      { status: tooLarge ? 413 : 400 },
    );
  }
  const { role, messages, maxTokens } = parsed.data;

  const key = createHash("sha256").update(JSON.stringify([role, maxTokens ?? 3000, messages])).digest("hex");
  const cached = cacheGet(key);
  if (cached) return Response.json({ text: cached.text, model: cached.model, cached: true });

  const DAILY = { error: "Today's free AI quota is used up. Please try again later.", quota: "daily" };
  if (allExhausted(modelChain(MODELS[role]))) return Response.json(DAILY, { status: 429 });

  try {
    // Try the agent's own model first; if rate-limited (per minute or per day),
    // move on to the next fallback model, which has its own separate quota.
    const chain = availableModels(modelChain(MODELS[role]));
    let lastErr: unknown;
    for (const model of chain) {
      try {
        const text = await completeJSON([{ role: "system", content: SYSTEM_PROMPTS[role] }, ...messages], {
          model,
          temperature: TEMPERATURES[role],
          thinking: THINKING[role],
          maxTokens: maxTokens ?? 3000,
        });
        cacheSet(key, text, model);
        return Response.json({ text, model, fallback: model !== MODELS[role] });
      } catch (e) {
        lastErr = e;
        if (!isRateLimit(e)) throw e;
        markExhausted(model, e);
        console.warn("agent route: rate-limited, trying next model:", role, model, (e as Error).message?.slice(0, 160));
      }
    }
    throw lastErr;
  } catch (e) {
    // Never forward the key or raw provider errors to the client: log them, return a safe message.
    const err = getErrorInfo(e);
    const tooLarge = err.message.includes("Request too large");
    const status = tooLarge ? 413 : err.status === 429 ? 429 : 502;
    const retryAfter = err.retryAfter;
    // Every model is out of its daily budget: tell the browser not to keep retrying.
    if (err.status === 429 && allExhausted(modelChain(MODELS[role]))) {
      console.error("agent route: all models over their daily limit", role);
      return Response.json(DAILY, { status: 429 });
    }
    const msg = tooLarge
      ? "This request is larger than the AI provider's per-minute limit for this model."
      : err.status === 429
        ? "The AI provider is rate-limiting us. Wait a few seconds and try again."
        : err.message.includes("_API_KEY is not set")
          ? "The server is not configured with an AI key yet."
          : "The AI provider returned an error.";
    console.error("agent route error:", role, err.status, err.message.slice(0, 300));
    return Response.json({ error: msg, retryAfter }, { status });
  }
}

function getErrorInfo(error: unknown): { status?: number; message: string; retryAfter?: number } {
  const err = error as { status?: number; message?: string; headers?: Headers; retryAfter?: number } | null;
  const headerRetry = err?.headers?.get?.("retry-after");
  const parsedHeader = headerRetry ? Number(headerRetry) : NaN;
  const retryAfter =
    typeof err?.retryAfter === "number" && Number.isFinite(err.retryAfter)
      ? err.retryAfter
      : Number.isFinite(parsedHeader)
        ? parsedHeader
        : undefined;
  return {
    status: typeof err?.status === "number" ? err.status : undefined,
    message: typeof err?.message === "string" ? err.message : "",
    retryAfter,
  };
}
