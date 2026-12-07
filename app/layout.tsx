import type { Metadata } from "next";
import "@fontsource-variable/inter";
import "./globals.css";

export const metadata: Metadata = {
  title: "iloveemoji — Make your emojis move",
  description: "Create, animate, and export expressive emojis with iloveemoji Studio.",
  openGraph: {
    type: "website",
    siteName: "iloveemoji",
    title: "iloveemoji — Make your emojis move",
    description: "Create, animate, and share expressive emoji designs with iloveemoji Studio.",
  },
  twitter: {
    card: "summary",
    title: "iloveemoji — Make your emojis move",
    description: "Create, animate, and share expressive emoji designs with iloveemoji Studio.",
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
