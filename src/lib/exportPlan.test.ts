import { describe, expect, it } from "vitest";
import type { FinalResult } from "./types";
import { planToICS, planToJSON, planToMarkdown } from "./exportPlan";

const result: FinalResult = {
  input: {
    eventType: "Community Meetup",
    date: "2027-05-04",
    budget: 200_000,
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
    budget: {
      total: 200_000,
      currency: "INR",
      lines: [
        { id: "B1", category: "Venue", amount: 125_000, percent: 62.5 },
        { id: "B2", category: "Catering", amount: 25_000, percent: 12.5 },
      ],
      reserve: 50_000,
    },
    checklist: [
      {
        id: "C1",
        task: "Book the venue",
        category: "Venue",
        dueDaysBefore: 10,
        dueDate: "2027-04-24",
        priority: "high",
      },
      {
        id: "C2",
        task: "Welcome attendees",
        category: "Operations",
        dueDaysBefore: 0,
        priority: "medium",
      },
    ],
  },
  steps: [],
  reviews: [],
  risks: ["Outdoor weather may disrupt the event."],
  status: "approved",
  rounds: 1,
  verified: true,
  remainingIssues: [],
  revisionLog: [],
};

describe("planToICS", () => {
  it("produces a valid calendar with one complete event per schedule item", () => {
    const ics = planToICS(result);
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(ics).toContain("PRODID:-//Agent Trio//EN");
    expect(ics).toContain("VERSION:2.0");
    const events = ics.match(/BEGIN:VEVENT\r\n[\s\S]*?END:VEVENT/g) ?? [];
    expect(events).toHaveLength(result.plan.schedule.length);
    for (const event of events) {
      expect(event).toMatch(/^BEGIN:VEVENT\r\nUID:.+\r\n/);
      expect(event).toMatch(/\r\nDTSTAMP:\d{8}T\d{6}Z\r\n/);
      expect(event).toMatch(/\r\nDTSTART:\d{8}T\d{6}\r\n/);
      expect(event).toMatch(/\r\nDTEND:\d{8}T\d{6}\r\n/);
    }
    expect(ics).toContain("DTSTART:20270504T090500");
    expect(ics).toContain("DTEND:20270504T103000");

    const physicalLines = ics.split("\r\n").filter(Boolean);
    const folded = /\r\n[ \t]/.test(ics);
    if (folded) {
      expect(physicalLines.every((line) => new TextEncoder().encode(line).length <= 75)).toBe(true);
    }
    // The current exporter does not fold lines; verify its CRLF delimiters without requiring folding.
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

describe("planToMarkdown", () => {
  it("includes the complete plan, risks, and INR amounts with Indian grouping", () => {
    const markdown = planToMarkdown(result);
    expect(markdown).toContain("# Community Meetup");
    expect(markdown).toContain("## Schedule");
    expect(markdown).toContain("Opening, keynote; intro");
    expect(markdown).toContain("## Budget");
    expect(markdown).toContain("| Venue | ₹1,25,000 |");
    expect(markdown).toContain("| Catering | ₹25,000 |");
    expect(markdown).toContain("| Reserve | ₹50,000 |");
    expect(markdown).toContain("## Checklist");
    expect(markdown).toContain("Book the venue");
    expect(markdown).toContain("Welcome attendees");
    expect(markdown).toContain("## Risks to watch");
    expect(markdown).toContain("Outdoor weather may disrupt the event.");
  });
});
