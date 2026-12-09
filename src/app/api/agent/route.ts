import { completeJSON, MODEL, WORKER_MODEL, type ChatMessage } from "@/lib/llm";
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
    const model = body.role === "workhorse" || body.role === "workhorse_fix" ? WORKER_MODEL : MODEL;
    const text = await completeJSON([{ role: "system", content: system }, ...messages], {
      model,
      temperature: typeof body.temperature === "number" ? Math.min(Math.max(body.temperature, 0), 1) : 0.4,
      maxTokens: typeof body.maxTokens === "number" ? body.maxTokens : 4096,
    });
    return Response.json({ text, model });
  } catch (e) {
    const err = e as { status?: number; message?: string };
    const status = err.status === 429 ? 429 : 502;
    const retryAfter = (e as { headers?: Headers }).headers?.get?.("retry-after");
    const msg =
      err.status === 429
        ? "The AI provider is rate-limiting us. Wait a few seconds and try again."
        : err.message?.includes("GROQ_API_KEY")
          ? "Server is missing its GROQ_API_KEY."
          : "The AI provider returned an error.";
    console.error("agent route error:", err.status, err.message);
    return Response.json({ error: msg, retryAfter: retryAfter ? Number(retryAfter) : undefined }, { status });
  }
}
