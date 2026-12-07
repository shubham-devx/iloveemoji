import type { AnimationPreset } from "./emoji";

export type CanvasPreset = "square" | "portrait" | "landscape" | "fullscreen";
export type EditorElementKind = "emoji" | "sticker" | "text" | "shape";
export type ShapeKind = "circle" | "square" | "triangle" | "star";
export type MotionPresetId =
  | "zoom-in"
  | "bounce-in"
  | "fade-in"
  | "slide-in"
  | "pop-in"
  | "elastic-in"
  | "floating"
  | "pulse"
  | "shake"
  | "swing"
  | "rotate"
  | "wobble"
  | "heartbeat"
  | "jelly"
  | "breathing"
  | "zoom-out"
  | "fade-out"
  | "slide-out"
  | "shrink"
  | "explode"
  | "disappear"
  | "bounce";
export type AnimationCategory = "ENTRY" | "CONTINUOUS" | "EXIT";
export type AnimationMode = "sequential" | "simultaneous";
export type AnimationDirection = "normal" | "reverse" | "alternate" | "alternate-reverse";
export type AnimationEasing = "linear" | "ease-in" | "ease-out" | "ease-in-out" | "circ-in-out" | "back-out";
export type AnimationRepeatCount = number | "infinite";
export type AnimationTrack = {
  id: string;
  preset: MotionPresetId;
  duration: number;
  delay: number;
  repeatCount: AnimationRepeatCount;
  reverse: boolean;
  direction: AnimationDirection;
  easing: AnimationEasing;
};
export type VisualEffectType =
  | "particles"
  | "confetti"
  | "hearts"
  | "sparkles"
  | "fireworks"
  | "bubbles"
  | "stars"
  | "smoke"
  | "glow"
  | "neon"
  | "gradient"
  | "background-blur"
  | "motion-trails";
export type VisualEffectConfig = {
  id: string;
  type: VisualEffectType;
  particleCount: number;
  speed: number;
  direction: number;
  size: number;
  intensity: number;
  color: string;
  duration: number;
  opacity: number;
};

export type EditorElement = {
  id: string;
  kind: EditorElementKind;
  content: string;
  shape?: ShapeKind;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  opacity: number;
  scale: number;
  color: string;
  shadow: boolean;
  glow: boolean;
  blur: number;
  locked: boolean;
  visible: boolean;
  animation: AnimationPreset;
  speed: number;
  animationTracks?: AnimationTrack[];
  animationMode?: AnimationMode;
  visualEffects?: VisualEffectConfig[];
};

export type EditorElementUpdate = Partial<Omit<EditorElement, "id" | "kind">>;

export type CanvasDimensions = {
  width: number;
  height: number;
  label: string;
};
