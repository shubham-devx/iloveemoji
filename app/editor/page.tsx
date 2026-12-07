import type { Metadata } from "next";
import { Studio } from "@/components/studio/studio";

export const metadata: Metadata = {
  title: "Emoji editor — iloveemoji",
  description: "Customize, animate, and export your own expressive emoji.",
};

export default function EditorPage() {
  return <Studio />;
}
