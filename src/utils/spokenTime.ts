import { dateKey, type Category } from "./dateTime";

const pad = (n: number) => String(n).padStart(2, "0");

export type Extracted = { text: string; time?: string; nextDay?: boolean };

const PM_HINT = /\b(afternoon|evening|night|tonight|shaam|raat|dopahar)\b/i;
const AM_HINT = /\b(morning|subah)\b/i;

type Kind = "mer" | "colon" | "baje" | "at";
const PATTERNS: { re: RegExp; kind: Kind }[] = [
  { re: /\b(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*([ap])\.?m\.?(?!\w)/i, kind: "mer" },
  { re: /\b(?:at\s+)?(\d{1,2}):(\d{2})\b/, kind: "colon" },
  { re: /\b(?:at\s+)?(\d{1,2})\s*(?:baje|o'?clock)\b/i, kind: "baje" },
  { re: /\bat\s+(\d{1,2})\b(?!\s*(?:st|nd|rd|th|%|:))/i, kind: "at" },
];

const clean = (s: string) => s.replace(/\s+/g, " ").trim();

// day-part words are dropped from the title once a time was found
const HINT_WORDS =
  /(?:\b(?:in|at|ko)\s+(?:the\s+)?)?\b(?:afternoon|evening|morning|tonight|night|shaam|raat|subah|dopahar)\b/gi;

// "call mom at 6 pm" -> { text: "call mom", time: "18:00" }
export function extractTime(raw: string, date?: string, now = new Date()): Extracted {
  const isToday = !date || date === dateKey(now);
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const pm = PM_HINT.test(raw);
  const am = AM_HINT.test(raw);

  const finish = (hour24: number, minute: number, re: RegExp, wasAmbiguousRoll = false): Extracted => {
    const mins = hour24 * 60 + minute;
    const nextDay = !date && (wasAmbiguousRoll || (isToday && mins <= nowMin));
    return {
      text: clean(raw.replace(re, " ").replace(HINT_WORDS, " ")),
      time: `${pad(hour24)}:${pad(minute)}`,
      nextDay,
    };
  };

  const NOON = /\b(?:at\s+)?(noon|midnight)\b/i;
  const nm = raw.match(NOON);
  if (nm) return finish(nm[1].toLowerCase() === "noon" ? 12 : 0, 0, NOON);

  for (const { re, kind } of PATTERNS) {
    const m = raw.match(re);
    if (!m) continue;
    const h = Number(m[1]);
    let minute = 0;

    if (kind === "mer") {
      if (h < 1 || h > 12) continue;
      minute = m[2] ? Number(m[2]) : 0;
      if (minute > 59) continue;
      const isPm = m[3].toLowerCase() === "p";
      return finish((h % 12) + (isPm ? 12 : 0), minute, re);
    }

    if (kind === "colon") {
      minute = Number(m[2]);
      if (h > 23 || minute > 59) continue;
      if (h === 0 || h >= 13) return finish(h, minute, re);
    } else if (h < 1 || h > 12) {
      continue;
    }

    // no am/pm given: use words like evening/morning, or guess
    const base = h % 12;
    if (pm || am) return finish(base + (pm ? 12 : 0), minute, re);

    if (isToday) {
      for (const c of [base, base + 12]) {
        if (c * 60 + minute > nowMin) return finish(c, minute, re);
      }
      return finish(base, minute, re, true);
    }
    return finish(h === 12 ? 12 : h <= 6 ? h + 12 : h, minute, re);
  }
  return { text: raw };
}

const CAT_MAP: Record<string, Category> = {
  study: "Study",
  studies: "Study",
  padhai: "Study",
  work: "Work",
  health: "Health",
  personal: "Personal",
};
const CAT = "study|studies|padhai|work|health|personal";
const OWNER = "(?:my\\s+|the\\s+|mere\\s+|meri\\s+)?";
const FILLER =
  /\b(?:please|plz|add|kar\s?do|kr\s?do|karo|kardo|daal\s?do|dal\s?do|ye|yeh|chiz|cheez|mere|meri|my)\b/gi;

// "Add physics to study" / "physics in the study category" / "work category" -> category + cleaned text.
export function extractCategory(raw: string): { text: string; cat?: Category } {
  const tail = "(?:\\s+(?:category|list|section|mein))?";
  const patterns: { re: RegExp; guardTo: boolean }[] = [
    { re: new RegExp("\\b(?:in|under|into|mein)\\s+" + OWNER + "(" + CAT + ")" + tail + "\\b", "i"), guardTo: false },
    { re: new RegExp("\\b" + OWNER + "(" + CAT + ")\\s+(?:category|mein|list)\\b", "i"), guardTo: false },
    // "physics to study at 6 pm": "to" counts only when the category ends the phrase
    {
      re: new RegExp("\\bto\\s+" + OWNER + "(" + CAT + ")(?=\\s+(?:at|on|by|every|tomorrow|today)\\b|\\s+\\d|\\s*$)", "i"),
      guardTo: true,
    },
  ];
  for (const { re, guardTo } of patterns) {
    const m = re.exec(raw);
    if (!m) continue;
    // "remind me to study", "I need to study" are not category phrases
    if (guardTo && /\b(?:me|need|want|have|has|had|going|supposed|how)\s*$/i.test(raw.slice(0, m.index))) continue;
    const text = clean(raw.replace(re, " ").replace(FILLER, " "));
    if (!text) return { text: raw };
    return { text, cat: CAT_MAP[m[1].toLowerCase()] };
  }
  return { text: raw };
}
