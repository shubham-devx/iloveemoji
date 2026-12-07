import type { CanvasPreset, EditorElement } from "./editor";

export type AnimationPreset =
  | "bounce"
  | "float"
  | "heartbeat"
  | "wiggle"
  | "spin"
  | "pulse";

export type EmojiProject = {
  schemaVersion: number;
  id: string;
  name: string;
  emoji: string;
  background: string;
  animation: AnimationPreset;
  speed: number;
  createdAt: number;
  updatedAt: number;
  timelineDuration?: number;
  timelineSpeed?: number;
  elements?: EditorElement[];
  canvasPreset?: CanvasPreset;
};

export type ProjectDraft = Omit<EmojiProject, "schemaVersion" | "id" | "createdAt" | "updatedAt">
  & Partial<Pick<EmojiProject, "id" | "createdAt" | "updatedAt">>;

export type UserProjectTemplate = {
  id: string;
  name: string;
  project: EmojiProject;
  createdAt: number;
  updatedAt: number;
};

export type ProjectAsset = {
  id: string;
  projectId: string;
  name: string;
  mimeType: string;
  blob: Blob;
  createdAt: number;
};

export type UserPreferences = {
  favorites: string[];
  recentEmoji: string[];
  favoriteProjectIds: string[];
  recentProjectIds: string[];
};
