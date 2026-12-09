import { describe, expect, it } from "vitest";
import type { FinalResult } from "./types";
import { planToICS, planToJSON } from "./exportPlan";

const result: FinalResult = {
  input: {
    eventType: "Community Meetup",
    date: "2027-05-04",
    budget: 100_000,
    guests: 50,
    currency: "INR",
  },
  plan: {
    schedule: [
      {
        id: "T1",
        start: "09:05",
        end: "10:30",
        title: "Opening, keynote; intro\nsecond line",
        description: "Meet, greet; begin\nnow",
        owner: "A, Team; One",
      },
      { id: "T2", start: "10:30", end: "11:00", title: "Break" },
    ],
    budget: { total: 100_000, currency: "INR", lines: [], reserve: 0 },
    checklist: [],
  },
  steps: [],
  reviews: [],
  risks: [],
  status: "approved",
  rounds: 1,
  verified: true,
  remainingIssues: [],
  revisionLog: [],
};

describe("planToICS", () => {
  it("exports each schedule item with local floating date/time and CRLF line endings", () => {
    const ics = planToICS(result);
    expect((ics.match(/BEGIN:VEVENT/g) ?? [])).toHaveLength(2);
    expect(ics).toContain("PRODID:-//Agent Trio//EN");
    expect(ics).toContain("VERSION:2.0");
    expect(ics).toContain("DTSTART:20270504T090500");
    expect(ics).toContain("DTEND:20270504T103000");
    expect(ics).toMatch(/DTSTAMP:\d{8}T\d{6}Z/);
    expect(ics.endsWith("\r\n")).toBe(true);
    expect(ics.replace(/\r\n/g, "")).not.toContain("\n");
  });

  it("escapes commas, semicolons, and newlines in event text", () => {
    const ics = planToICS(result);
    expect(ics).toContain("SUMMARY:Opening\\, keynote\\; intro\\nsecond line");
    expect(ics).toContain("DESCRIPTION:Meet\\, greet\\; begin\\nnow\\nOwner: A\\, Team\\; One");
  });
});

describe("planToJSON", () => {
  it("pretty-prints JSON that round-trips the complete result", () => {
    const json = planToJSON(result);
    expect(json).toContain("\n  \"input\"");
    expect(JSON.parse(json)).toEqual(result);
  });
});
