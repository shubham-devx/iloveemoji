import type { AnimationPreset, EmojiProject } from "@/types/emoji";

export const ANIMATION_PRESETS: {
  id: AnimationPreset;
  name: string;
  description: string;
}[] = [
  { id: "bounce", name: "Bounce", description: "A playful little hop" },
  { id: "float", name: "Float", description: "Soft and weightless" },
  { id: "heartbeat", name: "Heartbeat", description: "Feel the love" },
  { id: "wiggle", name: "Wiggle", description: "Full of personality" },
  { id: "spin", name: "Spin", description: "A little twirl" },
  { id: "pulse", name: "Pulse", description: "A gentle throb" },
];

export const EMOJI_CATEGORIES = {
  Popular: ["😀", "🥹", "😍", "😎", "🤩", "🥳", "😭", "🤔", "😴", "😈", "🤖", "👻"],
  Hearts: ["❤️", "🧡", "💛", "💚", "💙", "💜", "🖤", "🤍", "💖", "💘", "💕", "💝"],
  Nature: ["🌸", "🌻", "🍀", "🌈", "🌙", "⭐", "🔥", "🦋", "🐸", "🐻", "🍓", "🍄"],
  Food: ["🍕", "🍩", "🍓", "🍒", "🥑", "🍪", "🍉", "🧋", "🍰", "🍜", "🍋", "🥐"],
} as const;

export const BACKGROUNDS = [
  { name: "Violet", value: "#DCCBFF" },
  { name: "Lime", value: "#D7F5A4" },
  { name: "Peach", value: "#FFD4BE" },
  { name: "Sky", value: "#BEE7FF" },
  { name: "Rose", value: "#FFC9D8" },
  { name: "Butter", value: "#FFE9A8" },
  { name: "Cloud", value: "#F1F1F4" },
  { name: "Midnight", value: "#252633" },
];

export const INITIAL_PROJECT: EmojiProject = {
  schemaVersion: 2,
  id: "untitled",
  name: "Untitled emoji",
  emoji: "🥹",
  background: "#DCCBFF",
  animation: "bounce",
  speed: 1,
  timelineDuration: 10,
  timelineSpeed: 1,
  createdAt: Date.now(),
  updatedAt: Date.now(),
};

export const ANIMATION_MOTION: Record<
  AnimationPreset,
  { animate: Record<string, number[]>; duration: number }
> = {
  bounce: { animate: { y: [0, -22, 0], rotate: [0, -4, 4, 0] }, duration: 1.15 },
  float: { animate: { y: [0, -13, 0], rotate: [0, 2, 0] }, duration: 2.2 },
  heartbeat: { animate: { scale: [1, 1.1, 0.97, 1.1, 1] }, duration: 1.25 },
  wiggle: { animate: { rotate: [0, -12, 12, -9, 9, 0] }, duration: 0.8 },
  spin: { animate: { rotate: [0, 360] }, duration: 2.3 },
  pulse: { animate: { scale: [1, 1.08, 1] }, duration: 1.8 },
};
