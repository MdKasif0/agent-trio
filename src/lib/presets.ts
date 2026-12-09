// One-click sample events with realistic Indian ₹ budgets.
import type { EventInput } from "./types";

export interface Preset {
  label: string;
  daysAhead: number; // event date = today + daysAhead
  input: Omit<EventInput, "date">;
}

export const PRESETS: Preset[] = [
  {
    label: "College fest",
    daysAhead: 30,
    input: {
      eventType: "College tech fest",
      budget: 150000,
      guests: 400,
      currency: "INR",
      city: "Pune",
      startTime: "09:00",
      endTime: "20:00",
      notes: "2 tracks: hackathon + cultural night, need sound system and college permissions",
    },
  },
  {
    label: "Workshop",
    daysAhead: 14,
    input: {
      eventType: "AI workshop",
      budget: 25000,
      guests: 60,
      currency: "INR",
      city: "Bengaluru",
      startTime: "10:00",
      endTime: "17:00",
      notes: "hands-on, needs Wi-Fi and laptop charging points",
    },
  },
  {
    label: "Birthday party",
    daysAhead: 10,
    input: {
      eventType: "10th birthday party",
      budget: 15000,
      guests: 30,
      currency: "INR",
      city: "Mumbai",
      startTime: "16:00",
      endTime: "20:00",
      notes: "kids + parents, eggless cake, games",
    },
  },
  {
    label: "Wedding reception",
    daysAhead: 45,
    input: {
      eventType: "Wedding reception",
      budget: 800000,
      guests: 250,
      currency: "INR",
      city: "Hyderabad",
      startTime: "18:00",
      endTime: "23:30",
      notes: "veg + non-veg buffet, live music, stage for couple, valet parking",
    },
  },
];
