import type { EmojiProject } from "@/types/emoji";

type EditorState = Pick<EmojiProject, "emoji" | "background" | "animation" | "speed" | "name">
  & Partial<Pick<EmojiProject, "elements" | "canvasPreset" | "timelineDuration" | "timelineSpeed">>;

export function editorHref(state: EditorState): string {
  const params = new URLSearchParams({
    emoji: state.emoji,
    background: state.background,
    animation: state.animation,
    speed: String(state.speed),
    name: state.name,
  });
  if (state.timelineDuration !== undefined) params.set("timeline", String(state.timelineDuration));
  if (state.timelineSpeed !== undefined) params.set("timelineSpeed", String(state.timelineSpeed));
  if (state.elements) params.set("layers", JSON.stringify(state.elements));
  if (state.canvasPreset) params.set("preset", state.canvasPreset);
  return `/editor?${params.toString()}`;
}

export function savedProjectHref(id: string): string {
  return `/editor?projectId=${encodeURIComponent(id)}`;
}
