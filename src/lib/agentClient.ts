// Browser-side call to one agent. Validates the JSON with zod and retries once,
// feeding the validation error back to the model so it can correct itself.

import type { z } from "zod";

export type AgentRole = "mastermind" | "workhorse" | "workhorse_fix" | "devils_advocate";
type Msg = { role: "user" | "assistant"; content: string };

function extractJson(text: string): unknown {
  const trimmed = text.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start >= 0 && end > start) return JSON.parse(trimmed.slice(start, end + 1));
    throw new Error("Model did not return JSON");
  }
}

/** Optional hook so the UI can show "waiting for rate limit" messages. */
let onWait: ((seconds: number) => void) | null = null;
export function setRateLimitListener(fn: ((seconds: number) => void) | null) {
  onWait = fn;
}

/** Every model is out of its daily budget: callers should stop the run, not continue. */
export class QuotaError extends Error {
  override name = "QuotaError";
}

/** Same-origin in the browser; tests can point it elsewhere. */
export const AGENT_URL = { value: "/api/agent" };

const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason ?? new DOMException("Cancelled", "AbortError"));
    const onAbort = () => {
      clearTimeout(t);
      reject(signal?.reason ?? new DOMException("Cancelled", "AbortError"));
    };
    const t = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });

async function post(
  role: AgentRole,
  messages: Msg[],
  temperature: number,
  maxTokens: number,
  signal?: AbortSignal,
): Promise<string> {
  // The server already falls back across models, so a 429 here means every model is busy:
  // retry at most twice, and not at all when the daily quota is gone.
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(AGENT_URL.value, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role, messages, temperature, maxTokens }),
      signal,
    });
    const data = (await res.json().catch(() => ({}))) as { text?: string; error?: string; retryAfter?: number; quota?: string };
    if (res.ok && typeof data.text === "string") return data.text;
    if (data.quota === "daily") throw new QuotaError(data.error || "Today's AI quota is used up.");
    // back off on rate limits / transient provider errors
    if ((res.status === 429 || res.status >= 500) && attempt < 2) {
      // Gemini's free tier is limited per minute: wait as long as the server says (max 30 s).
      const wait = data.retryAfter ? Math.min(data.retryAfter, 30) * 1000 : 4000 * (attempt + 1);
      onWait?.(Math.round(wait / 1000));
      await sleep(wait, signal);
      continue;
    }
    throw new Error(data.error || `Agent call failed (${res.status})`);
  }
  throw new Error("Agent call failed");
}

export async function chatJSON<T>(
  role: AgentRole,
  user: string,
  schema: z.ZodType<T>,
  opts: { temperature?: number; maxTokens?: number; signal?: AbortSignal } = {},
): Promise<T> {
  const messages: Msg[] = [{ role: "user", content: user }];
  let lastError = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    const text = await post(role, messages, opts.temperature ?? 0.4, opts.maxTokens ?? 4096, opts.signal);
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
      { role: "assistant", content: text.slice(0, 12_000) },
      { role: "user", content: `Your JSON was invalid (${lastError}). Reply again with ONLY the corrected JSON object in the required shape.` },
    );
  }
  throw new Error(`Agent output failed validation: ${lastError}`);
}
