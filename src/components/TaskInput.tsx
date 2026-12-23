import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { COLORS } from "../theme";
import VoiceButton from "./VoiceButton";
import WhenPicker, { type When } from "./WhenPicker";

type Props = {
  onAdd: (text: string, opts: When) => string | null;
  onSpeak: () => void;
  listening: boolean;
  starting: boolean;
  voiceAvailable: boolean;
  voiceMessage: string | null;
};

export default function TaskInput({
  onAdd,
  onSpeak,
  listening,
  starting,
  voiceAvailable,
  voiceMessage,
}: Props) {
  const [text, setText] = useState("");
  const [when, setWhen] = useState<When>({});
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    if (!text.trim()) return;
    const err = onAdd(text, when);
    if (err) {
      setError(err);
      return;
    }
    setText("");
    setWhen({});
    setError(null);
  };

  return (
    <View>
      <View style={styles.row}>
        <TextInput
          style={styles.input}
          placeholder="Add a task..."
          placeholderTextColor={COLORS.muted}
          value={text}
          onChangeText={(t) => {
            setText(t);
            setError(null);
          }}
          onSubmitEditing={submit}
          returnKeyType="done"
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Add task"
          style={[styles.btn, !text.trim() && styles.disabled]}
          disabled={!text.trim()}
          onPress={submit}
        >
          <Text style={styles.btnText}>Add</Text>
        </Pressable>
        <VoiceButton
          listening={listening}
          starting={starting}
          available={voiceAvailable}
          onPress={onSpeak}
        />
      </View>
      {voiceMessage && <Text style={styles.voiceMessage}>{voiceMessage}</Text>}
      {error && <Text style={styles.error}>{error}</Text>}

      <WhenPicker
        value={when}
        onChange={(v) => {
          setWhen(v);
          setError(null);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 8, marginBottom: 10 },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.card,
    color: COLORS.text,
    borderRadius: 12,
    padding: 12,
  },
  btn: {
    backgroundColor: COLORS.button,
    paddingHorizontal: 18,
    justifyContent: "center",
    borderRadius: 12,
  },
  disabled: { opacity: 0.5 },
  btnText: { color: COLORS.onButton, fontWeight: "600" },
  voiceMessage: { color: COLORS.muted, fontSize: 12, marginBottom: 8 },
  error: { color: "#E5484D", fontSize: 12, fontWeight: "600", marginBottom: 8 },
});
