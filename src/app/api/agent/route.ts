import { z } from "zod";
import { completeJSON, MODELS, TEMPERATURES } from "@/lib/llm";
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

function rateLimited(ip: string): number {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_PER_WINDOW) {
    hits.set(ip, recent);
    return Math.ceil((WINDOW_MS - (now - recent[0])) / 1000);
  }
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5_000) hits.clear(); // keep memory bounded
  return 0;
}

export async function POST(request: Request) {
  const ip =
    request.headers.get("x-nf-client-connection-ip") ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "local";
  const wait = rateLimited(ip);
  if (wait > 0) {
    return Response.json({ error: "Too many requests. Please wait a moment.", retryAfter: wait }, { status: 429 });
  }

  let raw: unknown;
  try {
    raw = await request.json();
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

  try {
    const model = MODELS[role];
    const text = await completeJSON([{ role: "system", content: SYSTEM_PROMPTS[role] }, ...messages], {
      model,
      temperature: TEMPERATURES[role],
      maxTokens: maxTokens ?? 3000,
    });
    return Response.json({ text, model });
  } catch (e) {
    // Never forward the key or raw provider errors to the client: log them, return a safe message.
    const err = e as { status?: number; message?: string; headers?: Headers };
    const tooLarge = err.message?.includes("Request too large");
    const status = tooLarge ? 413 : err.status === 429 ? 429 : 502;
    const retryAfter = err.headers?.get?.("retry-after");
    const msg = tooLarge
      ? "This request is larger than the AI provider's per-minute limit for this model."
      : err.status === 429
        ? "The AI provider is rate-limiting us. Wait a few seconds and try again."
        : err.message?.includes("GROQ_API_KEY")
          ? "The server is not configured with an AI key yet."
          : "The AI provider returned an error.";
    console.error("agent route error:", role, err.status, err.message?.slice(0, 300));
    return Response.json({ error: msg, retryAfter: retryAfter ? Number(retryAfter) : undefined }, { status });
  }
}
