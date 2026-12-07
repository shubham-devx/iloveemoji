import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const catalog = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), "..", "data", "emoji-library.json"), "utf8"));
const categories = [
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
];

describe("emoji catalog", () => {
  it("includes every library category and over 300 unique built-in emoji", () => {
    expect(Object.keys(catalog)).toEqual(categories);

    const builtInRecords = categories
      .filter((category) => category !== "Custom creations")
      .flatMap((category) => catalog[category]);
    const uniqueEmoji = new Set(builtInRecords.map((record) => record.split("|")[0]));

    expect(uniqueEmoji.size).toBeGreaterThan(300);
  });

  it("gives every built-in record a glyph, name, and searchable keywords", () => {
    for (const category of categories.filter((item) => item !== "Custom creations")) {
      expect(catalog[category].length, `${category} should not be empty`).toBeGreaterThan(0);
      for (const record of catalog[category]) {
        const [emoji, name, keywords] = record.split("|");
        expect(emoji, `${category} record is missing an emoji`).toBeTruthy();
        expect(name, `${category} record is missing a name`).toBeTruthy();
        expect(keywords, `${category} record is missing search keywords`).toBeTruthy();
      }
    }
  });

  it("keeps custom creations dynamic instead of bundling them as catalog assets", () => {
    expect(catalog["Custom creations"]).toEqual([]);
  });
});
