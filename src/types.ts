export const SLOTS = ["Morning", "Afternoon", "Evening", "Anytime"] as const;
export type Slot = (typeof SLOTS)[number];
export type Task = { id: string; title: string; slot?: Slot; date?: string };
