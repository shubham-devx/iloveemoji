import type { EmojiProject } from "../types/emoji";
import { CANVAS_PRESETS } from "./editor-state";
import { sanitizeFilename, stripControlChars } from "./security";
import {
  cssEasing,
  getAnimationTracks,
  getMotionPreset,
  resolveAnimationTimeline,
  reverseDirection,
  type AnimationProperties,
} from "./animation-engine";
import type { EditorElement } from "../types/editor";

function escapeXml(value: string): string {
  return stripControlChars(value, true).replace(/[<>&'"]/g, (character) => {
    const entities: Record<string, string> = {
      "<": "&lt;",
      ">": "&gt;",
      "&": "&amp;",
      "'": "&apos;",
      '"': "&quot;",
    };
    return entities[character];
  });
}

export function createEmojiSvg(project: EmojiProject): string {
  const preset = project.canvasPreset && project.canvasPreset in CANVAS_PRESETS ? project.canvasPreset : "square";
  const { width, height } = CANVAS_PRESETS[preset];
  const background = safeColor(project.background);
  const elements = project.elements?.length ? project.elements : [{
    id: "legacy-emoji",
    kind: "emoji",
    content: project.emoji,
    x: width / 2,
    y: height / 2,
    width: Math.min(width, height) * 0.62,
    height: Math.min(width, height) * 0.62,
    rotation: 0,
    opacity: 1,
    scale: 1,
    color: "#8B5CF6",
    shadow: true,
    glow: false,
    blur: 0,
    locked: false,
    visible: true,
    animation: project.animation,
    speed: project.speed,
  } satisfies EditorElement];
  const timelineSpeed = Number.isFinite(project.timelineSpeed) ? Math.min(3, Math.max(0.25, project.timelineSpeed ?? 1)) : 1;
  const renderedElements = elements
    .filter((element) => element.visible)
    .map((element, index) => renderElement(element, index, timelineSpeed));

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <style>
    .motion-track { transform-box: fill-box; transform-origin: center; }
    ${renderedElements.map((element) => element.styles).join("\n")}
  </style>
  <rect width="${width}" height="${height}" fill="${background}"/>
  ${renderedElements.map((element) => element.markup).join("")}
</svg>`;
}

function safeColor(value: string): string {
  return /^#[\da-f]{6}$/i.test(value) ? value : "#DCCBFF";
}

function keyframeValue(property: keyof AnimationProperties, value: number): string {
  switch (property) {
    case "x": return `transform:translateX(${value}px)`;
    case "y": return `transform:translateY(${value}px)`;
    case "rotate": return `transform:rotate(${value}deg)`;
    case "scale": return `transform:scale(${value})`;
    case "opacity": return `opacity:${value}`;
  }
}

function animationKeyframes(name: string, property: keyof AnimationProperties, values: number[]): string {
  const frames = values.map((value, index) => {
    const percentage = values.length === 1 ? 100 : (index / (values.length - 1)) * 100;
    return `${percentage.toFixed(2)}%{${keyframeValue(property, value)}}`;
  }).join("");
  return `@keyframes ${name}{${frames}}`;
}

function renderElement(element: EditorElement, elementIndex: number, timelineSpeed: number): { markup: string; styles: string } {
  const { x, y, width, height } = element;
  const color = safeColor(element.color);
  const speed = Number.isFinite(element.speed) ? Math.min(2, Math.max(0.5, element.speed)) : 1;
  const filter = [
    element.shadow ? "drop-shadow(0 8px 7px #17132955)" : "",
    element.glow ? `drop-shadow(0 0 16px ${color}99)` : "",
    Number.isFinite(element.blur) && element.blur > 0 ? `blur(${Math.min(24, element.blur)}px)` : "",
  ].filter(Boolean).join(" ");
  const opacity = Number.isFinite(element.opacity) ? Math.min(1, Math.max(0, element.opacity)) : 1;
  const rotation = Number.isFinite(element.rotation) ? element.rotation : 0;
  const scale = Number.isFinite(element.scale) ? Math.min(5, Math.max(0.1, element.scale)) : 1;
  const safeX = Number.isFinite(x) ? x : 0;
  const safeY = Number.isFinite(y) ? y : 0;
  const safeWidth = Number.isFinite(width) ? Math.max(1, width) : 1;
  const safeHeight = Number.isFinite(height) ? Math.max(1, height) : 1;
  const style = `opacity:${opacity};${filter ? `filter:${filter};` : ""}`;
  const transform = `translate(${safeX} ${safeY}) rotate(${rotation}) scale(${scale})`;
  const content = escapeXml(element.content);
  let artwork: string;

  if (element.kind === "shape") {
    const fill = color;
    if (element.shape === "circle") {
      artwork = `<circle cx="0" cy="0" r="${Math.min(safeWidth, safeHeight) / 2}" fill="${fill}"/>`;
    } else if (element.shape === "triangle") {
      artwork = `<polygon points="0,${-safeHeight / 2} ${safeWidth / 2},${safeHeight / 2} ${-safeWidth / 2},${safeHeight / 2}" fill="${fill}"/>`;
    } else if (element.shape === "star") {
      const points = Array.from({ length: 10 }, (_, index) => {
        const radius = index % 2 === 0 ? Math.min(safeWidth, safeHeight) / 2 : Math.min(safeWidth, safeHeight) / 4.3;
        const angle = (Math.PI * index) / 5 - Math.PI / 2;
        return `${Math.cos(angle) * radius},${Math.sin(angle) * radius}`;
      }).join(" ");
      artwork = `<polygon points="${points}" fill="${fill}"/>`;
    } else {
      artwork = `<rect x="${-safeWidth / 2}" y="${-safeHeight / 2}" width="${safeWidth}" height="${safeHeight}" rx="16" fill="${fill}"/>`;
    }
  } else if (element.kind === "text") {
    artwork = `<text x="0" y="0" text-anchor="middle" dominant-baseline="middle" font-size="${safeHeight * 0.58}" font-weight="650" font-family="Inter, Arial, sans-serif" fill="${color}">${content}</text>`;
  } else {
    artwork = `<text x="0" y="0" text-anchor="middle" dominant-baseline="middle" font-size="${Math.min(safeWidth, safeHeight) * 0.82}" font-family="Apple Color Emoji, Segoe UI Emoji, Noto Color Emoji, sans-serif">${content}</text>`;
  }

  const tracks = getAnimationTracks(element);
  const spans = resolveAnimationTimeline(tracks, element.animationMode ?? "simultaneous");
  const playbackSpeed = speed * timelineSpeed;
  const styles: string[] = [];
  let animatedArtwork = artwork;
  for (const [trackIndex, span] of spans.entries()) {
    const properties = getMotionPreset(span.track.preset).properties;
    for (const [property, values] of Object.entries(properties) as [keyof AnimationProperties, number[]][]) {
      const safeProperty = property.replace(/[^a-z]/g, "");
      const animationName = `mimo-${elementIndex}-${trackIndex}-${safeProperty}`;
      const rawDirection = span.track.reverse ? reverseDirection(span.track.direction) : span.track.direction;
      const direction = ["normal", "reverse", "alternate", "alternate-reverse"].includes(rawDirection) ? rawDirection : "normal";
      const duration = Math.max(0.01, Math.min(300, span.track.duration / playbackSpeed));
      const delay = Math.max(0, Math.min(300, span.start / playbackSpeed));
      const repeats = span.track.repeatCount === "infinite"
        ? "infinite"
        : String(Math.max(1, Math.min(100, Math.round(Number(span.track.repeatCount) || 1))));
      const rawEasing = cssEasing(span.track.easing);
      const easing = /^(?:linear|ease-in|ease-out|ease-in-out|cubic-bezier\([\d.,\s-]+\))$/.test(rawEasing)
        ? rawEasing
        : "ease-in-out";
      styles.push(animationKeyframes(animationName, property, values));
      animatedArtwork = `<g class="motion-track" style="animation:${animationName} ${duration.toFixed(3)}s ${easing} ${delay.toFixed(3)}s ${repeats} ${direction} both">${animatedArtwork}</g>`;
    }
  }

  return {
    markup: `<g transform="${transform}" style="${style}">${animatedArtwork}</g>`,
    styles: styles.join("\n"),
  };
}

export async function exportEmoji(project: EmojiProject, format: "svg" | "png"): Promise<void> {
  const svg = createEmojiSvg(project);
  const svgBlob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  let blob: Blob = svgBlob;

  if (format === "png") {
    const image = new Image();
    const objectUrl = URL.createObjectURL(svgBlob);
    try {
      await new Promise<void>((resolve, reject) => {
        image.onload = () => resolve();
        image.onerror = () => reject(new Error("Could not render the emoji preview for export."));
        image.src = objectUrl;
      });
      const canvas = document.createElement("canvas");
      canvas.width = 640;
      canvas.height = 640;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Canvas is not available for PNG export.");
      context.drawImage(image, 0, 0);
      blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((result) =>
          result ? resolve(result) : reject(new Error("PNG export failed.")), "image/png");
      });
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }

  const downloadUrl = URL.createObjectURL(blob);
  try {
    const link = document.createElement("a");
    link.href = downloadUrl;
    link.rel = "noopener noreferrer";
    link.download = `${sanitizeFilename(project.name, "emoji")}.${format}`;
    link.click();
  } finally {
    window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
  }
}
