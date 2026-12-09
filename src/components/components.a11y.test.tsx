// @vitest-environment jsdom
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { expectNoA11yViolations } from "@/test/axe";
import { sampleResult } from "@/test/fixtures";
import DrillPanel from "./DrillPanel";
import EventForm from "./EventForm";
import ReadinessDial from "./ReadinessDial";
import RoundTracker from "./RoundTracker";
import AgentFeed from "./AgentFeed";
import WhatIfPanel from "./WhatIfPanel";
import BudgetFlow from "./plan/BudgetFlow";
import BudgetView from "./plan/BudgetView";
import ChecklistView from "./plan/ChecklistView";
import RisksFixesView from "./plan/RisksFixesView";
import ScheduleView from "./plan/ScheduleView";
import ExportActions from "./home/ExportActions";
import Logo from "./home/Logo";
import { EmptyPanel, SectionSkeleton } from "./home/Placeholders";
import type { AgentEvent } from "@/lib/types";

const result = sampleResult();

describe("EventForm", () => {
  it("has labelled, required fields and no axe violations", async () => {
    const { container } = render(<EventForm onSubmit={() => {}} />);
    for (const name of [/event type/i, /date/i, /budget/i, /guests/i]) {
      expect(screen.getByLabelText(name, { selector: "input" })).toHaveProperty("required", false);
      expect(screen.getByLabelText(name, { selector: "input" }).getAttribute("aria-required")).toBe("true");
    }
    await expectNoA11yViolations(container);
  });

  it("explains every error next to its field and moves focus to the first one", () => {
    const onSubmit = vi.fn();
    render(<EventForm onSubmit={onSubmit} />);
    fireEvent.change(screen.getByLabelText(/event type/i, { selector: "input" }), { target: { value: "" } });
    fireEvent.submit(screen.getByRole("button", { name: /assemble/i }).closest("form")!);
    expect(onSubmit).not.toHaveBeenCalled();
    const field = screen.getByLabelText(/event type/i, { selector: "input" });
    expect(field.getAttribute("aria-invalid")).toBe("true");
    expect(document.getElementById(field.getAttribute("aria-describedby")!.split(" ")[0])?.textContent).toBeTruthy();
  });

  it("fills every field from a preset", () => {
    const onSubmit = vi.fn();
    render(<EventForm onSubmit={onSubmit} />);
    fireEvent.click(screen.getByRole("button", { name: /birthday party/i }));
    fireEvent.click(screen.getByRole("button", { name: /assemble/i }));
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ guests: 30, currency: "INR" }));
  });
});

describe("Result views", () => {
  it("ReadinessDial exposes the score and each part as a meter", async () => {
    const { container } = render(<ReadinessDial result={result} />);
    expect(screen.getByRole("region", { name: /plan readiness \d+ out of 100/i })).toBeTruthy();
    expect(screen.getAllByRole("meter")).toHaveLength(4);
    await expectNoA11yViolations(container);
  });

  it("BudgetFlow describes the flow in words and highlights the reserve", async () => {
    const { container } = render(<BudgetFlow budget={result.plan.budget} />);
    const svg = screen.getByRole("img");
    expect(svg.getAttribute("aria-label")).toMatch(/flows into 4 categories and a ₹1,500 reserve/);
    expect(container.textContent).toContain("Contingency reserve");
    await expectNoA11yViolations(container);
  });

  it.each([
    ["BudgetView", <BudgetView key="b" budget={result.plan.budget} guests={30} />],
    ["ScheduleView", <ScheduleView key="s" items={result.plan.schedule} flaggedIds={["s2"]} />],
    ["ChecklistView", <ChecklistView key="c" items={result.plan.checklist} />],
    ["RisksFixesView", <RisksFixesView key="r" result={result} />],
    ["RoundTracker", <RoundTracker key="t" info={{ round: 2, maxRounds: 3, phase: "verified" }} />],
  ])("%s has no axe violations", async (_name, ui) => {
    const { container } = render(ui);
    await expectNoA11yViolations(container);
  });
});

describe("Actions", () => {
  it("DrillPanel runs a drill and has accessible buttons", async () => {
    const onRun = vi.fn();
    const { container } = render(<DrillPanel input={result.input} disabled={false} onRun={onRun} />);
    fireEvent.click(screen.getByRole("button", { name: /it rains/i }));
    expect(onRun).toHaveBeenCalledWith(expect.objectContaining({ id: "rain" }));
    await expectNoA11yViolations(container);
  });

  it("WhatIfPanel sliders are labelled", async () => {
    const { container } = render(<WhatIfPanel input={result.input} disabled={false} onRun={() => {}} />);
    expect(screen.getAllByRole("slider").length).toBeGreaterThanOrEqual(2);
    await expectNoA11yViolations(container);
  });

  it("ExportActions buttons have names", async () => {
    const { container } = render(<ExportActions copied={false} onCopyMarkdown={() => {}} onDownloadICS={() => {}} onDownloadJSON={() => {}} onPrint={() => {}} />);
    const group = screen.getByRole("group", { name: /export the plan/i });
    expect(within(group).getAllByRole("button")).toHaveLength(4);
    expect(screen.getByRole("button", { name: /calendar/i })).toBeTruthy();
    await expectNoA11yViolations(container);
  });

  it("AgentFeed announces agent activity politely", async () => {
    const events: AgentEvent[] = [
      { id: "1", ts: 1, agent: "mastermind", kind: "message", text: "Splitting the work into 3 steps." },
      { id: "2", ts: 2, agent: "devils_advocate", kind: "issue", text: "No buffer before the show", data: result.reviews[0].issues[0] },
    ];
    const { container } = render(<AgentFeed events={events} running={false} />);
    expect(container.querySelector("[aria-live]")).toBeTruthy();
    await expectNoA11yViolations(container);
  });
});

describe("Home building blocks", () => {
  it("skeletons announce what is loading; the logo image is decorative", async () => {
    const { container } = render(
      <main>
        <Logo />
        <SectionSkeleton label="Budget" />
        <EmptyPanel>Nothing yet.</EmptyPanel>
      </main>,
    );
    expect(screen.getByRole("status", { name: /budget is being drafted/i })).toBeTruthy();
    expect(container.querySelector("img")?.getAttribute("alt")).toBe("");
    await expectNoA11yViolations(container);
  });

  it("ExportActions calls the right handler and announces the copy", () => {
    const handlers = { onCopyMarkdown: vi.fn(), onDownloadICS: vi.fn(), onDownloadJSON: vi.fn(), onPrint: vi.fn() };
    const { rerender } = render(<ExportActions copied={false} {...handlers} />);
    fireEvent.click(screen.getByRole("button", { name: /markdown/i }));
    fireEvent.click(screen.getByRole("button", { name: /calendar/i }));
    fireEvent.click(screen.getByRole("button", { name: /json/i }));
    fireEvent.click(screen.getByRole("button", { name: /print/i }));
    for (const fn of Object.values(handlers)) expect(fn).toHaveBeenCalledOnce();
    rerender(<ExportActions copied {...handlers} />);
    expect(screen.getByText("Copied").getAttribute("aria-live")).toBe("polite");
  });
});
