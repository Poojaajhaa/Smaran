import AsyncStorage from "@react-native-async-storage/async-storage";
import React from "react";
import type { WidgetTaskHandlerProps } from "react-native-android-widget";
import { todayKey } from "../utils/parseTask";
import { TaskWidget, type WidgetTask } from "./TaskWidget";

type Stored = WidgetTask & { date?: string };

// same rule as the wallpaper: today's, overdue and undated tasks
async function loadTodaysTasks(): Promise<WidgetTask[]> {
  try {
    const raw = await AsyncStorage.getItem("smaran-tasks");
    const all: Stored[] = raw ? JSON.parse(raw) : [];
    return all.filter((t) => !t.date || t.date <= todayKey());
  } catch (e) {
    console.log("Widget load error:", e);
    return [];
  }
}

export async function widgetTaskHandler(props: WidgetTaskHandlerProps) {
  switch (props.widgetAction) {
    case "WIDGET_ADDED":
    case "WIDGET_UPDATE":
    case "WIDGET_RESIZED": {
      const tasks = await loadTodaysTasks();
      props.renderWidget(<TaskWidget tasks={tasks} />);
      break;
    }
    default:
      break;
  }
}
