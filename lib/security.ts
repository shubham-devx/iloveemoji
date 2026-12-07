const FORBIDDEN_JSON_KEYS = new Set(["__proto__", "constructor", "prototype"]);

export function safeJsonParse(text: string): unknown {
  return JSON.parse(text, (key, value) => (FORBIDDEN_JSON_KEYS.has(key) ? undefined : value));
}

export function stripControlChars(value: string, preserveNewlines = true): string {
  return preserveNewlines
    ? value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    : value.replace(/[\u0000-\u001F\u007F]/g, "");
}

export function sanitizeText(value: string, maxLength: number, preserveNewlines = false): string {
  return stripControlChars(value, preserveNewlines).slice(0, maxLength);
}

export function sanitizeFilename(name: string, fallback = "emoji"): string {
  const cleaned = stripControlChars(name, false)
    .trim()
    .replace(/[^a-z0-9-_]+/gi, "-")
    .replace(/^[.-]+|[.-]+$/g, "")
    .slice(0, 64);
  return cleaned || fallback;
}

export function isSafeBlobUrl(url: unknown): url is string {
  return typeof url === "string" && /^blob:(?:https?:\/\/|null)/i.test(url);
}

export function isSafeId(id: unknown): id is string {
  return typeof id === "string" && id.length > 0 && id.length <= 128 && !/[\u0000-\u001F\u007F]/.test(id);
}
