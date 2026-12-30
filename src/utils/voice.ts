// Turns what the user said into a command. Handles English and Hindi-mixed speech.
export type VoiceCommand =
  | { type: "add"; text: string }
  | { type: "remove"; words: string[] }
  | null;

const cleanVoice = (raw: string) =>
  raw
    .toLowerCase()
    .trim()
    .replace(/^smaran[,\s]*/, "")
    .replace(/\bkal ke liye\b|\bkal\b/g, "tomorrow")
    .replace(/\baaj\b/g, "today")
    .replace(/\bshaam\b/g, "evening")
    .replace(/\bsubah\b/g, "morning");

export function parseVoiceCommand(spoken: string): VoiceCommand {
  const s = cleanVoice(spoken);

  const add =
    s.match(/^(?:add|jodo)\s+(.+)/) ||
    s.match(/(.+?)\s+(?:add kar do|add kr do|add karo|add kardo|add)$/);
  if (add) return { type: "add", text: add[1] };

  const remove =
    s.match(/^(?:remove|delete|done|hata do|hatao)\s+(.+)/) ||
    s.match(/(.+?)\s+(?:remove kar do|hata do|hatao|delete kar do|remove)$/);
  if (remove) return { type: "remove", words: remove[1].split(" ") };

  return null;
}
