import { describe, expect, it } from "vitest";
import {
  createAnimationTrack,
  isAnimationTrack,
  resolveAnimationTimeline,
  sampleAnimationTracks,
} from "../lib/animation-engine";
import { createEmojiSvg } from "../lib/export";
import { createEditorState, createNewElement, editorReducer } from "../lib/editor-state";
import { INITIAL_PROJECT } from "../lib/presets";

describe("animation engine", () => {
  it("samples delayed entry effects from elapsed time", () => {
    const fade = createAnimationTrack("fade-in", {
      duration: 1,
      delay: 1,
      repeatCount: 1,
      easing: "linear",
    });

    expect(sampleAnimationTracks([fade], "simultaneous", 0).opacity).toBe(0);
    expect(sampleAnimationTracks([fade], "simultaneous", 1.5).opacity).toBeCloseTo(0.5);
    expect(sampleAnimationTracks([fade], "simultaneous", 2).opacity).toBe(1);
  });

  it("composes simultaneous tracks without transform conflicts", () => {
    const zoom = createAnimationTrack("zoom-in", { duration: 1, repeatCount: 1, easing: "linear" });
    const slide = createAnimationTrack("slide-in", { duration: 1, repeatCount: 1, easing: "linear" });
    const frame = sampleAnimationTracks([zoom, slide], "simultaneous", 0.5);

    expect(frame.scale).toBeCloseTo(0.6);
    expect(frame.opacity).toBeCloseTo(0.25);
    expect(frame.x).toBeCloseTo(-50);
  });

  it("starts sequential tracks after the preceding track finishes", () => {
    const fade = createAnimationTrack("fade-in", { duration: 1, repeatCount: 1, easing: "linear" });
    const slide = createAnimationTrack("slide-out", { duration: 1, repeatCount: 1, easing: "linear" });
    const timeline = resolveAnimationTimeline([fade, slide], "sequential");
    const beforeSlide = sampleAnimationTracks([fade, slide], "sequential", 0.5);
    const duringSlide = sampleAnimationTracks([fade, slide], "sequential", 1.5);

    expect(timeline.map(({ start }) => start)).toEqual([0, 1]);
    expect(beforeSlide.x).toBe(0);
    expect(duringSlide.opacity).toBeCloseTo(0.5);
    expect(duringSlide.x).toBeCloseTo(50);
  });

  it("supports alternate playback and validates persisted tracks", () => {
    const pulse = createAnimationTrack("pulse", {
      duration: 1,
      repeatCount: 2,
      direction: "alternate",
      easing: "linear",
    });

    expect(sampleAnimationTracks([pulse], "simultaneous", 1.5).scale).toBeCloseTo(1.08);
    expect(sampleAnimationTracks([pulse], "simultaneous", 2).scale).toBe(1);
    expect(isAnimationTrack(pulse)).toBe(true);
    expect(isAnimationTrack({ ...pulse, duration: 0 })).toBe(false);
  });

  it("keeps animation track edits undoable and writes SVG timing", () => {
    const state = createEditorState({ ...INITIAL_PROJECT });
    const id = state.selectedIds[0];
    const track = createAnimationTrack("fade-in", { duration: 0.5, delay: 0.25, repeatCount: 2 });
    const changed = editorReducer(state, { type: "patch-selected", patch: { animationTracks: [track] } });
    const restored = editorReducer(changed, { type: "undo" });
    const project = {
      ...INITIAL_PROJECT,
      elements: [{ ...createNewElement("emoji", "✨", state), animationTracks: [track] }],
    };
    const svg = createEmojiSvg(project);

    expect(changed.elements.find((element) => element.id === id)?.animationTracks).toEqual([track]);
    expect(restored.elements.find((element) => element.id === id)?.animationTracks).not.toEqual([track]);
    expect(svg).toContain("@keyframes mimo-0-0-opacity");
    expect(svg).toContain("0.500s ease-in-out 0.250s 2 normal both");
  });
});
