import { dateKey, type AppTask, type Category } from "./dateTime";

export type DoneEntry = { k: string; id: string; day: string; cat?: Category; at: number };
export const CATEGORIES: Category[] = ["Study", "Work", "Health", "Personal"];

// week = Monday se Sunday, month = 1 tareekh se aakhri tareekh
export function rangeFor(kind: "week" | "month", now = new Date()): [string, string] {
  if (kind === "month") {
    const a = new Date(now.getFullYear(), now.getMonth(), 1);
    const b = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    return [dateKey(a), dateKey(b)];
  }
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const back = (d.getDay() + 6) % 7;
  const a = new Date(d);
  a.setDate(d.getDate() - back);
  const b = new Date(a);
  b.setDate(a.getDate() + 6);
  return [dateKey(a), dateKey(b)];
}

export function taskDay(t: AppTask, today: string) {
  return t.date ?? t.created ?? today;
}

export type Stat = { done: number; total: number; pct: number };

export function compute(
  tasks: AppTask[],
  log: DoneEntry[],
  kind: "week" | "month",
  cat?: Category,
): Stat {
  const today = dateKey(new Date());
  const [a, b] = rangeFor(kind);
  const inRange = (d: string) => d >= a && d <= b;
  const catOk = (c?: Category) => !cat || c === cat;
  const done = log.filter((e) => inRange(e.day) && catOk(e.cat)).length;
  const open = tasks.filter((t) => inRange(taskDay(t, today)) && catOk(t.cat)).length;
  const total = done + open;
  return { done, total, pct: total === 0 ? 0 : Math.round((done / total) * 100) };
}
