import { createElement } from "react";
import { requestWidgetUpdate } from "react-native-android-widget";
import { todayKey } from "../utils/parseTask";
import { TaskWidget, type WidgetTask } from "./TaskWidget";

type Stored = WidgetTask & { date?: string };

// Call this whenever tasks change so the home screen widget updates right away.
export async function refreshWidget(tasks: Stored[]) {
  try {
    const todays = tasks.filter((t) => !t.date || t.date <= todayKey());
    await requestWidgetUpdate({
      widgetName: "Tasks", // must match "name" in app.json
      renderWidget: () => createElement(TaskWidget, { tasks: todays }),
      widgetNotFound: () => {}, // widget isn't on the home screen, nothing to do
    });
  } catch (e) {
    console.log("Widget refresh error:", e);
  }
}
