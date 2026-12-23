import { Pressable, StyleSheet, Text } from "react-native";
import { COLORS } from "../theme";

type Props = {
  listening: boolean;
  starting: boolean;
  available: boolean;
  onPress: () => void;
};

export default function VoiceButton({
  listening,
  starting,
  available,
  onPress,
}: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        !available
          ? "Voice input unavailable"
          : listening
            ? "Stop voice input"
            : "Start voice input"
      }
      accessibilityState={{ disabled: !available, busy: starting }}
      disabled={!available || starting}
      style={[
        styles.btn,
        listening && styles.active,
        (!available || starting) && styles.disabled,
      ]}
      onPress={onPress}
    >
      <Text style={[styles.icon, listening && { color: COLORS.onButton }]}>
        {starting ? "…" : listening ? "■" : "🎤"}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    width: 46,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.card,
  },
  active: { backgroundColor: COLORS.button, borderColor: COLORS.button },
  disabled: { opacity: 0.5 },
  icon: { fontSize: 18, color: COLORS.text },
});
