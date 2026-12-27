import { useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { COLORS } from "../theme";
import type { AppTask } from "../utils/dateTime";
import WhenPicker, { type When } from "./WhenPicker";

type SheetProps = {
  task: AppTask;
  onClose: () => void;
  onSave: (id: string, patch: { title: string } & When) => string | null;
  onDelete: (id: string) => void;
};

type Props = Omit<SheetProps, "task"> & { task: AppTask | null };

// The task key resets the form whenever a different task is selected.
export default function EditModal({ task, onClose, onSave, onDelete }: Props) {
  if (!task) return null;
  return (
    <EditSheet
      key={task.id}
      task={task}
      onClose={onClose}
      onSave={onSave}
      onDelete={onDelete}
    />
  );
}

function EditSheet({ task, onClose, onSave, onDelete }: SheetProps) {
  const [title, setTitle] = useState(task.title);
  const [when, setWhen] = useState<When>({
    date: task.date,
    time: task.time,
    repeat: task.repeat,
    cat: task.cat,
  });
  const [error, setError] = useState<string | null>(null);

  const save = () => {
    const err = onSave(task.id, { title, ...when });
    if (err) setError(err);
    else onClose();
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.wrap} behavior="padding">
        <Pressable style={styles.backdrop} onPress={onClose} />
        <View style={styles.sheet}>
          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <Text style={styles.heading}>Edit task</Text>
            <TextInput
              style={styles.input}
              value={title}
              onChangeText={(t) => {
                setTitle(t);
                setError(null);
              }}
              placeholder="Task title"
              placeholderTextColor={COLORS.muted}
            />
            {error && <Text style={styles.error}>{error}</Text>}
            <WhenPicker
              value={when}
              onChange={(v) => {
                setWhen(v);
                setError(null);
              }}
            />
            <View style={styles.actions}>
              <Pressable
                style={[styles.btn, styles.danger]}
                onPress={() => {
                  onDelete(task.id);
                  onClose();
                }}
              >
                <Text style={styles.dangerText}>Delete</Text>
              </Pressable>
              <Pressable style={[styles.btn, styles.ghost]} onPress={onClose}>
                <Text style={styles.ghostText}>Cancel</Text>
              </Pressable>
              <Pressable style={[styles.btn, styles.primary]} onPress={save}>
                <Text style={styles.primaryText}>Save</Text>
              </Pressable>
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, justifyContent: "flex-end" },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: "rgba(0,0,0,0.55)" },
  sheet: {
    maxHeight: "88%",
    backgroundColor: COLORS.bg,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 18,
    paddingBottom: 26,
  },
  heading: { fontSize: 20, fontWeight: "700", color: COLORS.text, marginBottom: 12 },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.card,
    color: COLORS.text,
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
  },
  error: { color: "#E5484D", fontSize: 12, fontWeight: "600", marginBottom: 8 },
  actions: { flexDirection: "row", gap: 8, marginTop: 6 },
  btn: { flex: 1, paddingVertical: 12, borderRadius: 12, alignItems: "center" },
  primary: { backgroundColor: COLORS.button },
  primaryText: { color: COLORS.onButton, fontWeight: "700" },
  ghost: { borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.card },
  ghostText: { color: COLORS.text, fontWeight: "600" },
  danger: { borderWidth: 1, borderColor: "#E5484D" },
  dangerText: { color: "#E5484D", fontWeight: "700" },
});
