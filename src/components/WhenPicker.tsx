import { useEffect, useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { COLORS } from "../theme";
import {
  dateKey,
  dayLabel,
  formatTime,
  minToTime,
  pad,
  timeToMin,
  toDate,
  type Category,
  type Repeat,
} from "../utils/dateTime";
import { CATEGORIES } from "../utils/stats";
import CalendarPicker from "./CalendarPicker";

export type When = { date?: string; time?: string; repeat?: Repeat; cat?: Category };

type Props = { value: When; onChange: (v: When) => void };

function nextQuarter() {
  const n = new Date();
  const m = n.getHours() * 60 + n.getMinutes();
  return minToTime(Math.ceil((m + 1) / 15) * 15);
}

export function Pill({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={[styles.pill, active && styles.pillActive]}>
      <Text
        numberOfLines={1}
        ellipsizeMode="clip"
        allowFontScaling={false}
        style={[styles.pillText, active && styles.pillTextActive]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function Step({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable style={styles.stepBtn} onPress={onPress}>
      <Text style={styles.stepText}>{label}</Text>
    </Pressable>
  );
}

function TimePicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (t: string) => void;
}) {
  const total = timeToMin(value);
  const h24 = Math.floor(total / 60);
  const mm = total % 60;
  const pm = h24 >= 12;
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  const set = (h: number, m: number) => onChange(`${pad(h)}:${pad(m)}`);

  const bumpHour = (d: number) => {
    const n = ((h12 - 1 + d + 12) % 12) + 1;
    set((n % 12) + (pm ? 12 : 0), mm);
  };
  const bumpMin = (d: number) => set(h24, (mm + d + 60) % 60);
  const setPm = (wantPm: boolean) => {
    if (wantPm !== pm) set((h24 + 12) % 24, mm);
  };

  return (
    <View style={styles.timeBox}>
      <Text style={styles.timeBig}>{formatTime(value)}</Text>
      <View style={styles.tRow}>
        <Text style={styles.tLabel}>Hour</Text>
        <Step label="-1" onPress={() => bumpHour(-1)} />
        <Step label="+1" onPress={() => bumpHour(1)} />
      </View>
      <View style={styles.tRow}>
        <Text style={styles.tLabel}>Minute</Text>
        <Step label="-5" onPress={() => bumpMin(-5)} />
        <Step label="-1" onPress={() => bumpMin(-1)} />
        <Step label="+1" onPress={() => bumpMin(1)} />
        <Step label="+5" onPress={() => bumpMin(5)} />
      </View>
      <View style={styles.tRow}>
        <Text style={styles.tLabel}>AM / PM</Text>
        <Pill label="AM" active={!pm} onPress={() => setPm(false)} />
        <Pill label="PM" active={pm} onPress={() => setPm(true)} />
      </View>
    </View>
  );
}

const REPEATS: { label: string; value: Repeat }[] = [
  { label: "Daily", value: "daily" },
  { label: "Weekdays", value: "weekdays" },
  { label: "Weekly", value: "weekly" },
];

export default function WhenPicker({ value, onChange }: Props) {
  const { date, time, repeat, cat } = value;
  const [showCal, setShowCal] = useState(false);
  const [showTime, setShowTime] = useState(false);

  // Keep the current time in state instead of calling Date.now() during render.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(t);
  }, []);

  const todayKey = dateKey(new Date(now));
  const effDate = date ?? todayKey;
  const timePast =
    !!time && effDate === todayKey && toDate(effDate, time).getTime() <= now;

  const toggleTime = () => {
    if (!showTime && !time) {
      onChange({ ...value, time: effDate === todayKey ? nextQuarter() : "09:00" });
    }
    setShowTime((v) => !v);
    setShowCal(false);
  };

  return (
    <View>
      <View style={styles.pickRow}>
        <Pill
          label={date ? dayLabel(date) : "Date"}
          active={!!date || showCal}
          onPress={() => {
            setShowCal((v) => !v);
            setShowTime(false);
          }}
        />
        <Pill
          label={time ? formatTime(time) : "Time"}
          active={!!time || showTime}
          onPress={toggleTime}
        />
        {(date || time || repeat || cat) && (
          <Pressable
            onPress={() => {
              onChange({});
              setShowCal(false);
              setShowTime(false);
            }}
            style={styles.clear}
          >
            <Text style={styles.clearText}>Clear</Text>
          </Pressable>
        )}
      </View>

      {showCal && (
        <CalendarPicker
          value={date}
          onPick={(d) => {
            onChange({ ...value, date: d });
            setShowCal(false);
          }}
        />
      )}

      {showTime && time && (
        <>
          <TimePicker value={time} onChange={(t) => onChange({ ...value, time: t })} />
          {timePast && (
            <Text style={styles.error}>This time has passed. Choose a future time.</Text>
          )}
        </>
      )}

      <Text style={styles.label}>Category</Text>
      <View style={styles.repeatRow}>
        {CATEGORIES.map((c) => (
          <Pill
            key={c}
            label={c}
            active={cat === c}
            onPress={() => onChange({ ...value, cat: cat === c ? undefined : c })}
          />
        ))}
      </View>

      <Text style={styles.label}>Repeat</Text>
      <View style={styles.repeatRow}>
        {REPEATS.map((r) => (
          <Pill
            key={r.label}
            label={r.label}
            active={repeat === r.value}
            onPress={() =>
              onChange({ ...value, repeat: repeat === r.value ? undefined : r.value })
            }
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  pickRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 10 },
  repeatRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 10 },
  label: { color: COLORS.muted, fontSize: 12, marginBottom: 6 },
  error: { color: "#E5484D", fontSize: 12, fontWeight: "600", marginBottom: 8 },
  pill: {
    flexShrink: 0,
    minWidth: 56,
    alignItems: "center",
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.card,
  },
  pillActive: { backgroundColor: COLORS.button, borderColor: COLORS.button },
  pillText: {
    color: COLORS.text,
    fontSize: 14,
    paddingHorizontal: 8,
    fontFamily: Platform.select({ android: "sans-serif", default: undefined }),
  },
  pillTextActive: { color: COLORS.onButton, fontWeight: "600" },
  clear: { paddingHorizontal: 8, paddingVertical: 8 },
  clearText: { color: COLORS.muted, fontSize: 13, textDecorationLine: "underline" },
  timeBox: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 12,
    marginBottom: 10,
  },
  timeBig: { fontSize: 26, fontWeight: "700", color: COLORS.text, marginBottom: 8 },
  tRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 },
  tLabel: { width: 64, color: COLORS.muted, fontSize: 12 },
  stepBtn: {
    minWidth: 42,
    height: 36,
    paddingHorizontal: 8,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  stepText: { fontSize: 14, color: COLORS.text, fontWeight: "600" },
});
