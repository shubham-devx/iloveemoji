import { describe, expect, it } from "vitest";
import { createEmojiSvg } from "../lib/export";
import { parseProjectFile, ProjectSchemaError } from "../lib/project-schema";
import { isSafeBlobUrl, isSafeId, safeJsonParse, sanitizeFilename, stripControlChars } from "../lib/security";
import { INITIAL_PROJECT } from "../lib/presets";

describe("security hardening", () => {
  it("strips prototype-pollution keys during JSON parsing", () => {
    const parsed = safeJsonParse('{"__proto__":{"polluted":true},"constructor":{"prototype":{"hacked":true}},"safe":"ok"}') as Record<string, unknown>;

    expect(parsed.safe).toBe("ok");
    expect(Object.prototype.hasOwnProperty.call(parsed, "__proto__")).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(parsed, "constructor")).toBe(false);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(({} as Record<string, unknown>).hacked).toBeUndefined();
  });

  it("rejects oversized project files and strips control characters", () => {
    const oversized = "a".repeat(5 * 1024 * 1024 + 10);
    expect(() => parseProjectFile(oversized)).toThrow(ProjectSchemaError);

    const clean = parseProjectFile(JSON.stringify({
      ...INITIAL_PROJECT,
      name: "Test\u0000\u0007Name",
    }));
    expect(clean.name).toBe("TestName");
  });

  it("escapes XML payloads and strips illegal control characters in SVG export", () => {
    const svg = createEmojiSvg({
      ...INITIAL_PROJECT,
      background: "javascript:alert(1)",
      elements: [{
        id: "text-1",
        kind: "text",
        content: "<script>alert(1)</script>\u0000",
        x: 100,
        y: 100,
        width: 200,
        height: 80,
        rotation: 0,
        opacity: 1,
        scale: 1,
        color: "red;background:url(https://evil.example)",
        shadow: false,
        glow: false,
        blur: 0,
        locked: false,
        visible: true,
        animation: "bounce",
        speed: 1,
      }],
    });

    expect(svg).not.toContain("<script>");
    expect(svg).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(svg).not.toContain("javascript:");
    expect(svg).not.toContain("evil.example");
    expect(svg).not.toContain("\u0000");
  });

  it("sanitizes filenames, blob URLs, and identifiers", () => {
    expect(sanitizeFilename("../../../etc/passwd", "emoji")).toBe("etc-passwd");
    expect(sanitizeFilename("...", "emoji")).toBe("emoji");
    expect(stripControlChars("hello\u0000world", false)).toBe("helloworld");

    expect(isSafeBlobUrl("blob:https://mimo.app/1234")).toBe(true);
    expect(isSafeBlobUrl("blob:http://127.0.0.1:3000/abc")).toBe(true);
    expect(isSafeBlobUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeBlobUrl("data:text/html,<script>alert(1)</script>")).toBe(false);

    expect(isSafeId("project-123")).toBe(true);
    expect(isSafeId("")).toBe(false);
    expect(isSafeId("bad\u0000id")).toBe(false);
    expect(isSafeId("x".repeat(129))).toBe(false);
  });
});
