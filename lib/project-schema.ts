import { isAnimationTrack, MAX_ANIMATION_TRACKS } from "./animation-engine";
import { isSafeId, safeJsonParse, stripControlChars } from "./security";
import { isVisualEffect, MAX_VISUAL_EFFECTS } from "./visual-effects";
import type { AnimationPreset, EmojiProject, UserProjectTemplate } from "@/types/emoji";
import type { CanvasPreset, EditorElement } from "@/types/editor";

export const CURRENT_PROJECT_SCHEMA_VERSION = 2;
export const MAX_PROJECT_ELEMENTS = 100;
export const MAX_PROJECT_FILE_BYTES = 5 * 1024 * 1024;
export const PROJECT_FILE_FORMAT = "mimo-emoji-project";

const ANIMATIONS: AnimationPreset[] = ["bounce", "float", "heartbeat", "wiggle", "spin", "pulse"];
const CANVAS_PRESETS: CanvasPreset[] = ["square", "portrait", "landscape", "fullscreen"];
const SHAPES = ["circle", "square", "triangle", "star"];

export class ProjectSchemaError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ProjectSchemaError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  return !Object.prototype.hasOwnProperty.call(value, "__proto__")
    && !Object.prototype.hasOwnProperty.call(value, "constructor")
    && !Object.prototype.hasOwnProperty.call(value, "prototype");
}

function isFiniteInRange(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;
}

export function isProjectElement(value: unknown): value is EditorElement {
  if (!isRecord(value)) return false;
  const element = value as Partial<EditorElement>;
  if (
    !isSafeId(element.id) ||
    !["emoji", "sticker", "text", "shape"].includes(String(element.kind)) ||
    typeof element.content !== "string" ||
    element.content.length > 120 ||
    !isFiniteInRange(element.x, -10000, 10000) ||
    !isFiniteInRange(element.y, -10000, 10000) ||
    !isFiniteInRange(element.width, 1, 10000) ||
    !isFiniteInRange(element.height, 1, 10000) ||
    !isFiniteInRange(element.rotation, -3600, 3600) ||
    !isFiniteInRange(element.opacity, 0, 1) ||
    !isFiniteInRange(element.scale, 0.01, 10) ||
    !isFiniteInRange(element.speed, 0.5, 2) ||
    !isFiniteInRange(element.blur, 0, 24) ||
    typeof element.color !== "string" ||
    !/^#[\da-f]{6}$/i.test(element.color) ||
    typeof element.shadow !== "boolean" ||
    typeof element.glow !== "boolean" ||
    typeof element.locked !== "boolean" ||
    typeof element.visible !== "boolean" ||
    !ANIMATIONS.includes(element.animation as AnimationPreset) ||
    element.kind === "shape" && !SHAPES.includes(String(element.shape))
  ) return false;

  if (element.animationTracks !== undefined && (
    !Array.isArray(element.animationTracks) ||
    element.animationTracks.length > MAX_ANIMATION_TRACKS ||
    !element.animationTracks.every(isAnimationTrack)
  )) return false;

  if (element.animationMode !== undefined && !["sequential", "simultaneous"].includes(element.animationMode)) return false;
  if (element.visualEffects !== undefined && (
    !Array.isArray(element.visualEffects) ||
    element.visualEffects.length > MAX_VISUAL_EFFECTS ||
    !element.visualEffects.every(isVisualEffect)
  )) return false;

  return true;
}

function validateProject(value: Record<string, unknown>): EmojiProject {
  if (
    !isSafeId(value.id) ||
    typeof value.name !== "string" ||
    value.name.length === 0 ||
    value.name.length > 80 ||
    typeof value.emoji !== "string" ||
    value.emoji.length > 2000 ||
    typeof value.background !== "string" ||
    !/^#[\da-f]{6}$/i.test(value.background) ||
    !ANIMATIONS.includes(value.animation as AnimationPreset) ||
    !isFiniteInRange(value.speed, 0.5, 2) ||
    !isFiniteInRange(value.createdAt, 0, Number.MAX_SAFE_INTEGER) ||
    !isFiniteInRange(value.updatedAt, 0, Number.MAX_SAFE_INTEGER) ||
    !isFiniteInRange(value.timelineDuration, 1, 60) ||
    !isFiniteInRange(value.timelineSpeed, 0.25, 3) ||
    value.canvasPreset !== undefined && !CANVAS_PRESETS.includes(value.canvasPreset as CanvasPreset) ||
    value.elements !== undefined && (
      !Array.isArray(value.elements) ||
      value.elements.length > MAX_PROJECT_ELEMENTS ||
      !value.elements.every(isProjectElement)
    )
  ) {
    throw new ProjectSchemaError("This project file is invalid or contains unsupported data.");
  }

  return {
    schemaVersion: CURRENT_PROJECT_SCHEMA_VERSION,
    id: value.id,
    name: stripControlChars(value.name, false),
    emoji: stripControlChars(value.emoji, false),
    background: value.background,
    animation: value.animation as AnimationPreset,
    speed: value.speed,
    createdAt: value.createdAt,
    updatedAt: value.updatedAt,
    timelineDuration: value.timelineDuration,
    timelineSpeed: value.timelineSpeed,
    canvasPreset: value.canvasPreset as CanvasPreset | undefined,
    elements: value.elements as EditorElement[] | undefined,
  };
}

export function parseProject(value: unknown): EmojiProject {
  if (!isRecord(value)) throw new ProjectSchemaError("The project file must contain a JSON object.");
  const version = value.schemaVersion === undefined ? 1 : value.schemaVersion;
  if (!Number.isInteger(version) || (version as number) < 1) {
    throw new ProjectSchemaError("This project file has an invalid schema version.");
  }
  if ((version as number) > CURRENT_PROJECT_SCHEMA_VERSION) {
    throw new ProjectSchemaError("This project was created by a newer version of iloveemoji.");
  }

  const migrated: Record<string, unknown> = {
    ...value,
    schemaVersion: CURRENT_PROJECT_SCHEMA_VERSION,
    createdAt: value.createdAt ?? value.updatedAt,
    timelineDuration: value.timelineDuration ?? 10,
    timelineSpeed: value.timelineSpeed ?? 1,
  };
  return validateProject(migrated);
}

export function parseProjectTemplate(value: unknown): UserProjectTemplate {
  if (
    !isRecord(value) ||
    !isSafeId(value.id) ||
    typeof value.name !== "string" ||
    value.name.length === 0 ||
    value.name.length > 80 ||
    !isFiniteInRange(value.createdAt, 0, Number.MAX_SAFE_INTEGER) ||
    !isFiniteInRange(value.updatedAt, 0, Number.MAX_SAFE_INTEGER)
  ) {
    throw new ProjectSchemaError("This saved template is invalid.");
  }
  return {
    id: value.id,
    name: stripControlChars(value.name, false),
    project: parseProject(value.project),
    createdAt: value.createdAt,
    updatedAt: value.updatedAt,
  };
}

export function parseProjectFile(text: string): EmojiProject {
  if (new TextEncoder().encode(text).byteLength > MAX_PROJECT_FILE_BYTES) {
    throw new ProjectSchemaError("Project files must be smaller than 5 MB.");
  }

  let decoded: unknown;
  try {
    decoded = safeJsonParse(text);
  } catch {
    throw new ProjectSchemaError("The selected file is not valid JSON.");
  }

  if (isRecord(decoded) && decoded.format !== undefined) {
    if (decoded.format !== PROJECT_FILE_FORMAT) {
      throw new ProjectSchemaError("This JSON file is not an iloveemoji project.");
    }
    return parseProject(decoded.project);
  }
  return parseProject(decoded);
}

export function serializeProjectFile(project: EmojiProject): string {
  return JSON.stringify({
    format: PROJECT_FILE_FORMAT,
    schemaVersion: CURRENT_PROJECT_SCHEMA_VERSION,
    project: parseProject(project),
  }, null, 2);
}
