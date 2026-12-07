import type { Metadata } from "next";
import { EmojiLibrary } from "@/components/library/emoji-library";

export const metadata: Metadata = {
  title: "Emoji library — iloveemoji",
  description: "Search, combine, favorite, and preview more than 500 Unicode emoji.",
};

export default function EmojiLibraryPage() {
  return <EmojiLibrary />;
}
