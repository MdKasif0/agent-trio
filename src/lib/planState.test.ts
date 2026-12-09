import { describe, expect, it } from "vitest";
import { sampleResult } from "@/test/fixtures";
import { announceResult, appendAgentEvent, exportFileName, flaggedItems, liveView, nextTabIndex, parseSavedPlan, reviewStats } from "./planState";
import type { AgentEvent, Issue } from "./types";

const ev = (over: Partial<AgentEvent>): AgentEvent => ({ id: "e", ts: 0, agent: "system", kind: "message", text: "", ...over });

describe("announceResult", () => {
  it("reads out a verified plan", () => {
    expect(announceResult(sampleResult())).toBe("Plan ready after 2 review rounds. Verified.");
  });
  it("counts open risks and names the drill", () => {
    const issue: Issue = { id: "x", section: "budget", severity: "major", problem: "p", fix: "f", source: "rule" };
    const r = sampleResult({ verified: false, rounds: 1, remainingIssues: [issue], whatIf: { budgetFrom: 1, guestsFrom: 1, drill: "It rains" } });
    expect(announceResult(r)).toBe("Plan ready after 1 review round. Needs attention, 1 open risk. Survived the drill: It rains.");
  });
});

describe("flaggedItems", () => {
  it("flags schedule and budget items named in open issues only", () => {
    const r = sampleResult();
    const issues: Issue[] = [
      { id: "1", section: "schedule", severity: "major", problem: "Magic show overruns", fix: "Shorten it", source: "ai" },
      { id: "2", section: "budget", severity: "minor", problem: "Catering is tight", fix: "Trim", source: "ai", resolved: true },
      { id: "3", section: "budget", severity: "major", problem: "decor too costly", fix: "Cut decor", source: "ai" },
    ];
    expect(flaggedItems(r.plan, issues)).toEqual({ schedule: ["s2"], budget: ["b4"] });
  });
});

describe("appendAgentEvent", () => {
  it("collapses repeated system notes into a counter", () => {
    let list: AgentEvent[] = [];
    list = appendAgentEvent(list, ev({ id: "a", text: "Waiting for quota" }));
    list = appendAgentEvent(list, ev({ id: "b", text: "Waiting for quota" }));
    list = appendAgentEvent(list, ev({ id: "c", text: "Waiting for quota" }));
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ id: "a", text: "Waiting for quota (×3)" });
  });
  it("keeps agent messages separate", () => {
    const list = appendAgentEvent([ev({ agent: "mastermind", text: "Hi" })], ev({ agent: "mastermind", text: "Hi" }));
    expect(list).toHaveLength(2);
  });
});

describe("parseSavedPlan", () => {
  it("restores a well-formed plan", () => {
    expect(parseSavedPlan(JSON.stringify(sampleResult()))?.input.city).toBe("Pune");
  });
  it.each([null, "", "not json", "null", "{}", JSON.stringify({ plan: {}, input: {}, reviews: "x" })])("ignores %j", (raw) => {
    expect(parseSavedPlan(raw)).toBeNull();
  });
});

describe("exportFileName", () => {
  it("slugs the event type", () => {
    expect(exportFileName(sampleResult(), "ics")).toBe("birthday-party-2027-02-14.ics");
    const odd = sampleResult({ input: { ...sampleResult().input, eventType: "  ★★ " } });
    expect(exportFileName(odd, "json")).toBe("event-2027-02-14.json");
  });
});

describe("nextTabIndex", () => {
  it("wraps arrows and jumps with Home/End", () => {
    expect(nextTabIndex("ArrowRight", 3, 4)).toBe(0);
    expect(nextTabIndex("ArrowLeft", 0, 4)).toBe(3);
    expect(nextTabIndex("Home", 2, 4)).toBe(0);
    expect(nextTabIndex("End", 0, 4)).toBe(3);
    expect(nextTabIndex("Enter", 1, 4)).toBe(-1);
  });
});

describe("reviewStats and liveView", () => {
  it("counts caught and fixed issues", () => {
    expect(reviewStats(sampleResult())).toEqual({ caught: 1, fixed: 1 });
    expect(reviewStats(null)).toEqual({ caught: 0, fixed: 0 });
  });
  it("uses the latest streamed draft until a result exists", () => {
    const draft = sampleResult().plan;
    const events = [ev({ kind: "round", data: { round: 1, maxRounds: 3, phase: "reviewing" } }), ev({ kind: "artifact", data: { ...draft, checklist: [] } })];
    const live = liveView(events, null);
    expect(live.roundInfo?.round).toBe(1);
    expect(live.ready).toEqual({ schedule: true, budget: true, checklist: false, risks: false });
    expect(liveView([], sampleResult()).ready.risks).toBe(true);
  });
});
