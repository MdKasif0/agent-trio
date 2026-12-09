/**
 * Turns a spoken brief into form fields, in code (no AI call):
 * "Birthday for 30 kids in Pune, ₹20,000 next Saturday from 4 pm to 8 pm".
 * Only fields that were clearly said are returned; everything else keeps its current value.
 */
export interface SpokenEvent {
  eventType?: string;
  date?: string; // YYYY-MM-DD
  budget?: number;
  guests?: number;
  city?: string;
  startTime?: string; // HH:MM
  endTime?: string;
}

const CITIES = [
  "Mumbai", "Delhi", "New Delhi", "Bengaluru", "Bangalore", "Hyderabad", "Chennai", "Kolkata", "Pune", "Ahmedabad", "Jaipur",
  "Surat", "Lucknow", "Kanpur", "Nagpur", "Indore", "Bhopal", "Patna", "Vadodara", "Ludhiana", "Agra", "Nashik", "Goa",
  "Kochi", "Cochin", "Coimbatore", "Mysuru", "Mysore", "Chandigarh", "Gurugram", "Gurgaon", "Noida", "Thane", "Navi Mumbai",
  "Visakhapatnam", "Vizag", "Bhubaneswar", "Guwahati", "Dehradun", "Udaipur", "Varanasi", "Amritsar", "Madurai", "Trivandrum",
  "Thiruvananthapuram", "Mangaluru", "Mangalore", "Raipur", "Ranchi", "Jodhpur", "Rajkot", "Shimla", "Rishikesh",
];
const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const WORD_NUM: Record<string, number> = {
  a: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
  fifteen: 15, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90, hundred: 100,
};
const PEOPLE = "guests?|people|persons?|kids|children|attendees|students|participants|members|friends|employees|delegates|pax|heads";

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const num = (s: string) => (s in WORD_NUM ? WORD_NUM[s] : Number(s.replace(/,/g, "")));

function parseMoney(amount: string, unit = ""): number {
  const n = num(amount.toLowerCase());
  const u = unit.toLowerCase();
  if (/^(lakhs?|lacs?|l)$/.test(u)) return Math.round(n * 100_000);
  if (/^(crores?|cr)$/.test(u)) return Math.round(n * 10_000_000);
  if (/^(k|thousands?)$/.test(u)) return Math.round(n * 1000);
  return Math.round(n);
}

function toHHMM(h: number, m: number, mer?: string): string | undefined {
  let hour = h;
  const ap = mer?.toLowerCase().replace(/\./g, "");
  if (ap === "pm" && hour < 12) hour += 12;
  if (ap === "am" && hour === 12) hour = 0;
  if (hour > 23 || m > 59) return undefined;
  return `${String(hour).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function parseSpokenEvent(raw: string, today = new Date()): SpokenEvent {
  const out: SpokenEvent = {};
  const text = ` ${raw.replace(/\s+/g, " ").trim()} `;
  const lower = text.toLowerCase();

  // Budget: "₹20,000", "Rs 20000", "20,000 rupees", "20k", "2 lakh", "1.5 lakh rupees", "budget of 30 thousand"
  const money =
    lower.match(/(?:₹|rs\.?|inr|rupees)\s*(\d[\d,]*(?:\.\d+)?)\s*(lakhs?|lacs?|crores?|cr|k|thousand)?\b/) ??
    lower.match(/\b(\d[\d,]*(?:\.\d+)?)\s*(lakhs?|lacs?|crores?|cr|k|thousand)?\s*(?:rupees|rs\b|inr\b|₹)/) ??
    lower.match(/budget (?:of |is |around |about )?(?:₹|rs\.? ?)?(\d[\d,]*(?:\.\d+)?)\s*(lakhs?|lacs?|crores?|cr|k|thousand)?\b/) ??
    lower.match(/\b([\d.]+)\s*(lakhs?|lacs?|crores?|k|thousand)\b/);
  if (money) {
    const v = parseMoney(money[1], money[2]);
    if (v > 0) out.budget = v;
  }

  // Guests: "30 kids", "for 120 people", "hundred guests"
  const guests =
    lower.match(new RegExp(`\\b(\\d[\\d,]*|${Object.keys(WORD_NUM).join("|")})\\s+(?:${PEOPLE})\\b`)) ??
    lower.match(/\bfor (\d[\d,]*)\b(?!\s*(?:k|lakh|thousand|rupees|am|pm|days?|weeks?|hours?|:))/);
  if (guests) {
    const g = num(guests[1]);
    if (g > 0 && g !== out.budget) out.guests = g;
  }

  // City: a known Indian city, else "in <Capitalised Words>"
  const known = CITIES.find((c) => new RegExp(`\\b${c.toLowerCase()}\\b`).test(lower));
  if (known) out.city = known === "Bangalore" ? "Bengaluru" : known;
  else {
    const m = text.match(/\b(?:in|at) ([A-Z][a-zA-Z]+(?: [A-Z][a-zA-Z]+)?)/);
    if (m && !WEEKDAYS.includes(m[1].toLowerCase()) && !MONTHS.some((mo) => m[1].toLowerCase().startsWith(mo))) out.city = m[1];
  }

  // Date
  if (/\bday after tomorrow\b/.test(lower)) out.date = iso(addDays(today, 2));
  else if (/\btomorrow\b/.test(lower)) out.date = iso(addDays(today, 1));
  else if (/\btoday\b|\btonight\b/.test(lower)) out.date = iso(today);
  else {
    const inN = lower.match(/\bin (\d+|a|one|two|three|four|five|six) (days?|weeks?|months?)\b/);
    const wd = lower.match(/\b(next|this|on|coming)?\s*(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/);
    const dm =
      lower.match(/\b(\d{1,2})(?:st|nd|rd|th)?(?: of)? (jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/) ??
      lower.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]* (\d{1,2})(?:st|nd|rd|th)?\b/);
    if (inN) {
      const n = num(inN[1]);
      const unit = inN[2];
      out.date = iso(unit.startsWith("week") ? addDays(today, n * 7) : unit.startsWith("month") ? new Date(today.getFullYear(), today.getMonth() + n, today.getDate()) : addDays(today, n));
    } else if (dm) {
      const day = Number(/^\d/.test(dm[1]) ? dm[1] : dm[2]);
      const month = MONTHS.indexOf((/^\d/.test(dm[1]) ? dm[2] : dm[1]).slice(0, 3));
      let d = new Date(today.getFullYear(), month, day);
      if (d < new Date(today.getFullYear(), today.getMonth(), today.getDate())) d = new Date(today.getFullYear() + 1, month, day);
      if (d.getDate() === day) out.date = iso(d);
    } else if (wd) {
      const target = WEEKDAYS.indexOf(wd[2]);
      let diff = (target - today.getDay() + 7) % 7;
      if (diff === 0) diff = 7;
      out.date = iso(addDays(today, diff));
    }
  }

  // Times: "from 4 pm to 8 pm", "4 to 8 pm", "10:30 am till 6", "at 7 pm"
  const range = lower.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)?\s*(?:to|till|until|-|–)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)\b/);
  if (range) {
    const endMer = range[6];
    const startMer = range[3] ?? (Number(range[1]) > Number(range[4]) && endMer.startsWith("p") ? "am" : endMer);
    out.startTime = toHHMM(Number(range[1]), Number(range[2] ?? 0), startMer);
    out.endTime = toHHMM(Number(range[4]), Number(range[5] ?? 0), endMer);
  } else {
    const at = lower.match(/\b(?:at|from|starting at|starts at)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)/);
    if (at) {
      out.startTime = toHHMM(Number(at[1]), Number(at[2] ?? 0), at[3]);
      if (out.startTime) {
        const [h, m] = out.startTime.split(":").map(Number);
        out.endTime = toHHMM(Math.min(h + 4, 23), m);
      }
    }
  }

  // Event type: the words before "for / in / on / with / budget / ₹ / ,"
  const head = raw
    .replace(/^\s*(?:please\s+)?(?:plan|organi[sz]e|arrange|host|create|make|set up)?\s*(?:me\s+)?(?:an?|the|my|our)?\s*/i, "")
    .split(/\s(?:for|in|at|on|with|under|within|budget|from|next|this|tomorrow|today)\b|[,.₹]|\brs\b|\d/i)[0]
    .trim();
  if (head && head.length >= 3 && head.length <= 60) out.eventType = head.charAt(0).toUpperCase() + head.slice(1);

  return out;
}
