import type { IconName } from "@/components/Icons";
import type { EventInput } from "./types";

/** One-click "disaster drill": a realistic thing going wrong, which the Trio must re-plan around. */
export interface Drill {
  id: string;
  icon: IconName;
  title: string;
  /** What happens, written for the agents. */
  scenario: string;
  /** Numbers the drill changes (if any). */
  apply?: (input: EventInput) => { budget?: number; guests?: number };
}

export const DRILLS: Drill[] = [
  {
    id: "rain",
    icon: "rain",
    title: "It rains",
    scenario:
      "Heavy rain is forecast for the whole event day. Anything outdoors must move indoors or under cover, guests need a dry arrival, and outdoor games or decor need a wet-weather version.",
  },
  {
    id: "caterer",
    icon: "caterer",
    title: "The caterer cancels",
    scenario:
      "The booked caterer cancels 3 days before the event. A backup caterer or a simpler food plan must be arranged within the same food budget, and the checklist needs urgent tasks for it.",
  },
  {
    id: "guests",
    icon: "guests",
    title: "50 extra guests",
    scenario: "50 more guests have confirmed at the last minute, with no extra money. Food, seating, entry and timings must stretch to cover them.",
    apply: (input) => ({ guests: input.guests + 50 }),
  },
  {
    id: "power",
    icon: "power",
    title: "Power cut",
    scenario:
      "A 2-hour power cut hits in the middle of the event. Sound, lights, fans and food warming need a backup (generator or UPS), and the schedule needs a plan for the outage.",
  },
  {
    id: "sponsor",
    icon: "scissors",
    title: "Sponsor pulls out",
    scenario: "A sponsor pulls out and 20% of the budget disappears. Cut costs without dropping anything essential.",
    apply: (input) => ({ budget: Math.round((input.budget * 0.8) / 100) * 100 }),
  },
  {
    id: "late",
    icon: "clock",
    title: "Chief guest is late",
    scenario:
      "The chief guest or main act will arrive 1 hour late. The schedule must absorb a 60-minute delay of their slot without running past the end time, keeping guests engaged meanwhile.",
  },
];
