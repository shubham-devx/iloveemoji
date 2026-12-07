import type { AnimationPreset } from "@/types/emoji";

export type EmojiTemplate = {
  id: string;
  name: string;
  emoji: string;
  background: string;
  animation: AnimationPreset;
  category: "Reactions" | "Love" | "Nature" | "Food" | "Objects";
  description: string;
};

export const EMOJI_TEMPLATES: EmojiTemplate[] = [
  {
    id: "soft-launch",
    name: "Soft launch",
    emoji: "🥹",
    background: "#DCCBFF",
    animation: "float",
    category: "Reactions",
    description: "For the almost-tears, almost-laughs.",
  },
  {
    id: "main-character",
    name: "Main character",
    emoji: "😎",
    background: "#BEE7FF",
    animation: "pulse",
    category: "Reactions",
    description: "The energy speaks for itself.",
  },
  {
    id: "sending-love",
    name: "Sending love",
    emoji: "💖",
    background: "#FFC9D8",
    animation: "heartbeat",
    category: "Love",
    description: "A little reminder, on repeat.",
  },
  {
    id: "good-vibes",
    name: "Good vibes",
    emoji: "🥳",
    background: "#FFE9A8",
    animation: "wiggle",
    category: "Reactions",
    description: "Because the group chat deserves it.",
  },
  {
    id: "tiny-adventure",
    name: "Tiny adventure",
    emoji: "🦋",
    background: "#D7F5A4",
    animation: "float",
    category: "Nature",
    description: "A little room to take flight.",
  },
  {
    id: "snack-break",
    name: "Snack break",
    emoji: "🍓",
    background: "#FFD4BE",
    animation: "bounce",
    category: "Food",
    description: "The most important meeting.",
  },
  {
    id: "space-out",
    name: "Space out",
    emoji: "🚀",
    background: "#C9C8FF",
    animation: "spin",
    category: "Objects",
    description: "Your next big idea, in orbit.",
  },
  {
    id: "little-chaos",
    name: "Little chaos",
    emoji: "👾",
    background: "#B6F0DE",
    animation: "wiggle",
    category: "Objects",
    description: "Cute, but definitely up to something.",
  },
];

export const TEMPLATE_CATEGORIES = [
  "All",
  "Reactions",
  "Love",
  "Nature",
  "Food",
  "Objects",
] as const;
