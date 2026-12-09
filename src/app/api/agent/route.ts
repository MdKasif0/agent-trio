import { completeJSON, MODELS, type ChatMessage } from "@/lib/llm";
import { DEVILS_ADVOCATE_SYSTEM, MASTERMIND_SYSTEM, WORKHORSE_FIX_SYSTEM, WORKHORSE_SYSTEM } from "@/lib/prompts";

// Only these four agent personas can be called: this route is not an open LLM proxy.
const SYSTEM_PROMPTS = {
  mastermind: MASTERMIND_SYSTEM,
  workhorse: WORKHORSE_SYSTEM,
  workhorse_fix: WORKHORSE_FIX_SYSTEM,
  devils_advocate: DEVILS_ADVOCATE_SYSTEM,
} as const;

export type AgentRole = keyof typeof SYSTEM_PROMPTS;

const MAX_CHARS = 40_000;

export async function POST(request: Request) {
  let body: { role?: string; messages?: ChatMessage[]; temperature?: number; maxTokens?: number };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const system = SYSTEM_PROMPTS[body.role as AgentRole];
  if (!system) return Response.json({ error: "Unknown agent role" }, { status: 400 });

  const messages = (body.messages ?? []).filter(
    (m) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string",
  );
  const size = messages.reduce((n, m) => n + m.content.length, 0);
  if (messages.length === 0 || messages.length > 6 || size > MAX_CHARS) {
    return Response.json({ error: "Request too large or empty" }, { status: 413 });
  }

  try {
    const model = MODELS[body.role as AgentRole];
    const text = await completeJSON([{ role: "system", content: system }, ...messages], {
      model,
      temperature: typeof body.temperature === "number" ? Math.min(Math.max(body.temperature, 0), 1) : 0.4,
      maxTokens: typeof body.maxTokens === "number" ? body.maxTokens : 4096,
    });
    return Response.json({ text, model });
  } catch (e) {
    const err = e as { status?: number; message?: string };
    // "Request too large" can never succeed on retry, so don't report it as a 429.
    const tooLarge = err.message?.includes("Request too large");
    const status = tooLarge ? 413 : err.status === 429 ? 429 : 502;
    const retryAfter = (e as { headers?: Headers }).headers?.get?.("retry-after");
    const msg =
      tooLarge
        ? "This request is larger than the AI provider's per-minute limit for this model."
        : err.status === 429
        ? "The AI provider is rate-limiting us. Wait a few seconds and try again."
        : err.message?.includes("GROQ_API_KEY")
          ? "Server is missing its GROQ_API_KEY."
          : "The AI provider returned an error.";
    console.error("agent route error:", err.status, err.message);
    return Response.json({ error: msg, retryAfter: retryAfter ? Number(retryAfter) : undefined }, { status });
  }
}
