import type { Metadata } from "next";
import { Studio } from "@/components/studio/studio";

export const metadata: Metadata = {
  title: "Shared emoji — iloveemoji",
  description: "A shared animated emoji made with iloveemoji.",
};

export default function SharedEmojiPage() {
  return <Studio presentation />;
}
