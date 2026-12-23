const PALETTES = {
  aurora: {
    bg: "#131318", card: "#1E1E26", text: "#F5F5F7",
    muted: "#9A98A8", button: "#F5B301", border: "#34343F", onButton: "#1A1205",
  },
  indigo: {
    bg: "#F5F6FF", card: "#FFFFFF", text: "#1E1B4B",
    muted: "#6B6A8F", button: "#5B5BF0", border: "#E0E1F7", onButton: "#FFFFFF",
  },
  mint: {
    bg: "#EFF8F6", card: "#FFFFFF", text: "#10312C",
    muted: "#587B75", button: "#0F9D8A", border: "#CFE8E3", onButton: "#FFFFFF",
  },
  sunset: {
    bg: "#FFF4EE", card: "#FFFFFF", text: "#3B2218",
    muted: "#8F6E60", button: "#F2603E", border: "#F6DACE", onButton: "#FFFFFF",
  },
  rose: {
    bg: "#FFF1F5", card: "#FFFFFF", text: "#3D1626",
    muted: "#93677A", button: "#E0457B", border: "#F7D3E0", onButton: "#FFFFFF",
  },
  midnight: {
    bg: "#0F1020", card: "#1B1C33", text: "#ECECFF",
    muted: "#9A9BC4", button: "#8B8BFF", border: "#2D2E4F", onButton: "#0F1020",
  },
};

// Change one word here: "aurora" | "indigo" | "mint" | "sunset" | "rose" | "midnight"
const ACTIVE: keyof typeof PALETTES = "aurora";

export const COLORS = PALETTES[ACTIVE];
