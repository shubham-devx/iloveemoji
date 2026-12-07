import catalog from "@/data/emoji-library.json";

export const EMOJI_LIBRARY_CATEGORIES = [
  "Smileys",
  "Love",
  "Emotions",
  "Reactions",
  "Celebration",
  "Animals",
  "Food",
  "Objects",
  "Symbols",
  "Gaming",
  "Custom creations",
] as const;

export type EmojiLibraryCategory = (typeof EMOJI_LIBRARY_CATEGORIES)[number];
export type EmojiLibraryEntry = {
  id: string;
  emoji: string;
  name: string;
  category: EmojiLibraryCategory;
  tags: string[];
};

const catalogData = catalog as Record<EmojiLibraryCategory, string[]>;

export const EMOJI_LIBRARY: EmojiLibraryEntry[] = EMOJI_LIBRARY_CATEGORIES
  .filter((category) => category !== "Custom creations")
  .flatMap((category) =>
    catalogData[category].map((record, index) => {
      const [emoji, name, keywords = ""] = record.split("|");
      return {
        id: `${category.toLowerCase().replace(/\s+/g, "-")}-${index}-${emoji}`,
        emoji,
        name,
        category,
        tags: keywords.split(/\s+/).filter(Boolean),
      };
    }),
  );
