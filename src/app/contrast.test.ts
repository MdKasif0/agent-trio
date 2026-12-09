import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * WCAG 2.1 AA guard for the design tokens in globals.css: every colour used for text must reach
 * 4.5:1 on every surface, in both themes. (`--ink-4` is decorative only and is excluded.)
 */
const css = readFileSync(fileURLToPath(new URL("./globals.css", import.meta.url)), "utf8");

function tokens(selector: string): Record<string, string> {
  const start = css.indexOf(selector);
  const block = css.slice(start, css.indexOf("}", start));
  return Object.fromEntries([...block.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]]));
}

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const luminance = (hex: string) => {
  const [r, g, b] = rgb(hex).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const TEXT = ["ink", "ink-2", "ink-3", "brand", "mm", "wh", "da", "ok", "warn", "bad"];
const SURFACES = ["canvas", "surface", "raised", "sunken"];

describe.each([
  ["light", '[data-theme="light"] {'],
  ["dark", '[data-theme="dark"] {'],
])("%s theme", (_name, selector) => {
  const t = tokens(selector);

  it("defines every token the check needs", () => {
    for (const k of [...TEXT, ...SURFACES, "on-brand"]) expect(t[k], k).toMatch(/^#/);
  });

  it.each(TEXT)("--%s text reaches 4.5:1 on every surface", (fg) => {
    for (const bg of SURFACES) expect(contrast(t[fg], t[bg]), `${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
  });

  it("button text on the brand colour reaches 4.5:1", () => {
    expect(contrast(t["on-brand"], t.brand)).toBeGreaterThanOrEqual(4.5);
  });
});
