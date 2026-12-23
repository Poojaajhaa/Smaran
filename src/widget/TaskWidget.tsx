import React from "react";
import { FlexWidget, TextWidget } from "react-native-android-widget";

export type WidgetTask = { id: string; title: string; slot?: string };

const MAX = 4;

export function TaskWidget({ tasks }: { tasks: WidgetTask[] }) {
  const shown = tasks.slice(0, MAX);
  const extra = tasks.length - shown.length;

  return (
    <FlexWidget
      clickAction="OPEN_APP"
      style={{
        height: "match_parent",
        width: "match_parent",
        flexDirection: "column",
        padding: 16,
        borderRadius: 24,
        backgroundColor: "#CC1E120B",
      }}
    >
      <FlexWidget
        style={{
          width: "match_parent",
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <TextWidget
          text="SMARAN"
          style={{ fontSize: 12, fontWeight: "700", color: "#D2A679" }}
        />
        <FlexWidget
          clickAction="OPEN_URI"
          clickActionData={{ uri: "smaran://?listen=1" }}
          style={{
            backgroundColor: "#D2A679",
            borderRadius: 20,
            paddingHorizontal: 12,
            paddingVertical: 6,
          }}
        >
          <TextWidget text="🎤 Speak" style={{ fontSize: 13, color: "#1E120B" }} />
        </FlexWidget>
      </FlexWidget>

      <TextWidget
        text={
          tasks.length === 0
            ? "All done ☕"
            : `${tasks.length} ${tasks.length === 1 ? "task" : "tasks"} today`
        }
        style={{ fontSize: 20, fontWeight: "700", color: "#F5E9DA", marginBottom: 8 }}
      />
      {shown.map((t) => (
        <TextWidget
          key={t.id}
          text={`○ ${t.title}`}
          maxLines={1}
          style={{ fontSize: 15, color: "#F5E9DA", marginBottom: 4 }}
        />
      ))}
      {extra > 0 && (
        <TextWidget text={`+ ${extra} more`} style={{ fontSize: 13, color: "#B8A898" }} />
      )}
    </FlexWidget>
  );
}
