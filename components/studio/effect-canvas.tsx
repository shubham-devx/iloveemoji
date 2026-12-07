"use client";

import { useEffect, useRef } from "react";
import { useMotionValueEvent, type MotionValue } from "motion/react";
import { getAnimationTracks, sampleAnimationTracks } from "@/lib/animation-engine";
import { isParticleEffectType, MAX_TOTAL_PARTICLES } from "@/lib/visual-effects";
import type { EditorElement, VisualEffectConfig, VisualEffectType } from "@/types/editor";

type Particle = {
  elementId: string;
  effect: VisualEffectConfig;
  offsetX: number;
  offsetY: number;
  velocityX: number;
  velocityY: number;
  age: number;
  life: number;
  size: number;
  rotation: number;
  spin: number;
};

type TrailPoint = { x: number; y: number; time: number };

function seededRandom(seedText: string) {
  let seed = 0;
  for (const character of seedText) seed = (seed * 31 + character.charCodeAt(0)) >>> 0;
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function createParticles(elements: EditorElement[]): Particle[] {
  const particles: Particle[] = [];
  for (const element of elements) {
    if (!element.visible) continue;
    for (const effect of element.visualEffects ?? []) {
      if (!isParticleEffectType(effect.type) || effect.type === "motion-trails") continue;
      const count = Math.min(effect.particleCount, MAX_TOTAL_PARTICLES - particles.length);
      if (count <= 0) return particles;
      const random = seededRandom(`${element.id}:${effect.id}:${effect.type}`);
      const direction = effect.direction * Math.PI / 180;
      for (let index = 0; index < count; index += 1) {
        const angle = effect.type === "fireworks"
          ? direction + (random() - 0.5) * Math.PI
          : direction + (random() - 0.5) * (effect.type === "confetti" ? 1.8 : 1.25);
        const baseSpeed = effect.type === "fireworks" ? 92 : effect.type === "confetti" ? 46 : 26;
        const speed = baseSpeed * effect.speed * effect.intensity * (0.45 + random() * 0.8);
        const life = effect.duration * (0.55 + random() * 0.75);
        particles.push({
          elementId: element.id,
          effect,
          offsetX: (random() - 0.5) * element.width * 0.6,
          offsetY: (random() - 0.5) * element.height * 0.55,
          velocityX: Math.cos(angle) * speed,
          velocityY: Math.sin(angle) * speed,
          age: random() * life,
          life,
          size: effect.size * (0.55 + random() * 0.8),
          rotation: random() * Math.PI * 2,
          spin: (random() - 0.5) * 5,
        });
      }
    }
  }
  return particles;
}

function drawStar(context: CanvasRenderingContext2D, x: number, y: number, radius: number, points = 5) {
  context.beginPath();
  for (let index = 0; index < points * 2; index += 1) {
    const angle = (index * Math.PI) / points - Math.PI / 2;
    const size = index % 2 === 0 ? radius : radius * 0.42;
    const px = x + Math.cos(angle) * size;
    const py = y + Math.sin(angle) * size;
    if (index === 0) context.moveTo(px, py);
    else context.lineTo(px, py);
  }
  context.closePath();
}

function wrap(value: number, size: number) {
  return ((value % size) + size) % size;
}

function drawParticle(
  context: CanvasRenderingContext2D,
  particle: Particle,
  element: EditorElement,
  canvasWidth: number,
  canvasHeight: number,
  deltaSeconds: number,
  animate: boolean,
) {
  const { effect } = particle;
  if (animate) particle.age = (particle.age + deltaSeconds) % particle.life;
  const progress = particle.age / particle.life;
  const gravity = effect.type === "fireworks" ? 70 : effect.type === "confetti" ? 42 : effect.type === "smoke" ? -8 : 0;
  const x = wrap(element.x + particle.offsetX + particle.velocityX * particle.age, canvasWidth);
  const y = wrap(element.y + particle.offsetY + particle.velocityY * particle.age + gravity * particle.age ** 2 * 0.5, canvasHeight);
  const alpha = element.opacity * effect.opacity * Math.max(0, 1 - progress) * Math.min(1, effect.intensity);
  const size = particle.size * (effect.type === "smoke" ? 0.75 + progress * 0.8 : 1);
  context.save();
  context.globalAlpha = alpha;
  context.fillStyle = effect.color;
  context.strokeStyle = effect.color;
  context.lineWidth = Math.max(1, size * 0.12);
  context.translate(x, y);
  context.rotate(particle.rotation + particle.spin * particle.age);
  switch (effect.type) {
    case "confetti":
      context.fillRect(-size * 0.45, -size * 0.22, size * 0.9, size * 0.44);
      break;
    case "hearts":
      context.font = `${size}px sans-serif`;
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillText("♥", 0, 0);
      break;
    case "sparkles":
      drawStar(context, 0, 0, size * 0.65, 4);
      context.fill();
      break;
    case "fireworks":
      context.beginPath();
      context.moveTo(-particle.velocityX * 0.08, -particle.velocityY * 0.08);
      context.lineTo(0, 0);
      context.stroke();
      context.beginPath();
      context.arc(0, 0, Math.max(1, size * 0.16), 0, Math.PI * 2);
      context.fill();
      break;
    case "bubbles":
      context.beginPath();
      context.arc(0, 0, size * 0.45, 0, Math.PI * 2);
      context.stroke();
      context.beginPath();
      context.arc(-size * 0.14, -size * 0.14, Math.max(1, size * 0.08), 0, Math.PI * 2);
      context.fill();
      break;
    case "stars":
      drawStar(context, 0, 0, size * 0.55);
      context.fill();
      break;
    case "smoke":
      context.filter = `blur(${Math.max(1, size * 0.08)}px)`;
      context.beginPath();
      context.arc(0, 0, size * 0.55, 0, Math.PI * 2);
      context.fill();
      context.filter = "none";
      break;
    default:
      context.beginPath();
      context.arc(0, 0, Math.max(1, size * 0.18), 0, Math.PI * 2);
      context.fill();
  }
  context.restore();
}

function drawMotionTrails(
  context: CanvasRenderingContext2D,
  elements: EditorElement[],
  trails: Map<string, TrailPoint[]>,
  timelineTime: number,
  now: number,
  animate: boolean,
) {
  for (const element of elements) {
    const effect = element.visualEffects?.find((item) => item.type === "motion-trails");
    if (!effect || !element.visible) continue;
    const frame = sampleAnimationTracks(
      getAnimationTracks(element),
      element.animationMode ?? "simultaneous",
      timelineTime,
      element.speed * effect.speed,
    );
    const points = trails.get(element.id) ?? [];
    if (animate && (!points.length || now - points[points.length - 1].time >= 28)) {
      points.push({ x: element.x + frame.x, y: element.y + frame.y, time: now });
      trails.set(element.id, points);
    }
    const visiblePoints = points.filter((point) => now - point.time < effect.duration * 1000).slice(-16);
    trails.set(element.id, visiblePoints);
    if (!visiblePoints.length && !animate) {
      for (let index = 4; index > 0; index -= 1) {
        const time = Math.max(0, timelineTime - index * 0.035);
        const previous = sampleAnimationTracks(getAnimationTracks(element), element.animationMode ?? "simultaneous", time, element.speed * effect.speed);
        visiblePoints.push({ x: element.x + previous.x, y: element.y + previous.y, time: now - index * 30 });
      }
    }
    for (const [index, point] of visiblePoints.entries()) {
      const age = Math.max(0, now - point.time) / Math.max(1, effect.duration * 1000);
      context.save();
      context.globalAlpha = element.opacity * effect.opacity * effect.intensity * (1 - age) * ((index + 1) / visiblePoints.length) * 0.45;
      context.fillStyle = effect.color;
      context.font = `${Math.max(8, Math.min(effect.size * 3, element.width * 0.55))}px sans-serif`;
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillText(element.kind === "shape" ? "✦" : element.content || "✦", point.x, point.y);
      context.restore();
    }
  }
}

function drawFrame(
  context: CanvasRenderingContext2D,
  elements: EditorElement[],
  particles: Particle[],
  trails: Map<string, TrailPoint[]>,
  width: number,
  height: number,
  deltaSeconds: number,
  now: number,
  timelineTime: number,
  animate: boolean,
) {
  const canvas = context.canvas;
  context.clearRect(0, 0, canvas.width, canvas.height);
  const byId = new Map(elements.map((element) => [element.id, element]));
  for (const particle of particles) {
    const element = byId.get(particle.elementId);
    if (element) drawParticle(context, particle, element, width, height, deltaSeconds, animate);
  }
  drawMotionTrails(context, elements, trails, timelineTime, now, animate);
}

export function EffectCanvas({
  elements,
  width,
  height,
  playing,
  playhead,
  reducedMotion,
}: {
  elements: EditorElement[];
  width: number;
  height: number;
  playing: boolean;
  playhead: MotionValue<number>;
  reducedMotion: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const contextRef = useRef<CanvasRenderingContext2D | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const trailsRef = useRef(new Map<string, TrailPoint[]>());
  const configRef = useRef({ elements, width, height, playing, reducedMotion });
  configRef.current = { elements, width, height, playing, reducedMotion };
  const effectSignature = JSON.stringify([width, height, elements.map((element) => [
    element.id, element.width, element.height, element.visualEffects,
  ])]);
  const staticFrameSignature = JSON.stringify(elements.map((element) => [
    element.id, element.x, element.y, element.width, element.height, element.visible,
    element.opacity, element.content, element.visualEffects, element.animationTracks,
  ]));

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    contextRef.current = context;
    return () => {
      context.clearRect(0, 0, canvas.width, canvas.height);
      contextRef.current = null;
    };
  }, [height, width]);

  useEffect(() => {
    particlesRef.current = createParticles(configRef.current.elements);
    trailsRef.current.clear();
  }, [effectSignature]);

  useEffect(() => {
    const context = contextRef.current;
    if (!context) return;
    if (playing && !reducedMotion) return;
    drawFrame(context, configRef.current.elements, particlesRef.current, trailsRef.current, width, height, 0, 0, playhead.get() / 1000, false);
  }, [effectSignature, height, playhead, playing, reducedMotion, staticFrameSignature, width]);

  useMotionValueEvent(playhead, "change", (time) => {
    const current = configRef.current;
    const context = contextRef.current;
    if (!context || current.playing && !current.reducedMotion) return;
    drawFrame(
      context,
      current.elements,
      particlesRef.current,
      trailsRef.current,
      current.width,
      current.height,
      0,
      performance.now(),
      time / 1000,
      false,
    );
  });

  useEffect(() => {
    if (!playing || reducedMotion) return;
    let frameId = 0;
    let lastFrame = 0;
    const renderFrame = (time: number) => {
      if (time - lastFrame >= 1000 / 30) {
        const context = contextRef.current;
        if (context) {
          drawFrame(
            context,
            configRef.current.elements,
            particlesRef.current,
            trailsRef.current,
            configRef.current.width,
            configRef.current.height,
            lastFrame ? Math.min((time - lastFrame) / 1000, 0.05) : 0,
            time,
            playhead.get() / 1000,
            true,
          );
        }
        lastFrame = time;
      }
      frameId = window.requestAnimationFrame(renderFrame);
    };
    frameId = window.requestAnimationFrame(renderFrame);
    return () => window.cancelAnimationFrame(frameId);
  }, [playhead, playing, reducedMotion]);

  return <canvas ref={canvasRef} className="studio-effect-canvas" width={width} height={height} aria-hidden="true" />;
}
