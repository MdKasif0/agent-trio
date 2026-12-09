// @vitest-environment jsdom
import { Blob as NodeBlob } from "node:buffer";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { expectNoA11yViolations } from "@/test/axe";
import { sampleResult } from "@/test/fixtures";
import HowItWorks from "./HowItWorks";
import PrintPlan from "./PrintPlan";
import TakeItWithYou from "./TakeItWithYou";
import ThemeToggle from "./ThemeToggle";
import VoiceBrief from "./VoiceBrief";

afterEach(() => {
  vi.unstubAllGlobals();
  delete (window as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition;
});

/** A stand-in for the browser's speech recognition that the test drives by hand. */
class FakeRecognition {
  static last: FakeRecognition | null = null;
  lang = "";
  interimResults = false;
  continuous = false;
  maxAlternatives = 1;
  onresult: ((e: unknown) => void) | null = null;
  onerror: ((e: { error: string }) => void) | null = null;
  onend: (() => void) | null = null;
  start = vi.fn(() => {
    FakeRecognition.last = this;
  });
  stop = vi.fn(() => this.onend?.());
  abort = vi.fn();
  say(text: string) {
    const result = Object.assign([{ transcript: text }], { isFinal: true });
    this.onresult?.({ resultIndex: 0, results: [result] });
    this.onend?.();
  }
}

describe("VoiceBrief", () => {
  it("renders nothing where the browser has no speech recognition", () => {
    const { container } = render(<VoiceBrief onParsed={() => {}} />);
    expect(container.innerHTML).toBe("");
  });

  it("turns speech into form fields", async () => {
    (window as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition = FakeRecognition;
    const onParsed = vi.fn();
    const { container } = render(<VoiceBrief onParsed={onParsed} />);
    const mic = await screen.findByRole("button", { name: /speak your event/i });
    await expectNoA11yViolations(container);

    fireEvent.click(mic);
    expect(FakeRecognition.last?.lang).toBe("en-IN");
    expect(mic.getAttribute("aria-pressed")).toBe("true");

    act(() => FakeRecognition.last!.say("Birthday for 30 kids in Pune, ₹20,000"));
    expect(onParsed).toHaveBeenCalledWith(
      expect.objectContaining({ eventType: "Birthday", guests: 30, city: "Pune", budget: 20000 }),
      "Birthday for 30 kids in Pune, ₹20,000",
    );
    expect(screen.getByText(/filled 4 fields/i)).toBeTruthy();
  });

  it("explains a blocked microphone", async () => {
    (window as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition = FakeRecognition;
    render(<VoiceBrief onParsed={() => {}} />);
    fireEvent.click(await screen.findByRole("button", { name: /speak your event/i }));
    act(() => FakeRecognition.last!.onerror?.({ error: "not-allowed" }));
    expect(screen.getByText(/microphone access is blocked/i)).toBeTruthy();
  });
});

describe("TakeItWithYou", () => {
  it("builds a share link and QR code, and copies the WhatsApp checklist", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
    vi.stubGlobal("Blob", NodeBlob); // jsdom's Blob has no .stream() for CompressionStream
    const { container } = render(<TakeItWithYou result={sampleResult()} />);

    const link = (await screen.findByDisplayValue(/\/plan#p=/)) as HTMLInputElement;
    expect(link.value).toMatch(/^http:\/\/localhost(:\d+)?\/plan#p=[\w-]+$/);
    expect(container.querySelector('img[src^="data:image/svg+xml"]')).toBeTruthy();
    await expectNoA11yViolations(container);

    fireEvent.click(screen.getByRole("button", { name: /copy/i, hidden: false }));
    await waitFor(() => expect(writeText).toHaveBeenCalled());
  });
});

describe("ThemeToggle", () => {
  it("is a labelled radio group that switches the theme", async () => {
    document.documentElement.dataset.theme = "light";
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("reduce"), media: q, addEventListener() {}, removeEventListener() {} }));
    const { container } = render(<ThemeToggle />);
    const dark = screen.getByRole("radio", { name: /dark theme/i });
    fireEvent.click(dark);
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(localStorage.getItem("theme") ?? localStorage.getItem(Object.keys(localStorage)[0] ?? "")).toBe("dark");
    await expectNoA11yViolations(container);
  });
});

describe("ThemeToggle ink splash", () => {
  it("reveals the new theme through an ink mask inside a view transition, then cleans up", async () => {
    document.documentElement.dataset.theme = "light";
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} }));
    // jsdom has no canvas: a minimal 2-D context is enough to build the mask.
    const ctx = { createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData: vi.fn() };
    const getContext = vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(ctx as unknown as CanvasRenderingContext2D);
    const toDataURL = vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue("data:image/png;base64,AAAA");
    let finish!: () => void;
    const startViewTransition = vi.fn((update: () => void) => {
      update();
      return { ready: Promise.resolve(), finished: new Promise<void>((r) => (finish = r)) };
    });
    (document as unknown as { startViewTransition: unknown }).startViewTransition = startViewTransition;

    render(<ThemeToggle />);
    fireEvent.click(screen.getByRole("radio", { name: /dark theme/i }));

    const root = document.documentElement;
    expect(startViewTransition).toHaveBeenCalledOnce();
    expect(root.dataset.theme).toBe("dark");
    expect(root.classList.contains("theme-ink")).toBe(true);
    const mask = root.style.getPropertyValue("--theme-ink-mask");
    expect(mask).toMatch(/^url\("data:image\/svg\+xml;base64,/);
    expect(atob(mask.slice(31, -2))).toContain("<animate attributeName=\"intercept\"");

    // A second click while the ink is still spreading is ignored.
    fireEvent.click(screen.getByRole("radio", { name: /light theme/i }));
    expect(startViewTransition).toHaveBeenCalledOnce();

    await act(async () => finish());
    expect(root.classList.contains("theme-ink")).toBe(false);
    expect(root.style.getPropertyValue("--theme-ink-mask")).toBe("");

    delete (document as unknown as { startViewTransition?: unknown }).startViewTransition;
    getContext.mockRestore();
    toDataURL.mockRestore();
  });
});

describe("Static sections", () => {
  it("HowItWorks and the print layout have no axe violations", async () => {
    const how = render(<HowItWorks />);
    await expectNoA11yViolations(how.container);
    how.unmount();
    const print = render(<PrintPlan result={sampleResult()} />);
    expect(print.container.textContent).toContain("Birthday party");
    await expectNoA11yViolations(print.container);
  });
});

describe("SharedPlanView", () => {
  it("opens a plan straight from the link, with keyboard-operable tabs", async () => {
    vi.stubGlobal("Blob", NodeBlob);
    const { encodeShare } = await import("@/lib/share");
    window.location.hash = `p=${await encodeShare(sampleResult())}`;
    const { default: SharedPlanView } = await import("./SharedPlanView");
    const { container } = render(<SharedPlanView />);

    expect(await screen.findByRole("heading", { level: 1, name: /birthday party/i })).toBeTruthy();
    const tabs = screen.getAllByRole("tab");
    expect(tabs[0].getAttribute("aria-selected")).toBe("true");
    fireEvent.keyDown(tabs[0], { key: "ArrowRight" });
    expect(screen.getByRole("tab", { name: /checklist/i }).getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(screen.getByRole("tab", { name: /checklist/i }));
    await expectNoA11yViolations(container);
  });
});
