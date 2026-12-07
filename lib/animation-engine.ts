import type { AnimationPreset } from "@/types/emoji";
import type {
  AnimationDirection,
  AnimationEasing,
  AnimationMode,
  AnimationTrack,
  EditorElement,
  MotionPresetId,
} from "@/types/editor";

export type AnimationProperties = {
  x?: number[];
  y?: number[];
  rotate?: number[];
  scale?: number[];
  opacity?: number[];
};

export type MotionPresetDefinition = {
  id: MotionPresetId;
  name: string;
  category: AnimationCategory;
  description: string;
  duration: number;
  properties: AnimationProperties;
};

type AnimationCategory = "ENTRY" | "CONTINUOUS" | "EXIT";

export type AnimationTrackSpan = {
  track: AnimationTrack;
  start: number;
  duration: number;
};

export type AnimationFrame = {
  x: number;
  y: number;
  rotate: number;
  scale: number;
  opacity: number;
};

export const MAX_ANIMATION_TRACKS = 12;
export const DEFAULT_TIMELINE_DURATION = 10;

export const MOTION_PRESETS: MotionPresetDefinition[] = [
  { id: "zoom-in", name: "Zoom In", category: "ENTRY", description: "Grow into view", duration: 0.6, properties: { scale: [0.2, 1], opacity: [0, 1] } },
  { id: "bounce-in", name: "Bounce In", category: "ENTRY", description: "Land with a playful bounce", duration: 0.8, properties: { scale: [0.2, 1.15, 0.92, 1], y: [28, -8, 3, 0], opacity: [0, 1] } },
  { id: "fade-in", name: "Fade In", category: "ENTRY", description: "Ease into view", duration: 0.55, properties: { opacity: [0, 1] } },
  { id: "slide-in", name: "Slide In", category: "ENTRY", description: "Glide in from the left", duration: 0.65, properties: { x: [-100, 0], opacity: [0, 1] } },
  { id: "pop-in", name: "Pop In", category: "ENTRY", description: "Pop into place", duration: 0.55, properties: { scale: [0, 1.2, 1] } },
  { id: "elastic-in", name: "Elastic In", category: "ENTRY", description: "Stretch into place", duration: 0.9, properties: { scale: [0, 1.22, 0.85, 1.08, 1] } },
  { id: "floating", name: "Floating", category: "CONTINUOUS", description: "Drift gently up and down", duration: 2.2, properties: { y: [0, -14, 0], rotate: [0, 2, 0] } },
  { id: "pulse", name: "Pulse", category: "CONTINUOUS", description: "A soft, steady pulse", duration: 1.4, properties: { scale: [1, 1.08, 1] } },
  { id: "shake", name: "Shake", category: "CONTINUOUS", description: "Shake side to side", duration: 0.65, properties: { x: [0, -7, 7, -5, 5, 0] } },
  { id: "swing", name: "Swing", category: "CONTINUOUS", description: "Swing from a pivot", duration: 1.4, properties: { rotate: [0, 14, -10, 7, -4, 0] } },
  { id: "rotate", name: "Rotate", category: "CONTINUOUS", description: "Turn through a full circle", duration: 2.4, properties: { rotate: [0, 360] } },
  { id: "wobble", name: "Wobble", category: "CONTINUOUS", description: "Wobble with a little attitude", duration: 1.1, properties: { x: [0, -7, 7, -5, 5, 0], rotate: [0, -7, 7, -5, 5, 0] } },
  { id: "heartbeat", name: "Heartbeat", category: "CONTINUOUS", description: "A double beat", duration: 1.2, properties: { scale: [1, 1.12, 0.96, 1.14, 1] } },
  { id: "jelly", name: "Jelly", category: "CONTINUOUS", description: "Squish and wobble", duration: 1.05, properties: { scale: [1, 1.12, 0.9, 1.06, 0.96, 1], rotate: [0, -5, 5, -3, 3, 0] } },
  { id: "breathing", name: "Breathing", category: "CONTINUOUS", description: "Slow, calming expansion", duration: 3, properties: { scale: [1, 1.055, 1] } },
  { id: "zoom-out", name: "Zoom Out", category: "EXIT", description: "Shrink away", duration: 0.55, properties: { scale: [1, 0.2], opacity: [1, 0] } },
  { id: "fade-out", name: "Fade Out", category: "EXIT", description: "Fade from view", duration: 0.5, properties: { opacity: [1, 0] } },
  { id: "slide-out", name: "Slide Out", category: "EXIT", description: "Glide out to the right", duration: 0.65, properties: { x: [0, 100], opacity: [1, 0] } },
  { id: "shrink", name: "Shrink", category: "EXIT", description: "Contract to a point", duration: 0.5, properties: { scale: [1, 0] } },
  { id: "explode", name: "Explode", category: "EXIT", description: "Burst outward and vanish", duration: 0.65, properties: { scale: [1, 1.55], rotate: [0, 28], opacity: [1, 0] } },
  { id: "disappear", name: "Disappear", category: "EXIT", description: "Quickly vanish", duration: 0.4, properties: { scale: [1, 0.82], opacity: [1, 0] } },
  { id: "bounce", name: "Bounce", category: "CONTINUOUS", description: "A playful looping hop", duration: 1.15, properties: { y: [0, -22, 0], rotate: [0, -4, 4, 0] } },
];

const PRESET_BY_ID = new Map(MOTION_PRESETS.map((preset) => [preset.id, preset]));
const LEGACY_TO_PRESET: Record<AnimationPreset, MotionPresetId> = {
  bounce: "bounce",
  float: "floating",
  heartbeat: "heartbeat",
  wiggle: "wobble",
  spin: "rotate",
  pulse: "pulse",
};
const PRESET_TO_LEGACY: Partial<Record<MotionPresetId, AnimationPreset>> = {
  bounce: "bounce",
  floating: "float",
  heartbeat: "heartbeat",
  pulse: "pulse",
  rotate: "spin",
  wobble: "wiggle",
  shake: "wiggle",
};

export function isMotionPresetId(value: unknown): value is MotionPresetId {
  return typeof value === "string" && PRESET_BY_ID.has(value as MotionPresetId);
}

export function isAnimationTrack(value: unknown): value is AnimationTrack {
  if (!value || typeof value !== "object") return false;
  const track = value as Partial<AnimationTrack>;
  return typeof track.id === "string"
    && track.id.length > 0
    && track.id.length <= 128
    && isMotionPresetId(track.preset)
    && typeof track.duration === "number" && Number.isFinite(track.duration) && track.duration >= 0.05 && track.duration <= 60
    && typeof track.delay === "number" && Number.isFinite(track.delay) && track.delay >= 0 && track.delay <= 60
    && (track.repeatCount === "infinite" || typeof track.repeatCount === "number" && Number.isInteger(track.repeatCount) && track.repeatCount >= 1 && track.repeatCount <= 100)
    && typeof track.reverse === "boolean"
    && ["normal", "reverse", "alternate", "alternate-reverse"].includes(String(track.direction))
    && ["linear", "ease-in", "ease-out", "ease-in-out", "circ-in-out", "back-out"].includes(String(track.easing));
}

function createTrackId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `motion-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function createAnimationTrack(
  presetId: MotionPresetId,
  overrides: Partial<Omit<AnimationTrack, "id" | "preset">> = {},
): AnimationTrack {
  const preset = PRESET_BY_ID.get(presetId) ?? MOTION_PRESETS[0];
  return {
    id: createTrackId(),
    preset: preset.id,
    duration: preset.duration,
    delay: 0,
    repeatCount: preset.category === "CONTINUOUS" ? "infinite" : 1,
    reverse: false,
    direction: "normal",
    easing: "ease-in-out",
    ...overrides,
  };
}

export function getAnimationTracks(element: Pick<EditorElement, "animation" | "animationTracks">): AnimationTrack[] {
  if (element.animationTracks) {
    return element.animationTracks.filter(isAnimationTrack).slice(0, MAX_ANIMATION_TRACKS);
  }
  const preset = LEGACY_TO_PRESET[element.animation];
  const defaultTrack = createAnimationTrack(preset);
  return [{ ...defaultTrack, id: `legacy-${element.animation}` }];
}

export function getMotionPreset(id: MotionPresetId): MotionPresetDefinition {
  return PRESET_BY_ID.get(id) ?? MOTION_PRESETS[0];
}

export function legacyAnimationForPreset(id: MotionPresetId): AnimationPreset {
  return PRESET_TO_LEGACY[id] ?? "bounce";
}

export function resolveAnimationTimeline(
  tracks: AnimationTrack[],
  mode: AnimationMode,
): AnimationTrackSpan[] {
  let cursor = 0;
  return tracks.map((track) => {
    const start = (mode === "sequential" ? cursor : 0) + track.delay;
    const duration = track.repeatCount === "infinite" ? Number.POSITIVE_INFINITY : track.duration * track.repeatCount;
    if (mode === "sequential") cursor = start + duration;
    return { track, start, duration };
  });
}

function ease(progress: number, easing: AnimationEasing): number {
  switch (easing) {
    case "ease-in": return progress * progress;
    case "ease-out": return 1 - (1 - progress) ** 2;
    case "ease-in-out": return progress < 0.5 ? 2 * progress ** 2 : 1 - ((-2 * progress + 2) ** 2) / 2;
    case "circ-in-out": return progress < 0.5
      ? (1 - Math.sqrt(1 - (2 * progress) ** 2)) / 2
      : (Math.sqrt(1 - (-2 * progress + 2) ** 2) + 1) / 2;
    case "back-out": {
      const overshoot = 1.70158;
      return 1 + (1 + overshoot) * (progress - 1) ** 3 + overshoot * (progress - 1) ** 2;
    }
    default: return progress;
  }
}

function sampleKeyframes(values: number[], progress: number, easing: AnimationEasing): number {
  if (values.length === 1) return values[0];
  const scaled = Math.min(1, Math.max(0, progress)) * (values.length - 1);
  const index = Math.min(values.length - 2, Math.floor(scaled));
  const segmentProgress = ease(scaled - index, easing);
  return values[index] + (values[index + 1] - values[index]) * segmentProgress;
}

function directedProgress(
  progress: number,
  iteration: number,
  direction: AnimationDirection,
  reverse: boolean,
): number {
  const alternate = direction === "alternate" || direction === "alternate-reverse";
  const reverseBase = direction === "reverse" || direction === "alternate-reverse";
  const shouldReverse = (reverseBase !== reverse) !== (alternate && iteration % 2 === 1);
  return shouldReverse ? 1 - progress : progress;
}

export function sampleAnimationTracks(
  tracks: AnimationTrack[],
  mode: AnimationMode,
  elapsedSeconds: number,
  playbackSpeed = 1,
): AnimationFrame {
  const frame: AnimationFrame = { x: 0, y: 0, rotate: 0, scale: 1, opacity: 1 };
  const spans = resolveAnimationTimeline(tracks, mode);
  for (const { track, start } of spans) {
    const localTime = elapsedSeconds * playbackSpeed - start;
    const iterationDuration = track.duration;
    const repeatCount = track.repeatCount === "infinite" ? Number.POSITIVE_INFINITY : track.repeatCount;
    const completeDuration = iterationDuration * repeatCount;
    const normalizedTime = localTime < 0 ? 0 : localTime;
    const isComplete = normalizedTime >= completeDuration;
    const iteration = isComplete
      ? repeatCount - 1
      : Math.max(0, Math.floor(normalizedTime / iterationDuration));
    const progress = isComplete
      ? 1
      : Math.min(1, (normalizedTime - iteration * iterationDuration) / iterationDuration);
    const directed = directedProgress(progress, iteration, track.direction, track.reverse);
    const properties = getMotionPreset(track.preset).properties;
    if (properties.x) frame.x += sampleKeyframes(properties.x, directed, track.easing);
    if (properties.y) frame.y += sampleKeyframes(properties.y, directed, track.easing);
    if (properties.rotate) frame.rotate += sampleKeyframes(properties.rotate, directed, track.easing);
    if (properties.scale) frame.scale *= sampleKeyframes(properties.scale, directed, track.easing);
    if (properties.opacity) frame.opacity *= sampleKeyframes(properties.opacity, directed, track.easing);
  }
  return frame;
}

export function reverseDirection(direction: AnimationDirection): AnimationDirection {
  switch (direction) {
    case "normal": return "reverse";
    case "reverse": return "normal";
    case "alternate": return "alternate-reverse";
    case "alternate-reverse": return "alternate";
  }
}

export function cssEasing(easing: AnimationEasing): string {
  if (easing === "circ-in-out") return "cubic-bezier(0.85, 0, 0.15, 1)";
  if (easing === "back-out") return "cubic-bezier(0.34, 1.56, 0.64, 1)";
  return easing;
}
