import type { Slot } from "../types";

// ---------- date helpers ----------
export const toKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;

const addDays = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d;
};

export const todayKey = () => toKey(new Date());

export const labelFor = (key?: string) => {
  if (!key) return "";
  if (key === todayKey()) return "Today";
  if (key === toKey(addDays(1))) return "Tomorrow";
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
};

const WEEKDAYS = [
  "sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday",
];

const clean = (s: string) => s.replace(/\s{2,}/g, " ").trim();

function extractDate(input: string): { date: string | null; rest: string } {
  let m = input.match(/\btomorrow\b/i);
  if (m) return { date: toKey(addDays(1)), rest: clean(input.replace(m[0], "")) };

  m = input.match(/\btoday\b/i);
  if (m) return { date: toKey(addDays(0)), rest: clean(input.replace(m[0], "")) };

  const wd = input.match(new RegExp(`\\b(?:on |next )?(${WEEKDAYS.join("|")})\\b`, "i"));
  if (wd) {
    const target = WEEKDAYS.indexOf(wd[1].toLowerCase());
    let diff = (target - new Date().getDay() + 7) % 7;
    if (diff === 0) diff = 7; // same weekday means next week
    return { date: toKey(addDays(diff)), rest: clean(input.replace(wd[0], "")) };
  }
  return { date: null, rest: input };
}

// ---------- time-of-day helpers ----------
const hourToSlot = (h: number): Slot =>
  h < 12 ? "Morning" : h < 17 ? "Afternoon" : "Evening";

const WORD_RULES: { slot: Slot; re: RegExp }[] = [
  { slot: "Morning", re: /\b(?:(?:in|this|at) (?:the )?)?morning\b/i },
  { slot: "Afternoon", re: /\b(?:(?:in|this|at) (?:the )?)?afternoon\b/i },
  { slot: "Evening", re: /\b(?:(?:in|this|at) (?:the )?)?(?:evening|tonight|night)\b/i },
];

export function parseTask(input: string): {
  title: string;
  slot: Slot | null;
  date: string | null;
} {
  const original = input.trim();
  const { date, rest } = extractDate(original);
  let title = rest;
  let slot: Slot | null = null;

  for (const rule of WORD_RULES) {
    if (rule.re.test(title)) {
      slot = rule.slot;
      title = clean(title.replace(rule.re, ""));
      break;
    }
  }

  if (!slot) {
    const ampm = original.match(/\b(\d{1,2})(?::\d{2})?\s*(am|pm)\b/i);
    if (ampm) {
      let h = parseInt(ampm[1], 10) % 12;
      if (ampm[2].toLowerCase() === "pm") h += 12;
      slot = hourToSlot(h);
    } else {
      const h24 = original.match(/\b([01]?\d|2[0-3]):[0-5]\d\b/);
      if (h24) slot = hourToSlot(parseInt(h24[1], 10));
    }
  }

  if (!title) title = original;
  title = title.charAt(0).toUpperCase() + title.slice(1);
  return { title, slot, date };
}
