import { describe, expect, it } from "vitest";
import { createEditorState, createNewElement } from "../lib/editor-state";
import { INITIAL_PROJECT } from "../lib/presets";
import {
  createProjectShareUrl,
  createSocialShareLinks,
} from "../lib/share-links";

describe("portable social share links", () => {
  it("embeds the current project layers instead of a device-local project ID", () => {
    const state = createEditorState(INITIAL_PROJECT);
    const project = {
      ...INITIAL_PROJECT,
      id: "project-local-only",
      name: "A shareable feeling",
      elements: [createNewElement("emoji", "🥹", state)],
    };
    const shareUrl = createProjectShareUrl(project, "https://iloveemoji.example");
    const url = new URL(shareUrl);

    expect(url.pathname).toBe("/editor");
    expect(url.searchParams.has("projectId")).toBe(false);
    expect(url.searchParams.get("name")).toBe(project.name);
    expect(url.searchParams.get("layers")).toBe(JSON.stringify(project.elements));
  });

  it("creates direct links for common social platforms with the portable URL", () => {
    const shareUrl = "https://iloveemoji.example/editor?emoji=%F0%9F%A5%B9";
    const links = createSocialShareLinks(shareUrl, "Soft launch");
    const xLink = new URL(links.find((link) => link.id === "x")?.href ?? "");
    const whatsappLink = new URL(links.find((link) => link.id === "whatsapp")?.href ?? "");

    expect(links.map((link) => link.id)).toEqual([
      "whatsapp",
      "telegram",
      "facebook",
      "x",
      "linkedin",
      "reddit",
      "threads",
    ]);
    expect(xLink.searchParams.get("url")).toBe(shareUrl);
    expect(whatsappLink.searchParams.get("text")).toContain(shareUrl);
  });

  it("rejects links that exceed the cross-platform URL limit", () => {
    const oversizedProject = { ...INITIAL_PROJECT, emoji: "😀".repeat(1000) };

    expect(() => createProjectShareUrl(oversizedProject, "https://iloveemoji.example"))
      .toThrow(`reliable social share link`);
  });
});
