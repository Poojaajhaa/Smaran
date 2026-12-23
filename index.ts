import { Platform } from "react-native";
import "expo-router/entry";
import { registerWidgetTaskHandler } from "react-native-android-widget";
import { widgetTaskHandler } from "./src/widget/widget-task-handler";

if (Platform.OS === "android") {
  registerWidgetTaskHandler(widgetTaskHandler);
}
