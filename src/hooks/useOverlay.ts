import { requireNativeModule } from "expo";
import { useEffect, useRef } from "react";
import { AppState } from "react-native";
import { formatTime, type AppTask } from "../utils/dateTime";

let Native: any = null;
try {
  Native = requireNativeModule("MyModule");
} catch {
  console.log("MyModule not in this build");
}

type AddFn = (raw: string, opts?: { id?: string }) => string | null;

export function useOverlay(
  todays: AppTask[],
  completeTask: (id: string) => void,
  addTask: AddFn,
  loaded: boolean,
) {
  const available = !!Native?.startOverlay;
  const completeRef = useRef(completeTask);
  const addRef = useRef(addTask);

  useEffect(() => {
    completeRef.current = completeTask;
    addRef.current = addTask;
  });

  // Request permissions and start the card.
  useEffect(() => {
    if (!available) return;
    try {
      if (!Native.hasOverlayPermission()) Native.requestOverlayPermission();
      else if (Native.hasUsageAccess && !Native.hasUsageAccess()) Native.requestUsageAccess();
    } catch (e) {
      console.log("permission error:", e);
    }
    const start = () => {
      try {
        if (Native.hasOverlayPermission()) Native.startOverlay();
      } catch (e) {
        console.log("overlay start error:", e);
      }
    };
    start();
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") start();
    });
    return () => sub.remove();
  }, [available]);

  // Send tasks to the card after they have loaded.
  const payload = JSON.stringify(
    todays.map((t) => ({
      id: t.id,
      title: t.title,
      slot: t.time ? formatTime(t.time) : t.slot ?? "Anytime",
    })),
  );
  useEffect(() => {
    if (available && loaded) Native.setOverlayTasks(payload);
  }, [available, loaded, payload]);

  // Sync tasks added or completed from the card.
  useEffect(() => {
    if (!available || !loaded) return;
    const collect = () => {
      try {
        const raw = Native.takeNewTasks ? Native.takeNewTasks() : "[]";
        const added: { id: string; text: string }[] = JSON.parse(raw);
        added.forEach((a) => addRef.current(a.text, { id: a.id }));
      } catch (e) {
        console.log("collect add error:", e);
      }
      try {
        const ids: string[] = JSON.parse(Native.takeCompletedIds());
        ids.forEach((id) => completeRef.current(id));
      } catch (e) {
        console.log("collect done error:", e);
      }
    };
    collect();
    const timer = setInterval(collect, 1500);
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") collect();
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [available, loaded]);
}
