import { describe, expect, it } from "vitest";
import { createEditorState, createNewElement, editorReducer } from "../lib/editor-state";
import { INITIAL_PROJECT } from "../lib/presets";

describe("editor state", () => {
  it("adds layers and restores them through undo and redo", () => {
    const initial = createEditorState({ ...INITIAL_PROJECT });
    const textLayer = createNewElement("text", "Hello", initial);
    const added = editorReducer(initial, { type: "add-element", element: textLayer });

    expect(added.elements).toHaveLength(2);
    expect(added.selectedIds).toEqual([textLayer.id]);
    expect(editorReducer(added, { type: "undo" }).elements).toHaveLength(1);
    expect(editorReducer(editorReducer(added, { type: "undo" }), { type: "redo" }).elements).toHaveLength(2);
  });

  it("prevents editing and deleting locked layers", () => {
    const initial = createEditorState({ ...INITIAL_PROJECT });
    const id = initial.selectedIds[0];
    const locked = editorReducer(initial, { type: "patch-element", id, patch: { locked: true } });

    expect(editorReducer(locked, { type: "patch-element", id, patch: { x: 20 } })).toBe(locked);
    expect(editorReducer(locked, { type: "delete-selected" }).elements).toHaveLength(1);
  });

  it("aligns multiple selected layers to their shared center", () => {
    const initial = createEditorState({ ...INITIAL_PROJECT, emoji: "😀 🎉 🥳" });
    const selected = initial.elements.reduce(
      (state, element, index) => editorReducer(state, { type: "select", id: element.id, additive: index > 0 }),
      initial,
    );
    const aligned = editorReducer(selected, { type: "align", axis: "x", alignment: "center" });

    expect(aligned.elements.map((element) => element.x)).toEqual([320, 320, 320]);
    expect(editorReducer(aligned, { type: "undo" }).elements.map((element) => element.x)).not.toEqual([320, 320, 320]);
  });

  it("records a drag as one undoable gesture", () => {
    const initial = createEditorState({ ...INITIAL_PROJECT });
    const id = initial.selectedIds[0];
    const originalX = initial.elements[0].x;
    const positions = { [id]: { x: originalX, y: initial.elements[0].y } };
    const dragging = editorReducer(initial, { type: "begin-gesture" });
    const moved = editorReducer(dragging, { type: "move-selection", positions, dx: 36, dy: -12 });
    const committed = editorReducer(moved, { type: "end-gesture" });

    expect(committed.elements[0].x).toBe(originalX + 36);
    expect(editorReducer(committed, { type: "undo" }).elements[0].x).toBe(originalX);
  });
});
