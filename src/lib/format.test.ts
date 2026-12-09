import { describe, expect, it } from "vitest";
import { formatCount, formatLocalDate, formatMoney, formatPercent, pad2 } from "./format";

describe("format utilities", () => {
  it("formats INR amounts with Indian digit grouping", () => {
    expect(formatMoney(125_000, "INR")).toBe("₹1,25,000");
    expect(formatMoney(500)).toBe("₹500");
  });

  it("falls back safely for unknown currency codes and non-finite numbers", () => {
    expect(formatMoney(1000, "INVALID")).toBe("INVALID 1,000");
    expect(formatMoney(Number.NaN, "INR")).toBe("₹0");
  });

  it("formats counts and percentages cleanly", () => {
    expect(formatCount(150_000)).toBe("1,50,000");
    expect(formatPercent(40)).toBe("40%");
    expect(formatPercent(12.54)).toBe("12.5%");
    expect(formatPercent(Number.POSITIVE_INFINITY)).toBe("0%");
  });

  it("pads two digits and formats local YYYY-MM-DD dates", () => {
    expect(pad2(4)).toBe("04");
    expect(formatLocalDate(new Date(2027, 4, 4))).toBe("2027-05-04");
  });
});
