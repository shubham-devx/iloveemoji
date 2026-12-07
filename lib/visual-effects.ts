import type { VisualEffectConfig, VisualEffectType } from "@/types/editor";

export type VisualEffectDefinition = {
  id: VisualEffectType;
  name: string;
  description: string;
  particle: boolean;
  color: string;
};

export const MAX_VISUAL_EFFECTS = 8;
export const MAX_PARTICLE_COUNT = 120;
export const MAX_TOTAL_PARTICLES = 360;

export const VISUAL_EFFECTS: VisualEffectDefinition[] = [
  { id: "particles", name: "Particles", description: "A soft cloud of drifting dots", particle: true, color: "#C9B6FF" },
  { id: "confetti", name: "Confetti", description: "Colorful celebratory bursts", particle: true, color: "#FF7AA8" },
  { id: "hearts", name: "Floating hearts", description: "Hearts that rise and fade", particle: true, color: "#FF77A8" },
  { id: "sparkles", name: "Sparkles", description: "Twinkling little glints", particle: true, color: "#FFE18A" },
  { id: "fireworks", name: "Fireworks", description: "Radiating sparks and trails", particle: true, color: "#A78BFA" },
  { id: "bubbles", name: "Bubbles", description: "Lightweight floating bubbles", particle: true, color: "#8BE9FF" },
  { id: "stars", name: "Stars", description: "A field of drifting stars", particle: true, color: "#FFF0A8" },
  { id: "smoke", name: "Smoke", description: "Soft, decorative wisps", particle: true, color: "#C5CAE8" },
  { id: "glow", name: "Glow", description: "A soft halo around the layer", particle: false, color: "#A78BFA" },
  { id: "neon", name: "Neon outline", description: "A bright electric edge", particle: false, color: "#56E6FF" },
  { id: "gradient", name: "Gradient overlay", description: "A color wash across the layer", particle: false, color: "#F472B6" },
  { id: "background-blur", name: "Background blur", description: "A frosted backdrop behind the layer", particle: false, color: "#C5B6FF" },
  { id: "motion-trails", name: "Motion trails", description: "Echoes that follow the animation", particle: false, color: "#C4B5FD" },
];

const EFFECT_BY_ID = new Map(VISUAL_EFFECTS.map((effect) => [effect.id, effect]));

export function isVisualEffectType(value: unknown): value is VisualEffectType {
  return typeof value === "string" && EFFECT_BY_ID.has(value as VisualEffectType);
}

export function isParticleEffectType(type: VisualEffectType): boolean {
  return EFFECT_BY_ID.get(type)?.particle ?? false;
}

export function isVisualEffect(value: unknown): value is VisualEffectConfig {
  if (!value || typeof value !== "object") return false;
  const effect = value as Partial<VisualEffectConfig>;
  return typeof effect.id === "string"
    && effect.id.length > 0
    && effect.id.length <= 128
    && isVisualEffectType(effect.type)
    && typeof effect.particleCount === "number" && Number.isInteger(effect.particleCount) && effect.particleCount >= 1 && effect.particleCount <= MAX_PARTICLE_COUNT
    && typeof effect.speed === "number" && Number.isFinite(effect.speed) && effect.speed >= 0.1 && effect.speed <= 4
    && typeof effect.direction === "number" && Number.isFinite(effect.direction) && effect.direction >= -180 && effect.direction <= 180
    && typeof effect.size === "number" && Number.isFinite(effect.size) && effect.size >= 2 && effect.size <= 64
    && typeof effect.intensity === "number" && Number.isFinite(effect.intensity) && effect.intensity >= 0.1 && effect.intensity <= 2
    && typeof effect.color === "string" && /^#[\da-f]{6}$/i.test(effect.color)
    && typeof effect.duration === "number" && Number.isFinite(effect.duration) && effect.duration >= 0.25 && effect.duration <= 30
    && typeof effect.opacity === "number" && Number.isFinite(effect.opacity) && effect.opacity >= 0 && effect.opacity <= 1;
}

function createEffectId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `effect-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function createVisualEffect(type: VisualEffectType): VisualEffectConfig {
  const definition = EFFECT_BY_ID.get(type) ?? VISUAL_EFFECTS[0];
  return {
    id: createEffectId(),
    type,
    particleCount: type === "fireworks" ? 22 : type === "hearts" ? 18 : 30,
    speed: 1,
    direction: type === "confetti" ? 90 : -90,
    size: type === "smoke" ? 22 : 12,
    intensity: 1,
    color: definition.color,
    duration: type === "fireworks" ? 1.5 : 4,
    opacity: 0.8,
  };
}

export function getVisualEffect(type: VisualEffectType): VisualEffectDefinition {
  return EFFECT_BY_ID.get(type) ?? VISUAL_EFFECTS[0];
}
