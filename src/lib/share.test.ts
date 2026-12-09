import { describe, expect, it } from "vitest";
import { countdown, countdownLabel, decodeShare, encodeShare, sharedChecklist, sharedSchedule, whatsappChecklist } from "./share";
import type { FinalResult } from "./types";

const now = new Date(2027, 0, 1, 10, 0);
const result = {
  input: { eventType: "Tech workshop", date: "2027-01-13", budget: 25000, guests: 60, currency: "INR", city: "Pune", startTime: "10:00", endTime: "17:00" },
  plan: {
    schedule: [
      { id: "s1", start: "10:00", end: "10:30", title: "Registration", owner: "Volunteers" },
      { id: "s2", start: "10:35", end: "12:00", title: "Hands-on session" },
    ],
    budget: { total: 25000, currency: "INR", lines: [], reserve: 2000 },
    checklist: [
      { id: "c1", task: "Book the hall", category: "Venue", dueDaysBefore: 21, priority: "high" },
      { id: "c2", task: "Confirm caterer", category: "Food", dueDaysBefore: 7, priority: "high" },
      { id: "c3", task: "Print name badges", category: "Logistics", dueDaysBefore: 2, priority: "medium" },
      { id: "c4", task: "Test projector", category: "AV", dueDaysBefore: 1, priority: "medium", owner: "AV lead" },
      { id: "c5", task: "Set up registration desk", category: "Logistics", dueDaysBefore: 0, priority: "high" },
    ],
  },
} as unknown as FinalResult;

describe("share links", () => {
  it("round-trips the day-of plan through a compact URL-safe code", async () => {
    const code = await encodeShare(result);
    expect(code).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(code.length).toBeLessThan(800);
    const back = await decodeShare(code);
    expect(back?.t).toBe("Tech workshop");
    expect(sharedSchedule(back!)[0]).toMatchObject({ start: "10:00", title: "Registration", owner: "Volunteers" });
    expect(sharedSchedule(back!)[1].owner).toBeUndefined();
    expect(sharedChecklist(back!)).toHaveLength(5);
  });

  it("returns null for broken or tampered links instead of throwing", async () => {
    expect(await decodeShare("")).toBeNull();
    expect(await decodeShare("not-a-real-plan")).toBeNull();
    const code = await encodeShare(result);
    expect(await decodeShare(code.slice(0, code.length / 2))).toBeNull();
  });
});

describe("countdown", () => {
  it("counts days left, tasks due in the next 7 days, and overdue tasks", () => {
    // 12 days left: hall (T-21) is overdue; caterer due in 5 days; badges 10, projector 11, desk 12 -> later
    const c = countdown("2027-01-13", result.plan.checklist, now);
    expect(c).toEqual({ daysLeft: 12, dueThisWeek: 1, overdue: 1 });
    expect(countdownLabel(c)).toBe("12 days to go · 1 task due this week · 1 overdue");
  });

  it("says when the event is today or over", () => {
    expect(countdownLabel(countdown("2027-01-01", [], now))).toBe("It's today! · 0 tasks due this week");
    expect(countdownLabel(countdown("2026-12-25", [], now))).toBe("Event has passed");
  });
});

describe("WhatsApp checklist", () => {
  it("groups the final week, the day before and event day with WhatsApp formatting", () => {
    const text = whatsappChecklist(result, now);
    expect(text).toContain("*🎪 Tech workshop*");
    expect(text).toContain("📅 *Final week (T-7 to T-2)*\n☐ Confirm caterer ❗\n☐ Print name badges");
    expect(text).toContain("⏰ *Day before (T-1)*\n☐ Test projector _(AV lead)_");
    expect(text).toContain("🎉 *Event day*\n☐ Set up registration desk ❗");
    expect(text).not.toContain("Book the hall");
    expect(text).toContain("12 days to go");
  });
});
