import type { EmojiProject } from "../types/emoji";
import type {
  CanvasDimensions,
  CanvasPreset,
  EditorElement,
  EditorElementUpdate,
  EditorElementKind,
  ShapeKind,
} from "../types/editor";
import { createAnimationTrack, getAnimationTracks, legacyAnimationForPreset } from "./animation-engine";
import { isVisualEffect, MAX_VISUAL_EFFECTS } from "./visual-effects";

export const CANVAS_PRESETS: Record<CanvasPreset, CanvasDimensions> = {
  square: { width: 640, height: 640, label: "Square" },
  portrait: { width: 640, height: 800, label: "Portrait" },
  landscape: { width: 960, height: 540, label: "Landscape" },
  fullscreen: { width: 1280, height: 720, label: "Full-screen" },
};

type EditorDocument = {
  project: EmojiProject;
  elements: EditorElement[];
  canvasPreset: CanvasPreset;
  selectedIds: string[];
};

export type EditorState = EditorDocument & {
  past: EditorDocument[];
  future: EditorDocument[];
  clipboard: EditorElement[];
  gestureStart: EditorDocument | null;
};

export type EditorAction =
  | { type: "select"; id: string | null; additive?: boolean }
  | { type: "add-element"; element: EditorElement }
  | { type: "patch-selected"; patch: EditorElementUpdate }
  | { type: "patch-element"; id: string; patch: EditorElementUpdate }
  | { type: "patch-project"; patch: Partial<Pick<EmojiProject, "name" | "background" | "animation" | "speed" | "timelineDuration" | "timelineSpeed">> }
  | { type: "set-preset"; preset: CanvasPreset }
  | { type: "delete-selected" }
  | { type: "duplicate-selected" }
  | { type: "copy-selected" }
  | { type: "paste" }
  | { type: "reorder"; direction: "forward" | "backward" | "front" | "back" }
  | { type: "align"; axis: "x" | "y"; alignment: "start" | "center" | "end" }
  | { type: "distribute"; axis: "x" | "y" }
  | { type: "begin-gesture" }
  | { type: "move-selection"; positions: Record<string, { x: number; y: number }>; dx: number; dy: number }
  | { type: "end-gesture" }
  | { type: "load-project"; project: EmojiProject }
  | { type: "set-project-id"; id: string }
  | { type: "undo" }
  | { type: "redo" };

function makeId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `layer-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function createElement(
  kind: EditorElementKind,
  content: string,
  canvasPreset: CanvasPreset,
  index: number,
  shape?: ShapeKind,
): EditorElement {
  const { width: canvasWidth, height: canvasHeight } = CANVAS_PRESETS[canvasPreset];
  const baseSize = Math.min(canvasWidth, canvasHeight);
  const width = kind === "text" ? canvasWidth * 0.72 : kind === "shape" ? baseSize * 0.28 : baseSize * 0.34;
  const height = kind === "text" ? baseSize * 0.16 : width;
  const offset = ((index % 5) - 2) * baseSize * 0.065;

  return {
    id: makeId(),
    kind,
    content,
    shape,
    x: canvasWidth / 2 + offset,
    y: canvasHeight / 2 + offset,
    width,
    height,
    rotation: 0,
    opacity: 1,
    scale: 1,
    color: "#8B5CF6",
    shadow: false,
    glow: false,
    blur: 0,
    locked: false,
    visible: true,
    animation: "bounce",
    speed: 1,
    animationTracks: [createAnimationTrack("bounce")],
    animationMode: "simultaneous",
    visualEffects: [],
  };
}

function makeDocument(
  project: EmojiProject,
  elements: EditorElement[],
  canvasPreset: CanvasPreset,
  selectedIds: string[],
): EditorDocument {
  const visibleElements = elements.filter((element) => element.visible);
  const emojiElements = visibleElements.filter((element) => element.kind === "emoji" || element.kind === "sticker");
  const firstEmoji = emojiElements[0];
  return {
    project: {
      ...project,
      emoji: emojiElements.map((element) => element.content).join(" "),
      animation: firstEmoji
        ? legacyAnimationForPreset(getAnimationTracks(firstEmoji)[0]?.preset ?? "bounce")
        : project.animation,
      speed: firstEmoji?.speed ?? project.speed,
      timelineDuration: project.timelineDuration ?? 10,
      timelineSpeed: project.timelineSpeed ?? 1,
      elements,
      canvasPreset,
    },
    elements,
    canvasPreset,
    selectedIds: selectedIds.filter((id) => elements.some((element) => element.id === id)),
  };
}

function snapshot(state: EditorState): EditorDocument {
  return {
    project: { ...state.project },
    elements: state.elements.map((element) => ({
      ...element,
      animationTracks: element.animationTracks?.map((track) => ({ ...track })),
      visualEffects: element.visualEffects?.map((effect) => ({ ...effect })),
    })),
    canvasPreset: state.canvasPreset,
    selectedIds: [...state.selectedIds],
  };
}

function makeState(state: EditorState, document: EditorDocument): EditorState {
  return {
    ...state,
    ...makeDocument(document.project, document.elements, document.canvasPreset, document.selectedIds),
  };
}

function commit(state: EditorState, document: EditorDocument): EditorState {
  return {
    ...makeState(state, document),
    past: [...state.past, snapshot(state)].slice(-100),
    future: [],
    gestureStart: null,
  };
}

function changeDocument(state: EditorState, document: EditorDocument): EditorState {
  return state.gestureStart
    ? { ...makeState(state, document), gestureStart: state.gestureStart }
    : commit(state, document);
}

function updateElements(
  state: EditorState,
  update: (element: EditorElement) => EditorElement,
  selectedIds = state.selectedIds,
): EditorDocument {
  return makeDocument(
    state.project,
    state.elements.map((element) => selectedIds.includes(element.id) ? update(element) : element),
    state.canvasPreset,
    state.selectedIds,
  );
}

function cloneElements(elements: EditorElement[], offset = 0): EditorElement[] {
  return elements.map((element) => ({
    ...element,
    id: makeId(),
    x: element.x + offset,
    y: element.y + offset,
    animationTracks: element.animationTracks?.map((track) => ({ ...track, id: makeId() })),
    visualEffects: element.visualEffects?.map((effect) => ({ ...effect, id: makeId() })),
  }));
}

export function createEditorState(project: EmojiProject): EditorState {
  const canvasPreset = project.canvasPreset ?? "square";
  const seededElements = project.elements?.length
    ? project.elements.map((element) => ({
        ...element,
        animationTracks: getAnimationTracks(element),
        animationMode: element.animationMode ?? "simultaneous",
        visualEffects: element.visualEffects?.filter(isVisualEffect).slice(0, MAX_VISUAL_EFFECTS) ?? [],
      }))
    : project.emoji.trim().split(/\s+/).filter(Boolean).map((emoji, index) => {
        const element = createElement("emoji", emoji, canvasPreset, index);
        const count = project.emoji.trim().split(/\s+/).filter(Boolean).length;
        const spacing = Math.min(CANVAS_PRESETS[canvasPreset].width * 0.19, 110);
        return {
          ...element,
          id: `initial-emoji-${index}`,
          x: CANVAS_PRESETS[canvasPreset].width / 2 + (index - (count - 1) / 2) * spacing,
          y: CANVAS_PRESETS[canvasPreset].height / 2,
          width: Math.min(element.width, count > 1 ? spacing * 1.35 : element.width),
          height: Math.min(element.height, count > 1 ? spacing * 1.35 : element.height),
          animation: project.animation,
          speed: project.speed,
        };
      });
  const document = makeDocument({
    ...project,
    timelineDuration: project.timelineDuration ?? 10,
    timelineSpeed: project.timelineSpeed ?? 1,
  }, seededElements, canvasPreset, seededElements[0] ? [seededElements[0].id] : []);
  return { ...document, past: [], future: [], clipboard: [], gestureStart: null };
}

export function createNewElement(
  kind: EditorElementKind,
  content: string,
  state: EditorState,
  shape?: ShapeKind,
): EditorElement {
  return createElement(kind, content, state.canvasPreset, state.elements.length, shape);
}

function alignElements(
  state: EditorState,
  axis: "x" | "y",
  alignment: "start" | "center" | "end",
): EditorState {
  const selected = state.elements.filter((element) => state.selectedIds.includes(element.id) && !element.locked);
  if (!selected.length) return state;
  const horizontal = axis === "x";
  const canvasSize = horizontal
    ? CANVAS_PRESETS[state.canvasPreset].width
    : CANVAS_PRESETS[state.canvasPreset].height;
  const starts = selected.map((element) => element[axis] - (horizontal ? element.width : element.height) / 2);
  const ends = selected.map((element) => element[axis] + (horizontal ? element.width : element.height) / 2);
  const boundStart = selected.length === 1 ? 0 : Math.min(...starts);
  const boundEnd = selected.length === 1 ? canvasSize : Math.max(...ends);
  const edge = alignment === "start"
    ? boundStart
    : alignment === "end"
      ? boundEnd
      : (boundStart + boundEnd) / 2;
  const selectedIds = selected.map((element) => element.id);
  const document = updateElements(state, (element) => {
    const size = horizontal ? element.width : element.height;
    const value = alignment === "start"
      ? edge + size / 2
      : alignment === "end"
        ? edge - size / 2
        : edge;
    return { ...element, [axis]: value };
  }, selectedIds);
  return commit(state, document);
}

function distributeElements(state: EditorState, axis: "x" | "y"): EditorState {
  const selected = state.elements
    .filter((element) => state.selectedIds.includes(element.id) && !element.locked)
    .sort((a, b) => a[axis] - b[axis]);
  if (selected.length < 3) return state;
  const first = selected[0][axis];
  const last = selected[selected.length - 1][axis];
  const interval = (last - first) / (selected.length - 1);
  const positions = new Map(selected.map((element, index) => [element.id, first + interval * index]));
  const document = updateElements(
    state,
    (element) => ({ ...element, [axis]: positions.get(element.id) ?? element[axis] }),
    selected.map((element) => element.id),
  );
  return commit(state, document);
}

function reorderElements(state: EditorState, direction: "forward" | "backward" | "front" | "back"): EditorState {
  const reorderIds = state.elements
    .filter((element) => state.selectedIds.includes(element.id) && !element.locked)
    .map((element) => element.id);
  if (!reorderIds.length) return state;
  const elements = [...state.elements];
  const selected = new Set(reorderIds);
  if (direction === "front" || direction === "back") {
    const picked = elements.filter((element) => selected.has(element.id));
    const rest = elements.filter((element) => !selected.has(element.id));
    return commit(state, makeDocument(
      state.project,
      direction === "front" ? [...rest, ...picked] : [...picked, ...rest],
      state.canvasPreset,
      reorderIds,
    ));
  }
  const indexes = elements.map((element, index) => selected.has(element.id) ? index : -1).filter((index) => index >= 0);
  const orderedIndexes = direction === "forward" ? indexes.reverse() : indexes;
  for (const index of orderedIndexes) {
    const target = direction === "forward" ? index + 1 : index - 1;
    if (target < 0 || target >= elements.length || selected.has(elements[target].id)) continue;
    [elements[index], elements[target]] = [elements[target], elements[index]];
  }
  return commit(state, makeDocument(state.project, elements, state.canvasPreset, state.selectedIds));
}

export function editorReducer(state: EditorState, action: EditorAction): EditorState {
  switch (action.type) {
    case "select": {
      if (!action.id) return { ...state, selectedIds: [] };
      const selectedIds = action.additive
        ? state.selectedIds.includes(action.id)
          ? state.selectedIds.filter((id) => id !== action.id)
          : [...state.selectedIds, action.id]
        : state.selectedIds.includes(action.id) ? state.selectedIds : [action.id];
      return { ...state, selectedIds };
    }
    case "add-element":
      return commit(state, makeDocument(state.project, [...state.elements, action.element], state.canvasPreset, [action.element.id]));
    case "patch-selected": {
      const editableIds = state.selectedIds.filter((id) =>
        state.elements.some((element) => element.id === id && !element.locked),
      );
      return editableIds.length
        ? changeDocument(state, updateElements(state, (element) => ({ ...element, ...action.patch }), editableIds))
        : state;
    }
    case "patch-element":
      return state.elements.some((element) =>
        element.id === action.id && (!element.locked || "locked" in action.patch || "visible" in action.patch),
      )
        ? commit(state, updateElements(state, (element) => ({ ...element, ...action.patch }), [action.id]))
        : state;
    case "patch-project":
      return changeDocument(state, makeDocument({ ...state.project, ...action.patch }, state.elements, state.canvasPreset, state.selectedIds));
    case "set-preset":
      return commit(state, makeDocument(state.project, state.elements, action.preset, state.selectedIds));
    case "delete-selected":
      return state.selectedIds.some((id) => state.elements.some((element) => element.id === id && !element.locked))
        ? commit(state, makeDocument(
            state.project,
            state.elements.filter((element) => !state.selectedIds.includes(element.id) || element.locked),
            state.canvasPreset,
            state.selectedIds.filter((id) => state.elements.some((element) => element.id === id && element.locked)),
          ))
        : state;
    case "duplicate-selected": {
      const copies = cloneElements(state.elements.filter((element) => state.selectedIds.includes(element.id) && !element.locked), 24);
      return copies.length
        ? commit(state, makeDocument(state.project, [...state.elements, ...copies], state.canvasPreset, copies.map((element) => element.id)))
        : state;
    }
    case "copy-selected":
      return {
        ...state,
        clipboard: state.elements
          .filter((element) => state.selectedIds.includes(element.id))
          .map((element) => ({ ...element })),
      };
    case "paste": {
      const copies = cloneElements(state.clipboard, 24);
      return copies.length
        ? commit(state, makeDocument(state.project, [...state.elements, ...copies], state.canvasPreset, copies.map((element) => element.id)))
        : state;
    }
    case "reorder":
      return reorderElements(state, action.direction);
    case "align":
      return alignElements(state, action.axis, action.alignment);
    case "distribute":
      return distributeElements(state, action.axis);
    case "begin-gesture":
      return state.gestureStart ? state : { ...state, gestureStart: snapshot(state) };
    case "move-selection":
      return {
        ...makeState(state, makeDocument(
          state.project,
          state.elements.map((element) => {
            const start = action.positions[element.id];
            return start && !element.locked ? { ...element, x: start.x + action.dx, y: start.y + action.dy } : element;
          }),
          state.canvasPreset,
          state.selectedIds,
        )),
        gestureStart: state.gestureStart,
      };
    case "end-gesture":
      if (!state.gestureStart) return state;
      return JSON.stringify(state.gestureStart.project) === JSON.stringify(state.project)
        ? { ...state, gestureStart: null }
        : { ...state, past: [...state.past, state.gestureStart].slice(-100), future: [], gestureStart: null };
    case "load-project": {
      const nextState = createEditorState(action.project);
      return {
        ...nextState,
        past: [...state.past, snapshot(state)].slice(-100),
        future: [],
        clipboard: state.clipboard,
      };
    }
    case "set-project-id":
      return { ...state, project: { ...state.project, id: action.id } };
    case "undo": {
      if (!state.past.length) return state;
      const previous = state.past[state.past.length - 1];
      return {
        ...makeState(state, previous),
        past: state.past.slice(0, -1),
        future: [snapshot(state), ...state.future],
        gestureStart: null,
      };
    }
    case "redo": {
      if (!state.future.length) return state;
      const next = state.future[0];
      return {
        ...makeState(state, next),
        past: [...state.past, snapshot(state)].slice(-100),
        future: state.future.slice(1),
        gestureStart: null,
      };
    }
  }
}
