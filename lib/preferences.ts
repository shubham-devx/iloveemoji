import type { UserPreferences } from "@/types/emoji";
import { safeJsonParse, stripControlChars } from "./security";

const PREFERENCES_KEY = "emoji-studio-preferences";

export const DEFAULT_PREFERENCES: UserPreferences = {
  favorites: ["😀", "🥹", "😍", "🥳"],
  recentEmoji: ["🥹", "😍", "😀", "😎"],
  favoriteProjectIds: [],
  recentProjectIds: [],
};

function stringList(value: unknown, limit: number): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === "string" && item.length > 0 && item.length <= 128)
    .map((item) => stripControlChars(item, false))
    .filter(Boolean)
    .slice(0, limit);
}

export function readPreferences(): UserPreferences {
  try {
    const stored = localStorage.getItem(PREFERENCES_KEY);
    if (!stored) return DEFAULT_PREFERENCES;
    const parsed: unknown = safeJsonParse(stored);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return DEFAULT_PREFERENCES;
    const values = parsed as Partial<UserPreferences>;
    return {
      favorites: stringList(values.favorites, 500),
      recentEmoji: stringList(values.recentEmoji, 24),
      favoriteProjectIds: stringList(values.favoriteProjectIds, 500),
      recentProjectIds: stringList(values.recentProjectIds, 100),
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function writePreferences(preferences: UserPreferences): boolean {
  try {
    localStorage.setItem(PREFERENCES_KEY, JSON.stringify(preferences));
    return true;
  } catch {
    return false;
  }
}
