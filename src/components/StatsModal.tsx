import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { COLORS } from "../theme";
import type { AppTask, Category } from "../utils/dateTime";
import { CATEGORIES, compute, type DoneEntry, type Stat } from "../utils/stats";

type Props = {
  visible: boolean;
  tasks: AppTask[];
  log: DoneEntry[];
  onClose: () => void;
};

function Bar({ label, s }: { label: string; s: Stat }) {
  return (
    <View style={styles.barBox}>
      <View style={styles.barHead}>
        <Text style={styles.barLabel}>{label}</Text>
        <Text style={styles.barVal}>
          {s.done}/{s.total}  ·  {s.pct}%
        </Text>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${s.pct}%` as `${number}%` }]} />
      </View>
    </View>
  );
}

export default function StatsModal({ visible, tasks, log, onClose }: Props) {
  if (!visible) return null;

  const scopes: { name: string; cat?: Category }[] = [
    { name: "All tasks" },
    ...CATEGORIES.map((c) => ({ name: c, cat: c })),
  ];
  const rows = scopes
    .map((r) => ({
      ...r,
      week: compute(tasks, log, "week", r.cat),
      month: compute(tasks, log, "month", r.cat),
    }))
    .filter((r) => !r.cat || r.week.total > 0 || r.month.total > 0);

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.wrap}>
        <Pressable style={styles.backdrop} onPress={onClose} />
        <View style={styles.sheet}>
          <Text style={styles.heading}>Progress</Text>
          <ScrollView showsVerticalScrollIndicator={false}>
            {rows.map((r) => (
              <View key={r.name} style={styles.card}>
                <Text style={styles.cardTitle}>{r.name}</Text>
                <Bar label="This week" s={r.week} />
                <Bar label="This month" s={r.month} />
              </View>
            ))}
            <Text style={styles.note}>
              Percent = completed / (completed + still open) for tasks due in that
              week or month. Week runs Monday to Sunday.
            </Text>
          </ScrollView>
          <Pressable style={styles.close} onPress={onClose}>
            <Text style={styles.closeText}>Close</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, justifyContent: "flex-end" },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: "rgba(0,0,0,0.55)" },
  sheet: {
    maxHeight: "85%",
    backgroundColor: COLORS.bg,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 18,
    paddingBottom: 24,
  },
  heading: { fontSize: 20, fontWeight: "700", color: COLORS.text, marginBottom: 12 },
  card: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 12,
    marginBottom: 10,
  },
  cardTitle: { fontSize: 15, fontWeight: "700", color: COLORS.text, marginBottom: 8 },
  barBox: { marginBottom: 8 },
  barHead: { flexDirection: "row", justifyContent: "space-between", marginBottom: 4 },
  barLabel: { color: COLORS.muted, fontSize: 12 },
  barVal: { color: COLORS.text, fontSize: 12, fontWeight: "600" },
  track: {
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.border,
    overflow: "hidden",
  },
  fill: { height: 8, borderRadius: 4, backgroundColor: COLORS.button },
  note: { color: COLORS.muted, fontSize: 11, marginTop: 4, marginBottom: 8 },
  close: {
    marginTop: 6,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
    backgroundColor: COLORS.button,
  },
  closeText: { color: COLORS.onButton, fontWeight: "700" },
});
