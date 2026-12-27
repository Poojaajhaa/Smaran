import type { Task } from "../types";

export type Repeat = "daily" | "weekly" | "weekdays";
export type Category = "Study" | "Work" | "Health" | "Personal";
export type AppTask = Task & {
  time?: string;
  repeat?: Repeat;
  created?: string;
  cat?: Category;
};

export const pad = (n: number) => String(n).padStart(2, "0");

export function dateKey(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function addDays(n: number) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d;
}

export function dayLabel(key: string) {
  if (key === dateKey(new Date())) return "Today";
  if (key === dateKey(addDays(1))) return "Tomorrow";
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

export function timeToMin(t: string) {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

export function minToTime(m: number) {
  const x = ((m % 1440) + 1440) % 1440;
  return `${pad(Math.floor(x / 60))}:${pad(x % 60)}`;
}

export function formatTime(t: string) {
  const m = timeToMin(t);
  const h24 = Math.floor(m / 60);
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${pad(m % 60)} ${h24 >= 12 ? "PM" : "AM"}`;
}

export function toDate(date: string, time: string) {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  return new Date(y, m - 1, d, hh, mm, 0, 0);
}

// Returns null when valid, otherwise returns an error message.
export function checkWhen(
  date: string | undefined,
  time: string | undefined,
  tasks: AppTask[],
): string | null {
  const today = dateKey(new Date());
  if (date && date < today) return "Past dates are not allowed.";
  const day = date ?? (time ? today : undefined);
  if (day && time) {
    if (toDate(day, time).getTime() <= Date.now()) {
      return "That time has passed. Choose a later time.";
    }
    const clash = tasks.find(
      (t) => t.time === time && (t.date ?? today) === day,
    );
    if (clash) return `A task already exists at this time: "${clash.title}".`;
  }
  return null;
}


function parseKey(k: string) {
  const [y, m, d] = k.split("-").map(Number);
  return new Date(y, m - 1, d);
}

// next date after today, based on the repeat type
export function nextOccurrence(date: string, repeat: Repeat): string {
  const today = dateKey(new Date());
  const d = parseKey(date);
  let guard = 0;
  do {
    d.setDate(d.getDate() + (repeat === "weekly" ? 7 : 1));
    if (repeat === "weekdays") {
      while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1);
    }
    guard++;
  } while (dateKey(d) <= today && guard < 400);
  return dateKey(d);
}

export function repeatLabel(r?: Repeat) {
  if (r === "daily") return "Every day";
  if (r === "weekly") return "Every week";
  if (r === "weekdays") return "Weekdays";
  return "";
}
