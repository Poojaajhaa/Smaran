import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { COLORS } from "../theme";
import { dateKey, pad } from "../utils/dateTime";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const DOW = ["S", "M", "T", "W", "T", "F", "S"];

type Props = { value?: string; onPick: (d: string) => void };

export default function CalendarPicker({ value, onPick }: Props) {
  const now = new Date();
  const today = dateKey(now);
  const start = value
    ? new Date(Number(value.slice(0, 4)), Number(value.slice(5, 7)) - 1, 1)
    : new Date(now.getFullYear(), now.getMonth(), 1);
  const [view, setView] = useState(start);
  const y = view.getFullYear();
  const m = view.getMonth();
  const canPrev = y * 12 + m > now.getFullYear() * 12 + now.getMonth();

  const blanks = new Date(y, m, 1).getDay();
  const count = new Date(y, m + 1, 0).getDate();
  const cells: (number | null)[] = [
    ...Array.from({ length: blanks }, () => null),
    ...Array.from({ length: count }, (_, i) => i + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: (number | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));

  return (
    <View style={styles.box}>
      <View style={styles.head}>
        <Pressable
          disabled={!canPrev}
          onPress={() => setView(new Date(y, m - 1, 1))}
          style={styles.nav}
        >
          <Text style={[styles.navText, !canPrev && styles.off]}>{"<"}</Text>
        </Pressable>
        <Text style={styles.month}>
          {MONTHS[m]} {y}
        </Text>
        <Pressable onPress={() => setView(new Date(y, m + 1, 1))} style={styles.nav}>
          <Text style={styles.navText}>{">"}</Text>
        </Pressable>
      </View>

      <View style={styles.week}>
        {DOW.map((d, i) => (
          <Text key={i} style={styles.dow}>
            {d}
          </Text>
        ))}
      </View>

      {weeks.map((w, wi) => (
        <View key={wi} style={styles.week}>
          {w.map((d, di) => {
            if (!d) return <View key={di} style={styles.cell} />;
            const key = `${y}-${pad(m + 1)}-${pad(d)}`;
            const past = key < today;
            const sel = key === value;
            return (
              <Pressable
                key={di}
                disabled={past}
                onPress={() => onPick(key)}
                style={[styles.cell, sel && styles.sel]}
              >
                <Text
                  style={[
                    styles.day,
                    past && styles.off,
                    key === today && !sel && styles.todayText,
                    sel && styles.selText,
                  ]}
                >
                  {d}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 8,
    marginBottom: 10,
  },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 6 },
  nav: { width: 36, height: 32, alignItems: "center", justifyContent: "center" },
  navText: { fontSize: 18, color: COLORS.text, fontWeight: "700" },
  month: { fontSize: 15, fontWeight: "600", color: COLORS.text },
  week: { flexDirection: "row" },
  dow: { flex: 1, textAlign: "center", fontSize: 11, color: COLORS.muted, paddingBottom: 4 },
  cell: { flex: 1, height: 34, alignItems: "center", justifyContent: "center", borderRadius: 17 },
  sel: { backgroundColor: COLORS.button },
  day: { fontSize: 14, color: COLORS.text },
  off: { opacity: 0.3 },
  todayText: { color: COLORS.button, fontWeight: "700" },
  selText: { color: COLORS.onButton, fontWeight: "700" },
});
