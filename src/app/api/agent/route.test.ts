import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const PRIMARY = "gemini-3.5-flash-lite";
const BACKUP = "gemini-backup";

/** A fake Gemini generateContent endpoint: `answer(model)` returns JSON text or throws a quota error. */
let answer: (model: string) => string | { status: number; error: Record<string, unknown> };
const calls: { model: string; body: Record<string, unknown> }[] = [];
const fakeGemini = vi.fn(async (url: string, init: RequestInit) => {
  const model = decodeURIComponent(/models\/([^:]+):generateContent/.exec(url)![1]);
  calls.push({ model, body: JSON.parse(String(init.body)) });
  const out = answer(model);
  if (typeof out === "string") {
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: out }] } }] }), { status: 200 });
  }
  return new Response(JSON.stringify({ error: out.error }), { status: out.status });
});

const dailyLimit = {
  status: 429,
  error: {
    code: 429,
    status: "RESOURCE_EXHAUSTED",
    message: "Quota exceeded for metric: generate_content_free_tier_requests, limit: 500, model: x (GenerateRequestsPerDayPerProjectPerModel-FreeTier)",
    details: [{ "@type": "type.googleapis.com/google.rpc.RetryInfo", retryDelay: "3600s" }],
  },
};
const minuteLimit = {
  status: 429,
  error: {
    code: 429,
    status: "RESOURCE_EXHAUSTED",
    message: "Quota exceeded for metric: generate_content_free_tier_requests (GenerateRequestsPerMinutePerProjectPerModel-FreeTier)",
    details: [{ "@type": "type.googleapis.com/google.rpc.RetryInfo", retryDelay: "17s" }],
  },
};

let n = 0;
const request = (content = `brief ${++n}`, ip = `10.0.0.${n}`) =>
  new Request("http://localhost/api/agent", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-forwarded-for": ip },
    body: JSON.stringify({ role: "mastermind", messages: [{ role: "user", content }] }),
  });

describe("POST /api/agent (Gemini)", () => {
  beforeEach(() => {
    vi.resetModules();
    calls.length = 0;
    fakeGemini.mockClear();
    vi.stubGlobal("fetch", fakeGemini);
    process.env.GEMINI_API_KEY = "test-key";
    delete process.env.GEMINI_MODEL;
    delete process.env.GROQ_API_KEY;
    delete process.env.GROQ_FALLBACK_MODELS;
    process.env.FALLBACK_MODELS = BACKUP;
  });
  afterEach(() => vi.unstubAllGlobals());

  it("calls Gemini 3.5 Flash-Lite in JSON mode with the agent's system prompt and no sampling parameters", async () => {
    const { POST } = await import("./route");
    answer = () => '{"ok":true}';
    const res = await POST(request());
    expect(await res.json()).toMatchObject({ text: '{"ok":true}', model: PRIMARY });
    const { body } = calls[0];
    expect(calls[0].model).toBe(PRIMARY);
    expect(body.generationConfig).toMatchObject({ responseMimeType: "application/json", thinkingConfig: { thinkingLevel: "low" } });
    expect(body.generationConfig).not.toHaveProperty("temperature");
    expect(JSON.stringify(body.systemInstruction)).toContain("MASTERMIND");
    expect(body.contents).toEqual([{ role: "user", parts: [{ text: expect.any(String) }] }]);
  });

  it("falls back when the model hits its daily limit, then skips it", async () => {
    const { POST } = await import("./route");
    answer = (model) => (model === PRIMARY ? dailyLimit : `{"from":"${model}"}`);
    const res = await POST(request());
    expect(await res.json()).toMatchObject({ model: BACKUP, fallback: true });

    calls.length = 0;
    await POST(request());
    expect(calls.map((c) => c.model)).toEqual([BACKUP]);
  });

  it("passes Gemini's retry delay to the browser on a per-minute limit", async () => {
    process.env.FALLBACK_MODELS = "";
    const { POST } = await import("./route");
    answer = () => minuteLimit;
    const res = await POST(request());
    expect(res.status).toBe(429);
    expect(await res.json()).toMatchObject({ retryAfter: 17 });
  });

  it("answers an identical request from the cache without calling Gemini", async () => {
    const { POST } = await import("./route");
    answer = () => '{"a":1}';
    await POST(request("same brief", "10.1.0.1"));
    const second = await POST(request("same brief", "10.1.0.2"));
    expect(await second.json()).toMatchObject({ cached: true, text: '{"a":1}' });
    expect(calls).toHaveLength(1);
  });

  it("reports a used-up daily quota once every model is out, then stops calling Gemini", async () => {
    const { POST } = await import("./route");
    answer = () => dailyLimit;
    const res = await POST(request());
    expect(res.status).toBe(429);
    expect(await res.json()).toMatchObject({ quota: "daily" });

    calls.length = 0;
    expect(await (await POST(request())).json()).toMatchObject({ quota: "daily" });
    expect(calls).toHaveLength(0);
  });

  it("says the server has no key, without leaking provider details", async () => {
    delete process.env.GEMINI_API_KEY;
    const { POST } = await import("./route");
    const res = await POST(request());
    expect(await res.json()).toMatchObject({ error: "The server is not configured with an AI key yet." });
  });

  it("refuses calls from other websites before touching the model", async () => {
    const { POST } = await import("./route");
    const res = await POST(
      new Request("http://localhost/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json", host: "localhost", origin: "https://evil.example" },
        body: JSON.stringify({ role: "mastermind", messages: [{ role: "user", content: "hi" }] }),
      }),
    );
    expect(res.status).toBe(403);
    expect(fakeGemini).not.toHaveBeenCalled();
  });

  it("rejects oversized bodies, unknown roles and bad JSON", async () => {
    const { POST } = await import("./route");
    const big = await POST(request("x".repeat(70_000)));
    expect(big.status).toBe(413);
    const role = await POST(
      new Request("http://localhost/api/agent", { method: "POST", body: JSON.stringify({ role: "admin", messages: [{ role: "user", content: "hi" }] }) }),
    );
    expect(role.status).toBe(400);
    const bad = await POST(new Request("http://localhost/api/agent", { method: "POST", body: "{nope" }));
    expect(bad.status).toBe(400);
    expect(fakeGemini).not.toHaveBeenCalled();
  });

  it("rate-limits one IP with a Retry-After header", async () => {
    answer = () => JSON.stringify({ ok: true });
    const { POST } = await import("./route");
    let last: Response | undefined;
    for (let i = 0; i < 31; i++) last = await POST(request(`same ip ${i}`, "192.0.2.77"));
    expect(last!.status).toBe(429);
    expect(Number(last!.headers.get("Retry-After"))).toBeGreaterThan(0);
  });
});
