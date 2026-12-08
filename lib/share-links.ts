import { editorHref } from "./links";
import { parseProject } from "./project-schema";
import type { EmojiProject } from "../types/emoji";

export const MAX_SHARE_URL_LENGTH = 8_000;

export type SocialShareLink = {
  id: "whatsapp" | "telegram" | "facebook" | "x" | "linkedin" | "reddit" | "threads";
  label: string;
  href: string;
};

export class ShareLinkError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ShareLinkError";
  }
}

export function createProjectShareUrl(project: EmojiProject, origin: string): string {
  let url: URL;
  try {
    url = new URL(editorHref(parseProject(project)), origin);
  } catch (error) {
    throw new ShareLinkError(error instanceof Error ? error.message : "Could not create a share link.");
  }

  url.pathname = "/view";
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new ShareLinkError("Share links require an HTTP or HTTPS website.");
  }
  if (url.href.length > MAX_SHARE_URL_LENGTH) {
    throw new ShareLinkError("This design is too large for a reliable social share link. Remove some layers or export the project JSON instead.");
  }

  return url.href;
}

export function createSocialShareLinks(shareUrl: string, projectName: string): SocialShareLink[] {
  const message = `${projectName} — Made with iloveemoji Studio`;
  const encodedUrl = encodeURIComponent(shareUrl);
  const encodedMessage = encodeURIComponent(message);
  const encodedTitle = encodeURIComponent(projectName);

  return [
    { id: "whatsapp", label: "WhatsApp", href: `https://wa.me/?text=${encodeURIComponent(`${message} ${shareUrl}`)}` },
    { id: "telegram", label: "Telegram", href: `https://t.me/share/url?url=${encodedUrl}&text=${encodedMessage}` },
    { id: "facebook", label: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}` },
    { id: "x", label: "X", href: `https://twitter.com/intent/tweet?url=${encodedUrl}&text=${encodedMessage}` },
    { id: "linkedin", label: "LinkedIn", href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}` },
    { id: "reddit", label: "Reddit", href: `https://www.reddit.com/submit?url=${encodedUrl}&title=${encodedTitle}` },
    { id: "threads", label: "Threads", href: `https://www.threads.net/intent/post?text=${encodeURIComponent(`${message} ${shareUrl}`)}` },
  ];
}
