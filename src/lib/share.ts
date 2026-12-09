import { z } from "zod";
import type { ChecklistItem, FinalResult, ScheduleItem } from "./types";
import { daysUntil } from "./validators";

/**
 * Share links: the day-of plan is packed into the URL fragment (#p=…), deflate-compressed and base64url-encoded.
 * The part after # is never sent to the server, so nothing is stored anywhere.
 */
const SharedZ = z.object({
  v: z.literal(1),
  t: z.string().max(120),
  d: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  c: z.string().max(80).default(""),
  s: z.string().max(5),
  e: z.string().max(5),
  g: z.number().int().min(1).max(100000),
  sch: z.array(z.tuple([z.string().max(5), z.string().max(5), z.string().max(160), z.string().max(60)])).max(40),
  chk: z.array(z.tuple([z.string().max(200), z.string().max(40), z.number().int().min(0).max(400), z.enum(["high", "medium", "low"])])).max(60),
});
export type SharedPlan = z.infer<typeof SharedZ>;

export function toShared(result: FinalResult): SharedPlan {
  const { input, plan } = result;
  return {
    v: 1,
    t: input.eventType,
    d: input.date,
    c: input.city ?? "",
    s: input.startTime ?? "",
    e: input.endTime ?? "",
    g: input.guests,
    sch: plan.schedule.map((i) => [i.start, i.end, i.title.slice(0, 160), (i.owner ?? "").slice(0, 60)]),
    chk: plan.checklist.map((t) => [t.task.slice(0, 200), t.category.slice(0, 40), Math.max(0, t.dueDaysBefore), t.priority]),
  };
}

const b64url = (bytes: Uint8Array) => {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const fromB64url = (s: string) => {
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(bin, (ch) => ch.charCodeAt(0));
};

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Blob([bytes as BlobPart]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

export async function encodeShare(result: FinalResult): Promise<string> {
  const json = new TextEncoder().encode(JSON.stringify(toShared(result)));
  return b64url(await pipe(json, new CompressionStream("deflate-raw")));
}

/** Returns null for anything that is not a valid share payload (never throws). */
export async function decodeShare(code: string): Promise<SharedPlan | null> {
  try {
    if (!code || code.length > 12000) return null;
    const raw = await pipe(fromB64url(code), new DecompressionStream("deflate-raw"));
    const parsed = SharedZ.safeParse(JSON.parse(new TextDecoder().decode(raw)));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function sharedSchedule(p: SharedPlan): ScheduleItem[] {
  return p.sch.map(([start, end, title, owner], i) => ({ id: `s${i + 1}`, start, end, title, ...(owner ? { owner } : {}) }));
}

export function sharedChecklist(p: SharedPlan): ChecklistItem[] {
  return p.chk.map(([task, category, dueDaysBefore, priority], i) => ({ id: `c${i + 1}`, task, category, dueDaysBefore, priority }));
}

/** "12 days to go · 3 tasks due this week" */
export interface Countdown {
  daysLeft: number;
  dueThisWeek: number;
  overdue: number;
}

export function countdown(date: string, tasks: { dueDaysBefore: number }[], now = new Date()): Countdown {
  const daysLeft = daysUntil(date, now);
  let dueThisWeek = 0;
  let overdue = 0;
  for (const t of tasks) {
    const dueIn = daysLeft - Math.max(0, t.dueDaysBefore); // days from today until the task is due
    if (dueIn < 0) overdue++;
    else if (dueIn <= 6) dueThisWeek++;
  }
  return { daysLeft, dueThisWeek, overdue };
}

export function countdownLabel(c: Countdown): string {
  const when = c.daysLeft > 1 ? `${c.daysLeft} days to go` : c.daysLeft === 1 ? "Tomorrow!" : c.daysLeft === 0 ? "It's today!" : "Event has passed";
  const parts = [when];
  if (c.daysLeft >= 0) parts.push(`${c.dueThisWeek} task${c.dueThisWeek === 1 ? "" : "s"} due this week`);
  if (c.overdue > 0 && c.daysLeft >= 0) parts.push(`${c.overdue} overdue`);
  return parts.join(" · ");
}

/** Checklist for a WhatsApp group: this week (T-7…T-2), the day before, and event day, with WhatsApp *bold*. */
export function whatsappChecklist(result: FinalResult, now = new Date()): string {
  const { input, plan } = result;
  const c = countdown(input.date, plan.checklist, now);
  const line = (t: ChecklistItem) => `☐ ${t.task}${t.priority === "high" ? " ❗" : ""}${t.owner ? ` _(${t.owner})_` : ""}`;
  const groups: [string, ChecklistItem[]][] = [
    ["📅 *Final week (T-7 to T-2)*", plan.checklist.filter((t) => t.dueDaysBefore >= 2 && t.dueDaysBefore <= 7)],
    ["⏰ *Day before (T-1)*", plan.checklist.filter((t) => t.dueDaysBefore === 1)],
    ["🎉 *Event day*", plan.checklist.filter((t) => t.dueDaysBefore <= 0)],
  ];
  const first = plan.schedule[0];
  const header = [
    `*🎪 ${input.eventType}*`,
    `🗓️ ${input.date}${input.startTime ? ` · ${input.startTime}–${input.endTime}` : ""}${input.city ? ` · 📍 ${input.city}` : ""}`,
    `👥 ${input.guests} guests · ⏳ ${countdownLabel(c)}`,
  ];
  const body = groups
    .filter(([, items]) => items.length)
    .map(([title, items]) => `${title}\n${items.map(line).join("\n")}`);
  return [
    header.join("\n"),
    ...body,
    first ? `▶️ Starts with: ${first.title} at ${first.start}` : "",
    "_Planned with Agent Trio_",
  ]
    .filter(Boolean)
    .join("\n\n");
}
