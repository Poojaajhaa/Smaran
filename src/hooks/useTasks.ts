import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useRef, useState } from "react";
import { parseTask } from "../utils/parseTask";
import { extractCategory, extractTime } from "../utils/spokenTime";
import {
  addDays,
  checkWhen,
  dateKey,
  dayLabel,
  nextOccurrence,
  timeToMin,
  type AppTask,
  type Category,
  type Repeat,
} from "../utils/dateTime";
import { taskDay, type DoneEntry } from "../utils/stats";
import { refreshWidget } from "../widget/updateWidget";

const KEY = "smaran-tasks";
const LOG_KEY = "smaran-log";
const MAX_LOG = 5000;

type AddOpts = {
  date?: string;
  time?: string;
  repeat?: Repeat;
  cat?: Category;
  id?: string;
};
type Patch = {
  title: string;
  date?: string;
  time?: string;
  repeat?: Repeat;
  cat?: Category;
};
export type UndoInfo = { task: AppTask; msg: string; logKey?: string };

const STUDY = /\b(study|studying|revise|revision|exam|homework|assignment|padhai)\b/i;
const autoCat = (title: string): Category | undefined =>
  STUDY.test(title) ? "Study" : undefined;

const SLOT_MIN: Record<string, number> = {
  Morning: 540,
  Afternoon: 840,
  Evening: 1080,
  Anytime: 1439,
};
const minutesOf = (t: AppTask) =>
  t.time ? timeToMin(t.time) : (SLOT_MIN[t.slot ?? "Anytime"] ?? 1439);

export function useTasks() {
  const [tasks, setTasks] = useState<AppTask[]>([]);
  const [log, setLog] = useState<DoneEntry[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [undo, setUndo] = useState<UndoInfo | null>(null);
  const undoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    Promise.all([AsyncStorage.getItem(KEY), AsyncStorage.getItem(LOG_KEY)]).then(
      ([saved, savedLog]) => {
        if (saved) setTasks(JSON.parse(saved));
        if (savedLog) setLog(JSON.parse(savedLog));
        setLoaded(true);
      },
    );
    return () => {
      if (undoTimer.current) clearTimeout(undoTimer.current);
    };
  }, []);

  useEffect(() => {
    if (loaded) {
      AsyncStorage.setItem(KEY, JSON.stringify(tasks));
      try {
        Promise.resolve(refreshWidget(tasks)).catch((e) =>
          console.log("Widget error:", e),
        );
      } catch (e) {
        console.log("Widget error:", e);
      }
    }
  }, [tasks, loaded]);

  useEffect(() => {
    if (loaded) AsyncStorage.setItem(LOG_KEY, JSON.stringify(log));
  }, [log, loaded]);

  const showUndo = (task: AppTask, msg: string, logKey?: string) => {
    if (undoTimer.current) clearTimeout(undoTimer.current);
    setUndo({ task, msg, logKey });
    undoTimer.current = setTimeout(() => setUndo(null), 6000);
  };

  // Returns null when the task is added, or an error message otherwise.
  const addTask = (raw: string, opts: AddOpts = {}): string | null => {
    const clean = raw.trim();
    if (!clean) return "Please enter a task first.";
    const first = parseTask(clean);
    const today = dateKey(new Date());
    const repeat = opts.repeat;

    // Category from speech: "add physics to study" or "physics in the study category".
    let text = clean;
    let spokenCat: Category | undefined;
    const ec = extractCategory(text);
    if (ec.cat) {
      spokenCat = ec.cat;
      text = ec.text;
    }

    // If no time was selected, extract it from the text ("at 6 pm", "6 o'clock").
    let time = opts.time;
    let spoken = false;
    let nextDay = false;
    if (!time) {
      const ex = extractTime(text, opts.date ?? first.date ?? undefined);
      if (ex.time && ex.text.trim()) {
        time = ex.time;
        text = ex.text;
        nextDay = !!ex.nextDay;
        spoken = true;
      }
    }
    const parsed = text === clean ? first : parseTask(text);
    let date = opts.date ?? parsed.date ?? undefined;
    if (nextDay && !date) date = dateKey(addDays(1));
    if (repeat && !date) date = today;

    let err = checkWhen(date, time, tasks);
    if (err && spoken) {
      // time clashes or has already passed: drop the time but still create the task
      time = undefined;
      err = checkWhen(date, undefined, tasks);
    }
    if (err) return err;

    const day = date ?? (time ? today : undefined);
    const id = opts.id ?? `${Date.now()}-${tasks.length}`;
    const cat = opts.cat ?? spokenCat ?? autoCat(parsed.title);
    setTasks((prev) =>
      prev.some((t) => t.id === id)
        ? prev
        : [
            ...prev,
            {
              id,
              title: parsed.title,
              slot: parsed.slot ?? "Anytime",
              date: day,
              time,
              repeat,
              cat,
              created: today,
            },
          ],
    );
    return null;
  };

  // Completing a task adds a log entry and moves repeating tasks to their next date.
  const completeTask = (id: string) => {
    const t = tasks.find((x) => x.id === id);
    if (!t) return;
    const today = dateKey(new Date());
    const k = `${id}@${Date.now()}`;
    const entry: DoneEntry = {
      k,
      id,
      day: taskDay(t, today),
      cat: t.cat,
      at: Date.now(),
    };
    setLog((prev) => [...prev, entry].slice(-MAX_LOG));

    if (t.repeat) {
      const nd = nextOccurrence(t.date ?? today, t.repeat);
      showUndo(t, `Done. Next: ${dayLabel(nd)}`, k);
      setTasks((prev) => prev.map((x) => (x.id === id ? { ...x, date: nd } : x)));
    } else {
      showUndo(t, "Task completed", k);
      setTasks((prev) => prev.filter((x) => x.id !== id));
    }
  };

  const deleteTask = (id: string) => {
    const t = tasks.find((x) => x.id === id);
    if (!t) return;
    showUndo(t, "Task deleted");
    setTasks((prev) => prev.filter((x) => x.id !== id));
  };

  const undoLast = () => {
    if (!undo) return;
    const u = undo.task;
    const key = undo.logKey;
    setTasks((prev) =>
      prev.some((x) => x.id === u.id)
        ? prev.map((x) => (x.id === u.id ? u : x))
        : [...prev, u],
    );
    if (key) setLog((prev) => prev.filter((e) => e.k !== key));
    if (undoTimer.current) clearTimeout(undoTimer.current);
    setUndo(null);
  };

  // Returns null when the task is saved, or an error message otherwise.
  const editTask = (id: string, patch: Patch): string | null => {
    const orig = tasks.find((x) => x.id === id);
    if (!orig) return "Task not found.";
    const title = patch.title.trim();
    if (!title) return "Title cannot be empty.";
    const today = dateKey(new Date());
    let date = patch.date;
    const time = patch.time;
    if (patch.repeat && !date) date = today;

    if (date !== orig.date || time !== orig.time) {
      const err = checkWhen(
        date,
        time,
        tasks.filter((x) => x.id !== id),
      );
      if (err) return err;
    }
    const day = date ?? (time ? today : undefined);
    setTasks((prev) =>
      prev.map((x) =>
        x.id === id
          ? { ...x, title, date: day, time, repeat: patch.repeat, cat: patch.cat }
          : x,
      ),
    );
    return null;
  };

  // voice 'done gym'
  const removeByWords = (words: string[]) => {
    const t = tasks.find((x) =>
      words.every((w) => x.title.toLowerCase().includes(w)),
    );
    if (t) completeTask(t.id);
  };

  const sorted = [...tasks].sort(
    (a, b) =>
      (a.date ?? "").localeCompare(b.date ?? "") || minutesOf(a) - minutesOf(b),
  );
  const todayKey = dateKey(new Date());
  const todays = sorted.filter((t) => !t.date || t.date <= todayKey);

  return {
    tasks,
    log,
    sorted,
    todays,
    loaded,
    undo,
    addTask,
    completeTask,
    deleteTask,
    editTask,
    undoLast,
    removeByWords,
  };
}
