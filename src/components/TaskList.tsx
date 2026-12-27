import { FlatList, Pressable, StyleSheet, Text } from "react-native";
import { COLORS } from "../theme";
import {
  dateKey,
  dayLabel,
  formatTime,
  repeatLabel,
  type AppTask,
} from "../utils/dateTime";

type Props = {
  tasks: AppTask[];
  onComplete: (id: string) => void;
  onEdit: (task: AppTask) => void;
};

function meta(t: AppTask) {
  const parts: string[] = [];
  if (t.date) parts.push(dayLabel(t.date));
  if (t.time) parts.push(formatTime(t.time));
  else if (t.slot && t.slot !== "Anytime") parts.push(t.slot);
  if (t.repeat) parts.push(repeatLabel(t.repeat));
  if (t.cat) parts.push(t.cat);
  return parts.length ? parts.join("  ·  ") : "Anytime";
}

export default function TaskList({ tasks, onComplete, onEdit }: Props) {
  const today = dateKey(new Date());
  return (
    <FlatList
      style={{ flex: 1 }}
      data={tasks}
      keyExtractor={(t) => t.id}
      renderItem={({ item }) => {
        const overdue = !!item.date && item.date < today;
        return (
          <Pressable
            style={styles.task}
            onPress={() => onComplete(item.id)}
            onLongPress={() => onEdit(item)}
            delayLongPress={350}
          >
            <Text style={styles.title}>○ {item.title}</Text>
            <Text style={[styles.meta, overdue && styles.overdue]}>
              {overdue ? "Overdue  ·  " : ""}
              {meta(item)}
            </Text>
          </Pressable>
        );
      }}
      ListEmptyComponent={
        <Text style={styles.empty}>No tasks yet. Tap = done, long press = edit.</Text>
      }
    />
  );
}

const styles = StyleSheet.create({
  task: {
    padding: 14,
    backgroundColor: COLORS.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 8,
  },
  title: { fontSize: 18, color: COLORS.text },
  meta: { fontSize: 12, color: COLORS.muted, marginTop: 4 },
  overdue: { color: "#E5484D", fontWeight: "600" },
  empty: { color: COLORS.muted, marginTop: 8 },
});
