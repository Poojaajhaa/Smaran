import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useRef, useState } from "react";
import { parseTask } from "../utils/parseTask";
import {
  checkWhen,
  dateKey,
  dayLabel,
  nextOccurrence,
  timeToMin,
  type AppTask,
  type Repeat,
} from "../utils/dateTime";
import { refreshWidget } from "../widget/updateWidget";

const KEY = "smaran-tasks";

type AddOpts = { date?: string; time?: string; repeat?: Repeat; id?: string };
type Patch = { title: string; date?: string; time?: string; repeat?: Repeat };
export type UndoInfo = { task: AppTask; msg: string };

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
  const [loaded, setLoaded] = useState(false);
  const [undo, setUndo] = useState<UndoInfo | null>(null);
  const undoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(KEY).then((saved) => {
      if (saved) setTasks(JSON.parse(saved));
      setLoaded(true);
    });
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

  const showUndo = (task: AppTask, msg: string) => {
    if (undoTimer.current) clearTimeout(undoTimer.current);
    setUndo({ task, msg });
    undoTimer.current = setTimeout(() => setUndo(null), 6000);
  };

  // Returns null when saved, otherwise returns an error message.
  const addTask = (raw: string, opts: AddOpts = {}): string | null => {
    const clean = raw.trim();
    if (!clean) return "Pehle task likho.";
    const parsed = parseTask(clean);
    const today = dateKey(new Date());
    const repeat = opts.repeat;
    let date = opts.date ?? parsed.date ?? undefined;
    const time = opts.time;
    if (repeat && !date) date = today;

    const err = checkWhen(date, time, tasks);
    if (err) return err;

    const day = date ?? (time ? today : undefined);
    const id = opts.id ?? `${Date.now()}-${tasks.length}`;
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
            },
          ],
    );
    return null;
  };

  // Repeating tasks move to the next date instead of being removed.
  const completeTask = (id: string) => {
    const t = tasks.find((x) => x.id === id);
    if (!t) return;
    if (t.repeat) {
      const nd = nextOccurrence(t.date ?? dateKey(new Date()), t.repeat);
      showUndo(t, `Done. Next: ${dayLabel(nd)}`);
      setTasks((prev) => prev.map((x) => (x.id === id ? { ...x, date: nd } : x)));
    } else {
      showUndo(t, "Task completed");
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
    setTasks((prev) =>
      prev.some((x) => x.id === u.id)
        ? prev.map((x) => (x.id === u.id ? u : x))
        : [...prev, u],
    );
    if (undoTimer.current) clearTimeout(undoTimer.current);
    setUndo(null);
  };

  // Returns null when saved, otherwise returns an error message.
  const editTask = (id: string, patch: Patch): string | null => {
    const orig = tasks.find((x) => x.id === id);
    if (!orig) return "Task nahi mila.";
    const title = patch.title.trim();
    if (!title) return "Title khali nahi ho sakta.";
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
        x.id === id ? { ...x, title, date: day, time, repeat: patch.repeat } : x,
      ),
    );
    return null;
  };

  // Voice command example: "done gym".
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
  const today = dateKey(new Date());
  const todays = sorted.filter((t) => !t.date || t.date <= today);

  return {
    tasks,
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
