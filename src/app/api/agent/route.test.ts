import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const create = vi.fn();
vi.mock("groq-sdk", () => ({
  default: class {
    chat = { completions: { create } };
  },
}));

const dailyLimit = (model: string) =>
  Object.assign(new Error(`429 Rate limit reached for model \`${model}\` on tokens per day (TPD). Please try again in 10m0s.`), {
    status: 429,
  });
const ok = (text: string) => ({ choices: [{ message: { content: text } }] });

let n = 0;
const request = (content = `brief ${++n}`, ip = `10.0.0.${n}`) =>
  new Request("http://localhost/api/agent", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-forwarded-for": ip },
    body: JSON.stringify({ role: "mastermind", messages: [{ role: "user", content }] }),
  });

describe("POST /api/agent", () => {
  beforeEach(() => {
    vi.resetModules();
    create.mockReset();
    process.env.GROQ_API_KEY = "test-key";
    delete process.env.GROQ_FALLBACK_MODELS;
  });

  it("falls back to the next model when the first one hits its daily limit, then skips it", async () => {
    const { POST } = await import("./route");
    create.mockImplementation(async ({ model }: { model: string }) => {
      if (model === "openai/gpt-oss-120b") throw dailyLimit(model);
      return ok(`{"from":"${model}"}`);
    });

    const res = await POST(request());
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ model: "qwen/qwen3.8-27b", fallback: true });

    // the exhausted model is skipped on the next call: one provider request, not two
    create.mockClear();
    await POST(request());
    expect(create).toHaveBeenCalledTimes(1);
    expect(create.mock.calls[0][0].model).toBe("qwen/qwen3.8-27b");
  });

  it("answers an identical request from the cache without calling the provider", async () => {
    const { POST } = await import("./route");
    create.mockResolvedValue(ok('{"a":1}'));
    await POST(request("same brief", "10.1.0.1"));
    const second = await POST(request("same brief", "10.1.0.2"));
    expect(await second.json()).toMatchObject({ cached: true, text: '{"a":1}' });
    expect(create).toHaveBeenCalledTimes(1);
  });

  it("reports a used-up daily quota once every model is out, and then stops calling the provider", async () => {
    const { POST } = await import("./route");
    create.mockImplementation(async ({ model }: { model: string }) => {
      throw dailyLimit(model);
    });
    const res = await POST(request());
    expect(res.status).toBe(429);
    expect(await res.json()).toMatchObject({ quota: "daily" });

    create.mockClear();
    const again = await POST(request());
    expect(await again.json()).toMatchObject({ quota: "daily" });
    expect(create).not.toHaveBeenCalled();
  });

  it("never leaks the provider's error text", async () => {
    const { POST } = await import("./route");
    create.mockRejectedValue(Object.assign(new Error("secret internal detail gsk_abc"), { status: 500 }));
    const res = await POST(request());
    expect(res.status).toBe(502);
    expect(JSON.stringify(await res.json())).not.toContain("gsk_");
  });
});
