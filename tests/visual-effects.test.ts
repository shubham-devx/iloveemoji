import { describe, expect, it } from "vitest";
import { createEditorState, editorReducer } from "../lib/editor-state";
import { createVisualEffect, isVisualEffect, MAX_PARTICLE_COUNT, VISUAL_EFFECTS } from "../lib/visual-effects";
import { INITIAL_PROJECT } from "../lib/presets";

describe("visual effects", () => {
  it("defines unique effects and creates valid bounded configurations", () => {
    const effect = createVisualEffect("fireworks");

    expect(new Set(VISUAL_EFFECTS.map(({ id }) => id)).size).toBe(VISUAL_EFFECTS.length);
    expect(effect.particleCount).toBeLessThanOrEqual(MAX_PARTICLE_COUNT);
    expect(isVisualEffect(effect)).toBe(true);
    expect(isVisualEffect({ ...effect, opacity: 1.1 })).toBe(false);
    expect(isVisualEffect({ ...effect, type: "unknown" })).toBe(false);
  });

  it("keeps effect edits undoable and gives duplicated effects independent ids", () => {
    const state = createEditorState({ ...INITIAL_PROJECT });
    const original = createVisualEffect("sparkles");
    const changed = editorReducer(state, { type: "patch-selected", patch: { visualEffects: [original] } });
    const duplicate = editorReducer(changed, { type: "duplicate-selected" });
    const copy = duplicate.elements.find((element) => element.id !== state.selectedIds[0]);
    const restored = editorReducer(changed, { type: "undo" });

    expect(changed.elements.find((element) => element.id === state.selectedIds[0])?.visualEffects).toEqual([original]);
    expect(copy?.visualEffects?.[0].id).not.toBe(original.id);
    expect(restored.elements.find((element) => element.id === state.selectedIds[0])?.visualEffects).toEqual([]);
  });
});
