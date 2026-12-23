import AsyncStorage from "@react-native-async-storage/async-storage";
import { requireNativeModule } from "expo";
import { useEffect } from "react";
import { Alert, PermissionsAndroid, Platform } from "react-native";
import { toDate, type AppTask } from "../utils/dateTime";

let Native: any = null;
try {
  Native = requireNativeModule("MyModule");
} catch {
  console.log("MyModule not in this build");
}

const ASKED_KEY = "smaran-exact-asked";

// Sends tasks with a date and time to native alarms and notifications.
export function useReminders(tasks: AppTask[], loaded: boolean) {
  const available = !!Native?.setReminders;

  const payload = JSON.stringify(
    tasks
      .filter((t) => t.date && t.time)
      .map((t) => ({
        id: t.id,
        title: t.title,
        at: toDate(t.date as string, t.time as string).getTime(),
      })),
  );

  useEffect(() => {
    if (!available || !loaded) return;
    try {
      Native.setReminders(payload);
    } catch (e) {
      console.log("setReminders error:", e);
    }
    if (payload === "[]") return;

    (async () => {
      try {
        // Request notification permission on the first timed task (Android 13+).
        if (Platform.OS === "android" && Number(Platform.Version) >= 33) {
          const perm = PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS;
          const ok = await PermissionsAndroid.check(perm);
          if (!ok) await PermissionsAndroid.request(perm);
        }
        // Ask once for "Alarms & reminders" permission to deliver reminders on time.
        const asked = await AsyncStorage.getItem(ASKED_KEY);
        if (!asked && Native.canExactAlarms && !Native.canExactAlarms()) {
          await AsyncStorage.setItem(ASKED_KEY, "1");
          Alert.alert(
            "Exact reminders",
            "Turn on 'Alarms & reminders' permission for accurate reminders.",
            [
              { text: "Later", style: "cancel" },
              { text: "Open settings", onPress: () => Native.requestExactAlarm() },
            ],
          );
        }
      } catch (e) {
        console.log("reminder permission error:", e);
      }
    })();
  }, [available, loaded, payload]);
}
