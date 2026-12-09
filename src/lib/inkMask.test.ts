import { describe, expect, it } from "vitest";
import { INK_CURVE, INK_DURATION_MS, INK_SLOPE, inkCoverage, inkField, inkMaskSvg } from "./inkMask";

const W = 160;
const H = 100;
const field = inkField({ width: W, height: H, originX: 0.9, originY: 0.05, aspect: 1.6, seed: 3 });
const at = (x: number, y: number) => field[y * W + x];
const avg = (x0: number, y0: number, x1: number, y1: number) => {
  let s = 0;
  let n = 0;
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      s += at(x, y);
      n++;
    }
  }
  return s / n;
};

describe("inkField", () => {
  it("is rank-equalised: threshold p reveals p of the screen", () => {
    for (const p of [0.1, 0.25, 0.5, 0.75, 0.9]) {
      const shown = field.filter((a) => a / 255 > 1 - p).length / field.length;
      expect(shown).toBeCloseTo(p, 1);
    }
  });

  it("starts at the origin and finishes at the far corner", () => {
    expect(avg(W - 24, 0, W, 12)).toBeGreaterThan(200); // around the toggle: revealed first
    expect(avg(0, H - 16, 24, H)).toBeLessThan(40); // bottom-left: revealed last
  });

  it("is deterministic for a seed and different across seeds", () => {
    const again = inkField({ width: W, height: H, originX: 0.9, originY: 0.05, aspect: 1.6, seed: 3 });
    const other = inkField({ width: W, height: H, originX: 0.9, originY: 0.05, aspect: 1.6, seed: 4 });
    expect(Array.from(again)).toEqual(Array.from(field));
    expect(Array.from(other)).not.toEqual(Array.from(field));
  });

  it("has a ragged front: islands and droplets, not one smooth curve", () => {
    // A smooth front crosses each row at most once; ink crosses back and forth.
    let switches = 0;
    for (let y = 0; y < H; y++) for (let x = 1; x < W; x++) if (at(x, y) > 127 !== at(x - 1, y) > 127) switches++;
    expect(switches).toBeGreaterThan(H * 2);
  });
});

describe("timing curve", () => {
  it("matches the recording: 1.5 s, monotonic, from 0 to 1", () => {
    expect(INK_DURATION_MS).toBe(1500);
    expect(INK_CURVE[0]).toEqual([0, 0]);
    expect(INK_CURVE.at(-1)).toEqual([1, 1]);
    for (let i = 1; i < INK_CURVE.length; i++) {
      expect(INK_CURVE[i][0]).toBeGreaterThan(INK_CURVE[i - 1][0]);
      expect(INK_CURVE[i][1]).toBeGreaterThanOrEqual(INK_CURVE[i - 1][1]);
    }
    expect(inkCoverage(0.5)).toBeCloseTo(0.369, 3);
    expect(inkCoverage(-1)).toBe(0);
    expect(inkCoverage(2)).toBe(1);
  });
});

describe("inkMaskSvg", () => {
  it("animates the threshold along the curve, ending fully revealed", () => {
    const svg = inkMaskSvg("data:image/png;base64,AAAA", 1440, 900, 1500, "n1");
    expect(svg).toContain('dur="1500ms"');
    expect(svg).toContain(`slope="${INK_SLOPE}"`);
    const values = /values="([^"]+)"/.exec(svg)![1].split(";").map(Number);
    const keyTimes = /keyTimes="([^"]+)"/.exec(svg)![1].split(";");
    expect(values).toHaveLength(INK_CURVE.length);
    expect(keyTimes).toHaveLength(INK_CURVE.length);
    expect(values[0]).toBe(-INK_SLOPE); // nothing shows at the start
    expect(values.at(-1)).toBeGreaterThan(0); // the last pixel (alpha 0) is fully shown
    expect(svg).toContain("<!--n1-->");
  });
});
