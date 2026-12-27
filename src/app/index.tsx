import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import {
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import EditModal from "../components/EditModal";
import StatsModal from "../components/StatsModal";
import TaskInput from "../components/TaskInput";
import TaskList from "../components/TaskList";
import { useListenLink } from "../hooks/useListenLink";
import { useOverlay } from "../hooks/useOverlay";
import { useReminders } from "../hooks/useReminders";
import { useTasks } from "../hooks/useTasks";
import { useVoiceCommands } from "../hooks/useVoiceCommands";
import { COLORS } from "../theme";
import type { AppTask } from "../utils/dateTime";
import { compute } from "../utils/stats";
import { parseVoiceCommand } from "../utils/voice";

export default function HomeScreen() {
  const {
    tasks,
    log,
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
  } = useTasks();
  const [notice, setNotice] = useState<string | null>(null);
  const [editing, setEditing] = useState<AppTask | null>(null);
  const [showStats, setShowStats] = useState(false);

  const week = compute(tasks, log, "week");
  const month = compute(tasks, log, "month");

  const handleVoice = (spoken: string) => {
    console.log("Heard:", spoken);
    const cmd = parseVoiceCommand(spoken);
    if (cmd?.type === "remove") {
      removeByWords(cmd.words);
      return;
    }
    setNotice(addTask(cmd?.type === "add" ? cmd.text : spoken));
  };

  const {
    listening,
    starting,
    voiceAvailable,
    voiceMessage,
    toggleListening,
    startListening,
  } = useVoiceCommands(handleVoice, false);
  useListenLink(startListening);

  useOverlay(todays, completeTask, addTask, loaded);
  useReminders(sorted, loaded);

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
      <View style={styles.container}>
        <StatusBar style="light" />
        <View pointerEvents="none" style={styles.blobPurple} />
        <View pointerEvents="none" style={styles.blobAmber} />

        <View style={styles.headRow}>
          <Text style={styles.heading}>Smaran</Text>
          <Pressable style={styles.statsBtn} onPress={() => setShowStats(true)}>
            <Text style={styles.statsText}>Progress</Text>
          </Pressable>
        </View>
        <Text style={styles.summary}>
          This week {week.pct}%  ·  This month {month.pct}%
        </Text>

        <ScrollView
          style={styles.form}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <TaskInput
            onAdd={addTask}
            onSpeak={toggleListening}
            listening={listening}
            starting={starting}
            voiceAvailable={voiceAvailable}
            voiceMessage={voiceMessage}
          />
        </ScrollView>
        {notice && <Text style={styles.notice}>{notice}</Text>}
        <TaskList tasks={sorted} onComplete={completeTask} onEdit={setEditing} />

        {undo && (
          <View style={styles.undoBar}>
            <Text style={styles.undoText}>{undo.msg}</Text>
            <Pressable onPress={undoLast} hitSlop={10}>
              <Text style={styles.undoBtn}>Undo</Text>
            </Pressable>
          </View>
        )}
      </View>

      <EditModal
        task={editing}
        onClose={() => setEditing(null)}
        onSave={editTask}
        onDelete={deleteTask}
      />
      <StatsModal
        visible={showStats}
        tasks={tasks}
        log={log}
        onClose={() => setShowStats(false)}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  form: { flexGrow: 0, maxHeight: "60%" },
  container: {
    flex: 1,
    padding: 20,
    paddingTop: 60,
    backgroundColor: COLORS.bg,
    overflow: "hidden",
  },
  headRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  heading: { fontSize: 30, fontWeight: "bold", color: COLORS.text },
  statsBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.card,
  },
  statsText: { color: COLORS.text, fontSize: 13, fontWeight: "600" },
  summary: { color: COLORS.muted, fontSize: 12, marginBottom: 12 },
  notice: { color: "#E5484D", fontSize: 12, fontWeight: "600", marginBottom: 8 },
  undoBar: {
    position: "absolute",
    left: 20,
    right: 20,
    bottom: 24,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  undoText: { color: COLORS.text, fontSize: 14, flex: 1, marginRight: 12 },
  undoBtn: { color: COLORS.button, fontSize: 14, fontWeight: "700" },
  blobPurple: {
    position: "absolute",
    top: -140,
    left: -140,
    width: 420,
    height: 420,
    borderRadius: 210,
    backgroundColor: "#5B35D5",
    opacity: 0.28,
  },
  blobAmber: {
    position: "absolute",
    bottom: -170,
    right: -150,
    width: 400,
    height: 400,
    borderRadius: 200,
    backgroundColor: "#F5B301",
    opacity: 0.14,
  },
});
