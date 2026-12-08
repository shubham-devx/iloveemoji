"use client";

import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import type { CSSProperties, PointerEvent as ReactPointerEvent, ReactNode } from "react";
import { AnimatePresence, motion, MotionConfig, useAnimationFrame, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import Link from "next/link";
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignHorizontalDistributeCenter,
  AlignLeft,
  AlignRight,
  AlignVerticalDistributeCenter,
  ArrowLeft,
  ArrowDown,
  ArrowDownToLine,
  ArrowUp,
  ArrowUpToLine,
  Check,
  ChevronDown,
  Circle,
  CircleHelp,
  Clock3,
  Copy,
  ClipboardPaste,
  CopyPlus,
  Download,
  Eye,
  EyeOff,
  FolderOpen,
  Heart,
  Image,
  Layers3,
  LockKeyhole,
  LockKeyholeOpen,
  Maximize2,
  Minus,
  Paintbrush,
  Pause,
  Play,
  Plus,
  Redo2,
  Search,
  Share2,
  Shapes,
  Sparkles,
  Square,
  Star,
  Triangle,
  Trash2,
  Type,
  Undo2,
  WandSparkles,
  X,
} from "lucide-react";
import { ANIMATION_PRESETS, BACKGROUNDS, EMOJI_CATEGORIES, INITIAL_PROJECT } from "@/lib/presets";
import {
  createAnimationTrack,
  DEFAULT_TIMELINE_DURATION,
  getAnimationTracks,
  getMotionPreset,
  isMotionPresetId,
  MAX_ANIMATION_TRACKS,
  MOTION_PRESETS,
  resolveAnimationTimeline,
} from "@/lib/animation-engine";
import {
  createVisualEffect,
  getVisualEffect,
  MAX_VISUAL_EFFECTS,
  VISUAL_EFFECTS,
} from "@/lib/visual-effects";
import { CANVAS_PRESETS, createEditorState, createNewElement, editorReducer, type EditorAction } from "@/lib/editor-state";
import { exportEmoji } from "@/lib/export";
import { savedProjectHref } from "@/lib/links";
import { isProjectElement, MAX_PROJECT_ELEMENTS, MAX_PROJECT_FILE_BYTES } from "@/lib/project-schema";
import { isSafeId, safeJsonParse, sanitizeFilename, sanitizeText } from "@/lib/security";
import { createProjectShareUrl } from "@/lib/share-links";
import { exportProjectJson, importProjectJson } from "@/lib/storage";
import { useProjects } from "@/hooks/use-projects";
import { usePreferences } from "@/hooks/use-preferences";
import type { EmojiProject } from "@/types/emoji";
import type { AnimationEasing, AnimationMode, AnimationTrack, CanvasPreset, EditorElement, EditorElementKind, MotionPresetId, ShapeKind, VisualEffectConfig, VisualEffectType } from "@/types/editor";
import { AnimatedLayerMotion } from "./animated-layer-motion";
import { EffectCanvas } from "./effect-canvas";
import { ShareDialog } from "./share-dialog";

type AssetTab = "emoji" | "stickers" | "text" | "shapes" | "effects" | "backgrounds";
type InspectorSection = "transform" | "color" | "effects" | "animation" | "arrange";
type DragState = {
  pointerId: number;
  startX: number;
  startY: number;
  scale: number;
  positions: Record<string, { x: number; y: number }>;
};

const CATEGORY_NAMES = Object.keys(EMOJI_CATEGORIES) as (keyof typeof EMOJI_CATEGORIES)[];
const STICKERS = ["✨", "💫", "⭐", "🌟", "💖", "🔥", "🦋", "🎀", "💥", "🌈", "☁️", "⚡", "✦", "♡", "✿", "✸"];
const SHAPES: { kind: ShapeKind; label: string; Icon: typeof Circle }[] = [
  { kind: "circle", label: "Circle", Icon: Circle },
  { kind: "square", label: "Square", Icon: Square },
  { kind: "triangle", label: "Triangle", Icon: Triangle },
  { kind: "star", label: "Star", Icon: Star },
];
const ASSET_TABS: { id: AssetTab; label: string; Icon: typeof Image }[] = [
  { id: "emoji", label: "Emoji", Icon: Sparkles },
  { id: "stickers", label: "Stickers", Icon: Image },
  { id: "text", label: "Text", Icon: Type },
  { id: "shapes", label: "Shapes", Icon: Shapes },
  { id: "effects", label: "Effects", Icon: WandSparkles },
  { id: "backgrounds", label: "Backdrop", Icon: Paintbrush },
];

function parseLayers(value: string | null): EditorElement[] | undefined {
  if (!value || value.length > 200_000) return undefined;
  try {
    const parsed: unknown = safeJsonParse(value);
    if (!Array.isArray(parsed) || parsed.length > MAX_PROJECT_ELEMENTS || !parsed.every(isProjectElement)) {
      return undefined;
    }
    return parsed.map((element) => ({
      ...element,
      content: sanitizeText(element.content, 120, true),
    }));
  } catch {
    return undefined;
  }
}

function safeColor(value: string): string {
  return /^#[\da-f]{6}$/i.test(value) ? value : "#8B5CF6";
}

function colorWithOpacity(color: string, opacity: number): string {
  const alpha = Math.round(Math.min(1, Math.max(0, opacity)) * 255).toString(16).padStart(2, "0");
  return `${safeColor(color)}${alpha}`;
}

function layerName(element: EditorElement): string {
  if (element.kind === "shape") return `${element.shape ?? "shape"} shape`;
  if (element.kind === "text") return element.content.trim().slice(0, 20) || "Text";
  return `${element.kind === "sticker" ? "Sticker" : "Emoji"} ${element.content}`;
}

function NumberControl({
  label,
  value,
  min,
  max,
  step = 1,
  disabled,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  disabled: boolean;
  onChange: (value: number) => void;
}) {
  return (
    <label className="studio-number-control">
      <span>{label}</span>
      <input
        type="number"
        value={Number.isFinite(value) ? Math.round(value * 100) / 100 : 0}
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        onChange={(event) => {
          const next = Number(event.target.value);
          if (Number.isFinite(next)) onChange(Math.min(max, Math.max(min, next)));
        }}
      />
    </label>
  );
}

function InspectorAccordion({
  title,
  badge,
  open,
  onToggle,
  children,
}: {
  title: string;
  badge?: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <section className="inspector-card">
      <button type="button" className="inspector-card-header" onClick={onToggle} aria-expanded={open}>
        <span>{title}</span>
        <span className="flex items-center gap-2">
          {badge && <small className="text-[11px] font-semibold text-violet-300">{badge}</small>}
          <ChevronDown
            size={15}
            className={`text-slate-400 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
          />
        </span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            style={{ overflow: "hidden" }}
          >
            <div className="inspector-card-body">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

export function Studio({ presentation = false }: { presentation?: boolean }) {
  const [state, dispatch] = useReducer(editorReducer, INITIAL_PROJECT, createEditorState);
  const shouldReduceMotion = useReducedMotion();
  const [activeTab, setActiveTab] = useState<AssetTab>("emoji");
  const [activeCategory, setActiveCategory] = useState<keyof typeof EMOJI_CATEGORIES>("Popular");
  const [emojiSearch, setEmojiSearch] = useState("");
  const [textDraft, setTextDraft] = useState("");
  const [showExport, setShowExport] = useState(false);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [isLocalShareOrigin, setIsLocalShareOrigin] = useState(false);
  const [toast, setToast] = useState("");
  const [saveState, setSaveState] = useState<"saved" | "saving" | "unsaved">("unsaved");
  const [hydrated, setHydrated] = useState(false);
  const [recoveryPrompt, setRecoveryPrompt] = useState<{ project: EmojiProject; savedAt: number } | null>(null);
  const [isRestoringRecovery, setIsRestoringRecovery] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [isPlaying, setIsPlaying] = useState(() => !shouldReduceMotion);
  const [selectedTrackId, setSelectedTrackId] = useState<string | null>(null);
  const [presetToAdd, setPresetToAdd] = useState<MotionPresetId>("bounce-in");
  const [selectedEffectId, setSelectedEffectId] = useState<string | null>(null);
  const [openSections, setOpenSections] = useState<Record<InspectorSection, boolean>>({
    transform: true,
    color: true,
    effects: true,
    animation: true,
    arrange: false,
  });
  const [stageSize, setStageSize] = useState({ width: 900, height: 620 });
  const stageRef = useRef<HTMLDivElement>(null);
  const projectImportRef = useRef<HTMLInputElement>(null);
  const timelineSeekRef = useRef<HTMLInputElement>(null);
  const dragRef = useRef<DragState | null>(null);
  const revisionRef = useRef(0);
  const lastAutoSaveAttemptRef = useRef(0);
  const lastRecoveryAttemptRef = useRef(0);
  const saveQueueRef = useRef<Promise<void>>(Promise.resolve());
  const stateRef = useRef(state);
  const persistedProjectIdsRef = useRef(new Set<string>());
  stateRef.current = state;
  const playhead = useMotionValue(0);
  const { storageError, refresh, save, load, recover, dismissRecovery, saveRecovery, createProjectId } = useProjects();
  const [preferences, setPreferences] = usePreferences();

  const canvas = CANVAS_PRESETS[state.canvasPreset];
  const selectedElements = state.elements.filter((element) => state.selectedIds.includes(element.id));
  const activeElement = selectedElements[selectedElements.length - 1] ?? null;
  const selectionLocked = selectedElements.some((element) => element.locked);
  const baseScale = Math.min(
    Math.max(100, stageSize.width - (presentation ? 32 : 80)) / canvas.width,
    Math.max(160, stageSize.height - (presentation ? 32 : 155)) / canvas.height,
    1,
  );
  const renderScale = baseScale * zoom;
  const currentEmojis = useMemo(() => EMOJI_CATEGORIES[activeCategory], [activeCategory]);
  const timelineDuration = state.project.timelineDuration ?? DEFAULT_TIMELINE_DURATION;
  const timelineSpeed = state.project.timelineSpeed ?? 1;
  const activeTracks = activeElement ? getAnimationTracks(activeElement) : [];
  const activeEffects = activeElement?.visualEffects ?? [];
  const activeMode = activeElement?.animationMode ?? "simultaneous";
  const selectedTrack = activeTracks.find((track) => track.id === selectedTrackId) ?? activeTracks[0] ?? null;
  const selectedEffect = activeEffects.find((effect) => effect.id === selectedEffectId) ?? activeEffects[0] ?? null;
  const timelineTimeLabel = useTransform(playhead, (time) => `${(time / 1000).toFixed(2)}s`);
  const timelineMarkerLeft = useTransform(playhead, (time) => `${Math.min(100, (time / (timelineDuration * 1000)) * 100)}%`);
  const filteredEmojis = useMemo(() => {
    const search = emojiSearch.trim().toLocaleLowerCase();
    return search ? currentEmojis.filter((emoji) => emoji.toLocaleLowerCase().includes(search)) : currentEmojis;
  }, [currentEmojis, emojiSearch]);

  function toggleSection(section: InspectorSection) {
    setOpenSections((current) => ({ ...current, [section]: !current[section] }));
  }

  function send(action: EditorAction) {
    if (!["select", "copy-selected", "begin-gesture", "end-gesture"].includes(action.type)) {
      revisionRef.current += 1;
      setSaveState("unsaved");
    }
    dispatch(action);
  }

  const notify = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 2600);
  }, []);

  function addElement(kind: EditorElementKind, content: string, shape?: ShapeKind) {
    send({ type: "add-element", element: createNewElement(kind, content, state, shape) });
  }

  function addAnimationTrack(preset: MotionPresetId) {
    if (!activeElement || !editable || selectedElements.length !== 1 || activeTracks.length >= MAX_ANIMATION_TRACKS) return;
    const track = createAnimationTrack(preset);
    send({
      type: "patch-selected",
      patch: { animationTracks: [...activeTracks, track], animationMode: activeMode },
    });
    setSelectedTrackId(track.id);
    setOpenSections((current) => ({ ...current, animation: true }));
  }

  function updateAnimationTrack(id: string, patch: Partial<Omit<AnimationTrack, "id">>) {
    if (!activeElement || !editable || selectedElements.length !== 1) return;
    send({
      type: "patch-selected",
      patch: {
        animationTracks: activeTracks.map((track) => track.id === id ? { ...track, ...patch } : track),
      },
    });
  }

  function removeAnimationTrack(id: string) {
    if (!activeElement || !editable || selectedElements.length !== 1) return;
    const tracks = activeTracks.filter((track) => track.id !== id);
    send({ type: "patch-selected", patch: { animationTracks: tracks } });
    setSelectedTrackId(tracks[0]?.id ?? null);
  }

  function addVisualEffect(type: VisualEffectType) {
    if (!activeElement || !editable || selectedElements.length !== 1 || activeEffects.length >= MAX_VISUAL_EFFECTS) return;
    const effect = createVisualEffect(type);
    send({ type: "patch-selected", patch: { visualEffects: [...activeEffects, effect] } });
    setSelectedEffectId(effect.id);
    setOpenSections((current) => ({ ...current, effects: true }));
  }

  function updateVisualEffect(id: string, patch: Partial<Omit<VisualEffectConfig, "id" | "type">>) {
    if (!activeElement || !editable || selectedElements.length !== 1) return;
    send({
      type: "patch-selected",
      patch: { visualEffects: activeEffects.map((effect) => effect.id === id ? { ...effect, ...patch } : effect) },
    });
  }

  function removeVisualEffect(id: string) {
    if (!activeElement || !editable || selectedElements.length !== 1) return;
    const effects = activeEffects.filter((effect) => effect.id !== id);
    send({ type: "patch-selected", patch: { visualEffects: effects } });
    setSelectedEffectId(effects[0]?.id ?? null);
  }

  const markProjectRecent = useCallback((id: string) => {
    setPreferences((current) => ({
      ...current,
      recentProjectIds: [id, ...current.recentProjectIds.filter((projectId) => projectId !== id)].slice(0, 30),
    }));
  }, [setPreferences]);

  const persistProject = useCallback(async (snapshot: EmojiProject, revision: number, announce: boolean) => {
    const write = async () => {
      const id = snapshot.id === "untitled" ? createProjectId() : snapshot.id;
      const projectToSave: EmojiProject = {
        ...snapshot,
        id,
        name: snapshot.name.trim() || "Untitled emoji",
        updatedAt: Date.now(),
      };
      setSaveState("saving");
      try {
        await save(projectToSave);
        if (!persistedProjectIdsRef.current.has(id)) {
          persistedProjectIdsRef.current.add(id);
          try {
            window.history.replaceState(window.history.state, "", savedProjectHref(id));
          } catch (error) {
            notify(error instanceof Error ? `Project saved, but its URL could not be updated: ${error.message}` : "Project saved, but its URL could not be updated.");
          }
        }
        if (stateRef.current.project.id === "untitled" && snapshot.id === "untitled") {
          dispatch({ type: "set-project-id", id });
          void dismissRecovery("untitled").catch((error: unknown) => notify(error instanceof Error ? error.message : "Could not clear the recovery draft."));
        }
        markProjectRecent(id);
        setSaveState(revisionRef.current === revision ? "saved" : "unsaved");
        if (announce) notify("Project saved to this device");
      } catch (error) {
        setSaveState("unsaved");
        notify(error instanceof Error ? error.message : "Could not save project");
      }
    };

    const queuedWrite = saveQueueRef.current.then(write, write);
    saveQueueRef.current = queuedWrite.then(() => undefined, () => undefined);
    await queuedWrite;
  }, [createProjectId, dismissRecovery, markProjectRecent, notify, save]);

  const saveCurrent = useCallback(async () => {
    lastAutoSaveAttemptRef.current = revisionRef.current;
    await persistProject(stateRef.current.project, revisionRef.current, true);
  }, [persistProject]);

  useEffect(() => {
    let disposed = false;
    async function hydrateEditor() {
      const params = new URLSearchParams(window.location.search);
      const projectId = presentation ? null : params.get("projectId");
      if (projectId) {
        try {
          if (!isSafeId(projectId)) throw new Error("Invalid project identifier.");
          const project = await load(projectId);
          if (!project) throw new Error("This project is not available in local storage.");
          if (disposed) return;
          dispatch({ type: "load-project", project });
          persistedProjectIdsRef.current.add(project.id);
          setSaveState("saved");
          markProjectRecent(project.id);
          const recovery = await recover(project.id);
          if (!disposed && recovery && recovery.savedAt > project.updatedAt) {
            setRecoveryPrompt({ project: recovery.project, savedAt: recovery.savedAt });
          }
        } catch (error) {
          if (!disposed) notify(error instanceof Error ? error.message : "Could not load this project.");
        }
        if (!disposed) setHydrated(true);
        return;
      }

      const layers = parseLayers(params.get("layers"));
      const emoji = params.get("emoji");
      if (emoji || layers) {
        const requestedPreset = params.get("preset") as CanvasPreset | null;
        const preset = requestedPreset && requestedPreset in CANVAS_PRESETS ? requestedPreset : "square";
        const animationParam = params.get("animation");
        const animation = ANIMATION_PRESETS.find((item) => item.id === animationParam)?.id ?? INITIAL_PROJECT.animation;
        const speed = Number(params.get("speed"));
        const requestedTimelineDuration = Number(params.get("timeline"));
        const requestedTimelineSpeed = Number(params.get("timelineSpeed"));
        const project: EmojiProject = {
          ...INITIAL_PROJECT,
          id: createProjectId(),
          createdAt: Date.now(),
          updatedAt: Date.now(),
          emoji: emoji ? sanitizeText(emoji, 2000, false) : "",
          background: params.get("background") && /^#[\da-f]{6}$/i.test(params.get("background") ?? "")
            ? params.get("background")!
            : INITIAL_PROJECT.background,
          animation,
          speed: Number.isFinite(speed) && speed >= 0.5 && speed <= 2 ? speed : INITIAL_PROJECT.speed,
          timelineDuration: Number.isFinite(requestedTimelineDuration) && requestedTimelineDuration >= 1 && requestedTimelineDuration <= 60
            ? requestedTimelineDuration
            : DEFAULT_TIMELINE_DURATION,
          timelineSpeed: Number.isFinite(requestedTimelineSpeed) && requestedTimelineSpeed >= 0.25 && requestedTimelineSpeed <= 3
            ? requestedTimelineSpeed
            : 1,
          name: sanitizeText(params.get("name") ?? "", 48, false) || INITIAL_PROJECT.name,
          ...(layers ? { elements: layers } : {}),
          canvasPreset: preset,
        };
        dispatch({ type: "load-project", project });
        revisionRef.current += 1;
        setSaveState("unsaved");
      } else {
        const project = {
          ...INITIAL_PROJECT,
          id: createProjectId(),
          createdAt: Date.now(),
          updatedAt: Date.now(),
        };
        dispatch({ type: "load-project", project });
        if (!presentation) {
          try {
            const recovery = await recover("untitled");
            if (!disposed && recovery) setRecoveryPrompt({ project: recovery.project, savedAt: recovery.savedAt });
          } catch (error) {
            if (!disposed) notify(error instanceof Error ? error.message : "Could not check for a recovery draft.");
          }
        }
      }
      if (!disposed) setHydrated(true);
    }

    void hydrateEditor();
    return () => { disposed = true; };
  }, [createProjectId, load, markProjectRecent, notify, presentation, recover]);

  useEffect(() => {
    if (presentation || !hydrated || recoveryPrompt || saveState !== "unsaved" || revisionRef.current === 0) return;
    const revision = revisionRef.current;
    if (lastAutoSaveAttemptRef.current === revision) return;
    const timer = window.setTimeout(() => {
      if (revisionRef.current === revision) {
        lastAutoSaveAttemptRef.current = revision;
        void persistProject(stateRef.current.project, revision, false);
      }
    }, 850);
    return () => window.clearTimeout(timer);
  }, [hydrated, persistProject, presentation, recoveryPrompt, saveState, state]);

  useEffect(() => {
    if (presentation || !hydrated || recoveryPrompt || saveState !== "unsaved" || revisionRef.current === 0) return;
    const revision = revisionRef.current;
    if (lastRecoveryAttemptRef.current === revision) return;
    const timer = window.setTimeout(() => {
      if (revisionRef.current !== revision) return;
      lastRecoveryAttemptRef.current = revision;
      void saveRecovery({
        ...stateRef.current.project,
        name: stateRef.current.project.name.trim() || "Untitled emoji",
      }).catch((error: unknown) => {
        notify(error instanceof Error ? error.message : "Could not save a recovery copy.");
      });
    }, 6000);
    return () => window.clearTimeout(timer);
  }, [hydrated, notify, presentation, recoveryPrompt, saveRecovery, saveState, state]);

  useEffect(() => {
    if (playhead.get() >= timelineDuration * 1000) playhead.set(0);
  }, [playhead, timelineDuration]);

  useAnimationFrame((_, delta) => {
    if (!isPlaying) return;
    const durationMs = timelineDuration * 1000;
    const next = (playhead.get() + delta * timelineSpeed) % durationMs;
    playhead.set(next);
    if (timelineSeekRef.current) timelineSeekRef.current.value = String(next / 1000);
  });

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => {
      setStageSize({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (presentation) return;
    function handleShortcuts(event: KeyboardEvent) {
      const target = event.target;
      const isEditingText = target instanceof HTMLElement &&
        (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));
      if (isEditingText) return;
      const command = event.metaKey || event.ctrlKey;
      const key = event.key.toLowerCase();
      if (command && key === "z") {
        event.preventDefault();
        send({ type: event.shiftKey ? "redo" : "undo" });
      } else if (command && key === "y") {
        event.preventDefault();
        send({ type: "redo" });
      } else if (command && key === "d") {
        event.preventDefault();
        send({ type: "duplicate-selected" });
      } else if (command && key === "c" && state.selectedIds.length) {
        event.preventDefault();
        dispatch({ type: "copy-selected" });
        notify("Selected layers copied");
      } else if (command && key === "v" && state.clipboard.length) {
        event.preventDefault();
        send({ type: "paste" });
      } else if ((event.key === "Delete" || event.key === "Backspace") && state.selectedIds.length) {
        event.preventDefault();
        send({ type: "delete-selected" });
      } else if (event.key.startsWith("Arrow") && state.selectedIds.length) {
        event.preventDefault();
        const distance = event.shiftKey ? 10 : 1;
        const dx = event.key === "ArrowLeft" ? -distance : event.key === "ArrowRight" ? distance : 0;
        const dy = event.key === "ArrowUp" ? -distance : event.key === "ArrowDown" ? distance : 0;
        const positions = Object.fromEntries(
          state.elements
            .filter((element) => state.selectedIds.includes(element.id))
            .map((element) => [element.id, { x: element.x, y: element.y }]),
        );
        send({ type: "begin-gesture" });
        send({ type: "move-selection", positions, dx, dy });
        send({ type: "end-gesture" });
      }
    }

    window.addEventListener("keydown", handleShortcuts);
    return () => window.removeEventListener("keydown", handleShortcuts);
  }, [notify, presentation, state.clipboard.length, state.elements, state.selectedIds]);

  function chooseEmoji(emoji: string) {
    addElement("emoji", emoji);
    setPreferences((current) => ({
      ...current,
      recentEmoji: [emoji, ...current.recentEmoji.filter((item) => item !== emoji)].slice(0, 24),
    }));
  }

  function toggleFavorite(emoji: string) {
    setPreferences((current) => ({
      ...current,
      favorites: current.favorites.includes(emoji)
        ? current.favorites.filter((item) => item !== emoji)
        : [emoji, ...current.favorites],
    }));
  }

  function openShareDialog() {
    try {
      const url = createProjectShareUrl(stateRef.current.project, window.location.origin);
      setShareUrl(url);
      setIsLocalShareOrigin(["localhost", "127.0.0.1", "::1", "[::1]"].includes(window.location.hostname));
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not create a share link.");
    }
  }

  const closeShareDialog = useCallback(() => setShareUrl(null), []);

  async function handleExport(format: "svg" | "png") {
    try {
      await exportEmoji(state.project, format);
      notify(`${format.toUpperCase()} exported`);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Export failed");
    }
    setShowExport(false);
  }

  function downloadProjectJson() {
    try {
      const url = URL.createObjectURL(exportProjectJson(stateRef.current.project));
      try {
        const link = document.createElement("a");
        link.href = url;
        link.rel = "noopener noreferrer";
        link.download = `${sanitizeFilename(stateRef.current.project.name, "iloveemoji-project")}.json`;
        link.click();
      } finally {
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
      notify("Project JSON exported");
      setShowExport(false);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not export project JSON");
    }
  }

  async function importProjectFile(file: File | undefined) {
    if (!file) return;
    try {
      if (file.size > MAX_PROJECT_FILE_BYTES) {
        throw new Error("Project files must be smaller than 5 MB.");
      }
      if (!window.confirm("Importing a project replaces the current canvas with a new project. Continue?")) return;
      const imported = importProjectJson(await file.text());
      const project: EmojiProject = { ...imported, id: createProjectId(), createdAt: Date.now(), updatedAt: Date.now() };
      dispatch({ type: "load-project", project });
      revisionRef.current += 1;
      setRecoveryPrompt(null);
      setSaveState("unsaved");
      notify("Project imported. Saving locally…");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not import project JSON");
    } finally {
      if (projectImportRef.current) projectImportRef.current.value = "";
    }
  }

  async function restoreRecovery() {
    if (!recoveryPrompt) return;
    setIsRestoringRecovery(true);
    try {
      const recoveryProject = recoveryPrompt.project.id === "untitled"
        ? { ...recoveryPrompt.project, id: createProjectId() }
        : recoveryPrompt.project;
      dispatch({ type: "load-project", project: recoveryProject });
      revisionRef.current += 1;
      setSaveState("unsaved");
      await dismissRecovery(recoveryPrompt.project.id);
      setRecoveryPrompt(null);
      notify("Recovery draft restored");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not restore the recovery draft");
    } finally {
      setIsRestoringRecovery(false);
    }
  }

  async function discardRecovery() {
    if (!recoveryPrompt) return;
    try {
      await dismissRecovery(recoveryPrompt.project.id);
      setRecoveryPrompt(null);
      notify("Recovery draft discarded");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not discard the recovery draft");
    }
  }

  function startDragging(event: ReactPointerEvent<HTMLDivElement>, element: EditorElement) {
    event.stopPropagation();
    const wasSelected = state.selectedIds.includes(element.id);
    const nextSelection = event.shiftKey
      ? wasSelected
        ? state.selectedIds.filter((id) => id !== element.id)
        : [...state.selectedIds, element.id]
      : wasSelected ? state.selectedIds : [element.id];
    send({ type: "select", id: element.id, additive: event.shiftKey });
    if (event.shiftKey && wasSelected || element.locked) return;

    const movable = state.elements.filter((item) => nextSelection.includes(item.id) && !item.locked);
    if (!movable.length) return;
    const positions = Object.fromEntries(movable.map((item) => [item.id, { x: item.x, y: item.y }]));
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      scale: renderScale,
      positions,
    };
    send({ type: "begin-gesture" });
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function continueDragging(event: ReactPointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    send({
      type: "move-selection",
      positions: drag.positions,
      dx: (event.clientX - drag.startX) / drag.scale,
      dy: (event.clientY - drag.startY) / drag.scale,
    });
  }

  function endDragging(event: ReactPointerEvent<HTMLDivElement>) {
    if (dragRef.current?.pointerId !== event.pointerId) return;
    dragRef.current = null;
    send({ type: "end-gesture" });
  }

  const editable = Boolean(activeElement) && !selectionLocked;
  const rangeGestureProps = {
    onPointerDown: () => send({ type: "begin-gesture" }),
    onPointerUp: () => send({ type: "end-gesture" }),
    onPointerCancel: () => send({ type: "end-gesture" }),
  };

  return (
    <MotionConfig reducedMotion="user">
      <main className={`editor-studio${presentation ? ` studio-presentation${hydrated ? " studio-presentation-ready" : ""}` : ""}`}>
        <header className="studio-topbar">
          <div className="flex items-center gap-2.5">
            <Link className="mimo-brand !text-lg" href="/" aria-label="Home" title="Home">
              <span className="mimo-brand-mark !h-8 !w-8 !rounded-lg">
                <Sparkles size={16} />
              </span>
              <span className="hidden xl:inline">
                iloveemoji<span className="mimo-brand-dot">.</span>
              </span>
            </Link>

            <div className="flex items-center gap-1 ml-1">
              <Link className="pill-nav-link !py-1.5 !px-2.5" href="/dashboard" aria-label="Back to workspace" title="Back to workspace">
                <ArrowLeft size={14} />
                <span className="hidden sm:inline">Workspace</span>
              </Link>
              <Link className="pill-nav-link !py-1.5 !px-3 hidden xl:inline-flex" href="/library">
                <Layers3 size={14} /> Library
              </Link>
            </div>
          </div>

          <div className="studio-project-input">
            <span className="hidden sm:inline">PROJECT</span>
            <input
              aria-label="Project name"
              maxLength={48}
              value={state.project.name}
              onChange={(event) => send({ type: "patch-project", patch: { name: event.target.value } })}
            />
          </div>

          <div className="ml-auto flex items-center gap-2">
            <button
              className="studio-icon-btn"
              onClick={() => send({ type: "undo" })}
              disabled={!state.past.length}
              aria-label="Undo (Ctrl+Z)"
              title="Undo · Ctrl/⌘ Z"
            >
              <Undo2 size={16} />
            </button>
            <button
              className="studio-icon-btn"
              onClick={() => send({ type: "redo" })}
              disabled={!state.future.length}
              aria-label="Redo (Ctrl+Shift+Z)"
              title="Redo · Ctrl/⌘ Shift Z"
            >
              <Redo2 size={16} />
            </button>

            <button
              className="btn-glass !min-h-[34px] !px-3 !text-xs"
              onClick={() => void saveCurrent()}
              disabled={saveState === "saving"}
            >
              {saveState === "saved" ? <Check size={14} className="text-emerald-400" /> : <Clock3 size={14} />}
              <span className="hidden sm:inline">
                {saveState === "saving" ? "Saving…" : saveState === "saved" ? "Saved" : "Save"}
              </span>
            </button>
            <input ref={projectImportRef} className="sr-only" type="file" accept=".json,application/json" onChange={(event) => void importProjectFile(event.target.files?.[0])} aria-label="Import an iloveemoji project JSON file" />
            <button
              className="btn-glass !min-h-[34px] !px-3 !text-xs"
              onClick={() => projectImportRef.current?.click()}
              aria-label="Import project JSON"
            >
              <FolderOpen size={14} />
              <span className="hidden lg:inline">Import</span>
            </button>

            <button
              className="btn-glass !min-h-[34px] !px-3 !text-xs"
              onClick={openShareDialog}
              aria-label="Share project"
            >
              <Share2 size={14} />
              <span className="hidden md:inline">Share</span>
            </button>

            <button
              className="btn-aurora !min-h-[34px] !px-3 !text-xs"
              onClick={() => void handleExport("png")}
              aria-label="Download a PNG quickly"
            >
              <ArrowDownToLine size={14} />
              <span>Quick PNG</span>
            </button>

            <div className="relative">
              <button
                className="btn-aurora !min-h-[34px] !px-3.5 !text-xs"
                onClick={() => setShowExport((current) => !current)}
                aria-label="Export canvas"
                aria-expanded={showExport}
              >
                <ArrowDownToLine size={14} />
                <span>Export</span>
                <ChevronDown size={14} />
              </button>
              <AnimatePresence>
                {showExport && (
                  <motion.div
                    className="studio-export-menu"
                    initial={{ opacity: 0, y: -6, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6, scale: 0.96 }}
                    transition={{ duration: 0.15 }}
                  >
                    <button onClick={() => void handleExport("png")}>
                      <span className="grid h-8 w-10 place-items-center rounded-md border border-slate-700 bg-slate-900 text-[10px] font-bold text-violet-300">
                        PNG
                      </span>
                      <span>
                        <b className="block text-xs text-slate-100">PNG image</b>
                        <small className="text-[11px] text-slate-400">Export crisp static frame</small>
                      </span>
                    </button>
                    <button onClick={() => void handleExport("svg")}>
                      <span className="grid h-8 w-10 place-items-center rounded-md border border-slate-700 bg-slate-900 text-[10px] font-bold text-cyan-300">
                        SVG
                      </span>
                      <span>
                        <b className="block text-xs text-slate-100">Animated SVG</b>
                        <small className="text-[11px] text-slate-400">Keeps motion, scales infinitely</small>
                      </span>
                    </button>
                    <button onClick={downloadProjectJson}>
                      <span className="grid h-8 w-10 place-items-center rounded-md border border-slate-700 bg-slate-900 text-violet-300">
                        <Download size={14} />
                      </span>
                      <span>
                        <b className="block text-xs text-slate-100">Project JSON</b>
                        <small className="text-[11px] text-slate-400">Editable project backup</small>
                      </span>
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </header>

        {storageError && (
          <div className="flex items-center gap-3 border-b border-amber-500/30 bg-amber-950/40 px-4 py-2 text-xs text-amber-200" role="alert">
            <span>Local project storage unavailable: {storageError}</span>
            <button
              className="rounded-md border border-amber-400/40 px-2 py-0.5 text-xs"
              onClick={() => void refresh().catch(() => undefined)}
            >
              Retry
            </button>
          </div>
        )}
        {recoveryPrompt && (
          <div className="studio-recovery-banner" role="alert">
            <div className="studio-recovery-copy">
              <strong>Recovery draft found</strong>
              <span>“{recoveryPrompt.project.name}” has unsaved changes from {new Date(recoveryPrompt.savedAt).toLocaleString()}.</span>
            </div>
            <div className="studio-recovery-actions">
              <button type="button" onClick={() => void restoreRecovery()} disabled={isRestoringRecovery}>{isRestoringRecovery ? "Restoring…" : "Restore"}</button>
              <button type="button" onClick={() => void discardRecovery()}>Discard</button>
            </div>
          </div>
        )}

        <div className="studio-workspace-grid">
          {/* LEFT DOCK: ELEMENTS & LAYERS */}
          <aside className="studio-dock-left">
            <div className="flex items-center justify-between px-4 pt-4 pb-3">
              <div>
                <div className="eyebrow-label">Build scene</div>
                <h1 className="m-0 text-lg font-bold">
                  Elements<span className="text-violet-400">.</span>
                </h1>
              </div>
              <span className="pill-count">{state.elements.length} layers</span>
            </div>

            <div className="studio-asset-tabs" role="tablist" aria-label="Creation tools">
              {ASSET_TABS.map(({ id, label, Icon }) => (
                <button
                  key={id}
                  role="tab"
                  aria-selected={activeTab === id}
                  className={activeTab === id ? "studio-tab-active" : ""}
                  onClick={() => setActiveTab(id)}
                >
                  <Icon size={15} />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            <div className="studio-asset-content">
              {activeTab === "emoji" && (
                <>
                  <label className="studio-search">
                    <Search size={14} />
                    <input
                      value={emojiSearch}
                      onChange={(event) => setEmojiSearch(event.target.value)}
                      placeholder="Find an emoji"
                      aria-label="Search editor emoji"
                    />
                    {emojiSearch && (
                      <button onClick={() => setEmojiSearch("")} aria-label="Clear emoji search">
                        <X size={13} />
                      </button>
                    )}
                  </label>
                  <div className="studio-category-row" aria-label="Emoji categories">
                    {CATEGORY_NAMES.map((category) => (
                      <button
                        key={category}
                        className={activeCategory === category ? "category-active" : ""}
                        onClick={() => setActiveCategory(category)}
                      >
                        {category}
                      </button>
                    ))}
                  </div>
                  <div className="studio-emoji-grid">
                    {filteredEmojis.map((emoji) => (
                      <div className="studio-emoji-tile" key={emoji}>
                        <button
                          className="studio-emoji-add"
                          onClick={() => chooseEmoji(emoji)}
                          aria-label={`Add ${emoji} to canvas`}
                        >
                          {emoji}
                        </button>
                        <button
                          className={`studio-favorite ${preferences.favorites.includes(emoji) ? "studio-favorite-on" : ""}`}
                          onClick={() => toggleFavorite(emoji)}
                          aria-label={`${preferences.favorites.includes(emoji) ? "Remove" : "Add"} ${emoji} ${preferences.favorites.includes(emoji) ? "from" : "to"} favorites`}
                        >
                          <Heart size={12} fill={preferences.favorites.includes(emoji) ? "currentColor" : "none"} />
                        </button>
                      </div>
                    ))}
                    {!filteredEmojis.length && (
                      <span className="col-span-full py-3 text-xs text-slate-400">
                        No emoji in this category match.
                      </span>
                    )}
                  </div>

                  {preferences.favorites.length > 0 && (
                    <div className="mt-4 pt-3 border-t border-slate-800/80">
                      <div className="flex items-center justify-between text-[11px] font-bold text-slate-400 mb-2">
                        <span>FAVORITES</span>
                        <Link className="text-violet-300 hover:underline" href="/library">
                          All 500+
                        </Link>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {preferences.favorites.slice(0, 10).map((emoji) => (
                          <button
                            key={emoji}
                            className="grid h-8 w-8 place-items-center rounded-lg border border-slate-800 bg-slate-900/80 text-lg hover:border-violet-400"
                            onClick={() => chooseEmoji(emoji)}
                            aria-label={`Add favorite ${emoji} to canvas`}
                          >
                            {emoji}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="mt-4 pt-3 border-t border-slate-800/80">
                    <b className="block text-[11px] text-slate-400 mb-2">RECENTLY USED</b>
                    <div className="flex flex-wrap gap-1.5">
                      {preferences.recentEmoji.slice(0, 8).map((emoji, index) => (
                        <button
                          key={`${emoji}-${index}`}
                          className="grid h-8 w-8 place-items-center rounded-lg border border-slate-800 bg-slate-900/80 text-lg hover:border-violet-400"
                          onClick={() => chooseEmoji(emoji)}
                          aria-label={`Add recent ${emoji}`}
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {activeTab === "stickers" && (
                <>
                  <p className="mt-0 mb-3 text-xs text-slate-400">
                    Tap any accent sticker to drop it on your canvas.
                  </p>
                  <div className="studio-sticker-grid">
                    {STICKERS.map((sticker, index) => (
                      <button
                        key={`${sticker}-${index}`}
                        onClick={() => addElement("sticker", sticker)}
                        aria-label={`Add sticker ${sticker}`}
                      >
                        {sticker}
                      </button>
                    ))}
                  </div>
                </>
              )}

              {activeTab === "text" && (
                <div className="grid gap-3">
                  <label htmlFor="studio-text-draft" className="text-xs font-semibold text-slate-400">
                    TEXT CONTENT
                  </label>
                  <textarea
                    id="studio-text-draft"
                    className="min-h-[84px] w-full rounded-xl border border-slate-700 bg-slate-950/70 p-2.5 text-sm text-slate-100 outline-none focus:border-violet-400"
                    value={textDraft}
                    onChange={(event) => setTextDraft(event.target.value)}
                    placeholder="Type something expressive…"
                    maxLength={120}
                  />
                  <button
                    className="btn-aurora w-full !min-h-[38px]"
                    disabled={!textDraft.trim()}
                    onClick={() => {
                      addElement("text", textDraft.trim());
                      setTextDraft("");
                    }}
                  >
                    <Plus size={15} /> Add text layer
                  </button>
                  <div className="grid gap-1.5 pt-2 border-t border-slate-800">
                    <span className="text-[11px] font-bold text-slate-400">QUICK STARTS</span>
                    {["Hello, world!", "Good vibes", "You got this"].map((text) => (
                      <button
                        key={text}
                        className="rounded-lg border border-slate-800 bg-slate-900/70 px-3 py-2 text-left text-xs text-slate-200 hover:border-violet-400"
                        onClick={() => addElement("text", text)}
                      >
                        {text}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {activeTab === "shapes" && (
                <>
                  <p className="mt-0 mb-3 text-xs text-slate-400">Add crisp editable vector shapes.</p>
                  <div className="studio-shape-grid">
                    {SHAPES.map(({ kind, label, Icon }) => (
                      <button key={kind} onClick={() => addElement("shape", "", kind)}>
                        <Icon size={22} className="text-violet-300" />
                        <span>{label}</span>
                      </button>
                    ))}
                  </div>
                </>
              )}

              {activeTab === "effects" && (
                <div className="grid gap-3">
                  <p className="m-0 text-xs text-slate-400 leading-relaxed">
                    Add live particles, trails, or glow to the selected layer.
                  </p>
                  <div className="studio-effect-preset-grid">
                    {VISUAL_EFFECTS.map((effect) => (
                      <button
                        className="studio-effect-preset"
                        key={effect.id}
                        disabled={!editable || selectedElements.length !== 1 || activeEffects.length >= MAX_VISUAL_EFFECTS}
                        onClick={() => addVisualEffect(effect.id)}
                        aria-label={`Add ${effect.name} effect`}
                        title={effect.description}
                      >
                        <span className={`studio-effect-swatch studio-effect-swatch-${effect.id}`} style={{ color: effect.color }}>
                          ✦
                        </span>
                        <span>{effect.name}</span>
                      </button>
                    ))}
                  </div>
                  {selectedElements.length > 1 && (
                    <span className="text-xs text-violet-300">Select one layer to add effects.</span>
                  )}
                  <label className="studio-effect-toggle">
                    <span>
                      <b>Drop shadow</b>
                      <small>Lift the element off the canvas</small>
                    </span>
                    <input
                      type="checkbox"
                      disabled={!editable}
                      checked={activeElement?.shadow ?? false}
                      onChange={(event) => send({ type: "patch-selected", patch: { shadow: event.target.checked } })}
                    />
                  </label>
                  <label className="studio-effect-toggle">
                    <span>
                      <b>Color glow</b>
                      <small>Use the layer color as a glow</small>
                    </span>
                    <input
                      type="checkbox"
                      disabled={!editable}
                      checked={activeElement?.glow ?? false}
                      onChange={(event) => send({ type: "patch-selected", patch: { glow: event.target.checked } })}
                    />
                  </label>
                  <label className="studio-effect-slider">
                    <span>
                      <b>Blur</b>
                      <small>{(activeElement?.blur ?? 0).toFixed(0)} px</small>
                    </span>
                    <input
                      type="range"
                      min="0"
                      max="24"
                      step="1"
                      value={activeElement?.blur ?? 0}
                      disabled={!editable}
                      {...rangeGestureProps}
                      onChange={(event) => send({ type: "patch-selected", patch: { blur: Number(event.target.value) } })}
                    />
                  </label>
                  {!activeElement && <span className="text-xs text-slate-400">Select a layer to edit its effects.</span>}
                </div>
              )}

              {activeTab === "backgrounds" && (
                <div className="grid gap-3">
                  <p className="m-0 text-xs text-slate-400">Choose a canvas color or pick any shade.</p>
                  <div className="studio-background-grid">
                    {BACKGROUNDS.map((background) => (
                      <button
                        key={background.value}
                        className={state.project.background === background.value ? "studio-background-active" : ""}
                        style={{ backgroundColor: background.value }}
                        onClick={() => send({ type: "patch-project", patch: { background: background.value } })}
                        aria-label={`${background.name} background`}
                        aria-pressed={state.project.background === background.value}
                      >
                        {state.project.background === background.value && (
                          <Check size={14} color={background.name === "Midnight" ? "#fff" : "#1d2230"} />
                        )}
                        <span>{background.name}</span>
                      </button>
                    ))}
                  </div>
                  <label className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/70 px-3 py-2 text-xs text-slate-300">
                    <span>Custom color</span>
                    <input
                      type="color"
                      className="h-7 w-9 cursor-pointer rounded border border-slate-700 bg-slate-950"
                      value={state.project.background}
                      {...rangeGestureProps}
                      onChange={(event) => send({ type: "patch-project", patch: { background: event.target.value } })}
                      aria-label="Canvas background color"
                    />
                  </label>
                </div>
              )}
            </div>

            <div className="studio-layers-section">
              <div className="flex items-center justify-between text-xs font-bold tracking-wider text-slate-400 mb-2">
                <span>LAYERS</span>
                <span>{state.elements.length}</span>
              </div>
              <div className="grid gap-1.5">
                {[...state.elements].reverse().map((element) => {
                  const selected = state.selectedIds.includes(element.id);
                  return (
                    <div className={`studio-layer-row ${selected ? "studio-layer-selected" : ""}`} key={element.id}>
                      <button
                        className="studio-layer-select"
                        onClick={(event) => send({ type: "select", id: element.id, additive: event.shiftKey })}
                        aria-pressed={selected}
                      >
                        <span className="studio-layer-thumbnail">
                          {element.kind === "shape" ? "◈" : element.kind === "text" ? "T" : element.content}
                        </span>
                        <span className="studio-layer-name">{layerName(element)}</span>
                      </button>
                      <button
                        className="studio-layer-icon-btn"
                        onClick={() => send({ type: "patch-element", id: element.id, patch: { visible: !element.visible } })}
                        aria-label={`${element.visible ? "Hide" : "Show"} ${layerName(element)}`}
                      >
                        {element.visible ? <Eye size={14} /> : <EyeOff size={14} />}
                      </button>
                      <button
                        className="studio-layer-icon-btn"
                        onClick={() => send({ type: "patch-element", id: element.id, patch: { locked: !element.locked } })}
                        aria-label={`${element.locked ? "Unlock" : "Lock"} ${layerName(element)}`}
                      >
                        {element.locked ? <LockKeyhole size={14} /> : <LockKeyholeOpen size={14} />}
                      </button>
                    </div>
                  );
                })}
                {!state.elements.length && (
                  <span className="text-xs text-slate-400">Add an element to begin your design.</span>
                )}
              </div>
            </div>
          </aside>

          {/* CENTER STAGE: CANVAS & TIMELINE */}
          <section className="studio-canvas-panel" aria-label="Canvas editor">
            <div className="studio-canvas-toolbar">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
                <span className="h-2 w-2 rounded-full bg-cyan-400 shadow-[0_0_8px_#22d3ee]" />
                <span>LIVE CANVAS</span>
                <span className="text-slate-400 font-normal">
                  {selectedElements.length ? `${selectedElements.length} selected` : "Click a layer to edit"}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  className="studio-icon-btn"
                  onClick={() => send({ type: "copy-selected" })}
                  disabled={!selectedElements.length}
                  aria-label="Copy selected layers"
                  title="Copy layers · Ctrl/⌘ C"
                >
                  <Copy size={15} />
                </button>
                <button
                  className="studio-icon-btn"
                  onClick={() => send({ type: "paste" })}
                  disabled={!state.clipboard.length}
                  aria-label="Paste layers"
                  title="Paste layers · Ctrl/⌘ V"
                >
                  <ClipboardPaste size={15} />
                </button>
                <button
                  className="studio-icon-btn"
                  onClick={() => send({ type: "duplicate-selected" })}
                  disabled={!selectedElements.some((element) => !element.locked)}
                  aria-label="Duplicate selected layers"
                  title="Duplicate · Ctrl/⌘ D"
                >
                  <CopyPlus size={15} />
                </button>
                <button
                  className="studio-icon-btn"
                  onClick={() => send({ type: "delete-selected" })}
                  disabled={!selectedElements.some((element) => !element.locked)}
                  aria-label="Delete selected layers"
                  title="Delete selected layers"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>

            <div className="studio-canvas-stage" ref={stageRef}>
              <div className="studio-canvas-wrap" style={{ width: canvas.width * renderScale, height: canvas.height * renderScale }}>
                <div
                  className="studio-canvas-surface"
                  style={{
                    width: canvas.width,
                    height: canvas.height,
                    transform: `scale(${renderScale})`,
                    transformOrigin: "top left",
                    backgroundColor: state.project.background,
                  }}
                  onPointerDown={(event) => {
                    if (event.target === event.currentTarget) send({ type: "select", id: null });
                  }}
                  aria-label={`${canvas.label} canvas, ${canvas.width} by ${canvas.height} pixels`}
                >
                  {state.elements.filter((element) => element.visible).map((element) => {
                    const selected = state.selectedIds.includes(element.id);
                    const color = safeColor(element.color);
                    const visualEffects = element.visualEffects ?? [];
                    const gradientEffect = visualEffects.find((effect) => effect.type === "gradient");
                    const backdropEffect = visualEffects.find((effect) => effect.type === "background-blur");
                    const effectFilters = [
                      element.shadow ? "drop-shadow(0 10px 9px #11182755)" : "",
                      element.glow ? `drop-shadow(0 0 18px ${color}aa)` : "",
                      ...visualEffects.filter((effect) => effect.type === "glow")
                        .map((effect) => `drop-shadow(0 0 ${Math.min(40, effect.size * effect.intensity)}px ${colorWithOpacity(effect.color, effect.opacity)})`),
                      ...visualEffects.filter((effect) => effect.type === "neon")
                        .map((effect) => `drop-shadow(0 0 ${Math.min(24, effect.size * 0.35 * effect.intensity)}px ${colorWithOpacity(effect.color, effect.opacity)}) drop-shadow(0 0 ${Math.min(40, effect.size * 0.8 * effect.intensity)}px ${colorWithOpacity(effect.color, effect.opacity)})`),
                      element.blur ? `blur(${element.blur}px)` : "",
                    ].filter(Boolean).join(" ");
                    const shapeStyle: CSSProperties = {
                      backgroundColor: element.color,
                      clipPath: element.shape === "triangle" ? "polygon(50% 0, 100% 100%, 0 100%)" : element.shape === "star" ? "polygon(50% 0%, 62% 35%, 100% 38%, 72% 61%, 80% 100%, 50% 78%, 20% 100%, 28% 61%, 0 38%, 38% 35%)" : undefined,
                      borderRadius: element.shape === "circle" ? "50%" : element.shape === "square" ? "14%" : undefined,
                    };
                    return (
                      <div
                        key={element.id}
                        className={`studio-canvas-layer ${selected ? "studio-canvas-layer-selected" : ""} ${element.locked ? "studio-canvas-layer-locked" : ""}`}
                        style={{
                          left: element.x,
                          top: element.y,
                          width: element.width,
                          height: element.height,
                          opacity: element.opacity,
                          zIndex: state.elements.findIndex((item) => item.id === element.id) + 1,
                          cursor: element.locked ? "not-allowed" : "grab",
                        }}
                        role={presentation ? "img" : "button"}
                        tabIndex={presentation ? -1 : 0}
                        aria-label={`${layerName(element)} layer`}
                        aria-pressed={presentation ? undefined : selected}
                        onPointerDown={(event) => startDragging(event, element)}
                        onPointerMove={continueDragging}
                        onPointerUp={endDragging}
                        onPointerCancel={endDragging}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            send({ type: "select", id: element.id, additive: event.shiftKey });
                          }
                        }}
                      >
                        {backdropEffect && (
                          <span
                            className="studio-effect-backdrop"
                            style={{
                              backdropFilter: `blur(${Math.min(24, backdropEffect.size * backdropEffect.intensity)}px)`,
                              backgroundColor: colorWithOpacity(backdropEffect.color, 0.18),
                              opacity: backdropEffect.opacity,
                            }}
                          />
                        )}
                        <div className="studio-canvas-layer-visual" style={{ transform: `rotate(${element.rotation}deg) scale(${element.scale})`, filter: effectFilters || undefined }}>
                          <AnimatedLayerMotion
                            className={`studio-canvas-motion ${element.kind === "shape" ? "studio-shape-content" : ""}`}
                            tracks={getAnimationTracks(element)}
                            mode={element.animationMode ?? "simultaneous"}
                            speed={element.speed}
                            playhead={playhead}
                            style={element.kind === "shape" ? shapeStyle : undefined}
                          >
                            {element.kind === "shape" ? null : element.kind === "text"
                              ? <span className="studio-canvas-text" style={{ color: element.color, fontSize: Math.min(element.height * 0.58, element.width * 0.16) }}>{element.content}</span>
                              : <span className="studio-canvas-glyph" style={{ fontSize: Math.min(element.width, element.height) * 0.82 }}>{element.content}</span>}
                          </AnimatedLayerMotion>
                          {gradientEffect && (
                            <span
                              className="studio-effect-gradient"
                              style={{
                                inset: `${Math.max(0, 20 - gradientEffect.size * 0.2)}%`,
                                background: `linear-gradient(${gradientEffect.direction}deg, transparent, ${gradientEffect.color}, transparent)`,
                                opacity: gradientEffect.opacity * gradientEffect.intensity * 0.55,
                              }}
                            />
                          )}
                        </div>
                        {selected && (
                          <span className="studio-canvas-selection-label">
                            {element.kind === "text" ? "TEXT" : element.kind.toUpperCase()}
                          </span>
                        )}
                      </div>
                    );
                  })}
                  {state.elements.some((element) => element.visible && element.visualEffects?.length) && (
                    <EffectCanvas
                      elements={state.elements}
                      width={canvas.width}
                      height={canvas.height}
                      playing={isPlaying}
                      playhead={playhead}
                      reducedMotion={Boolean(shouldReduceMotion)}
                    />
                  )}
                </div>
              </div>
            </div>

            <div className="studio-canvas-footer">
              <div className="studio-canvas-presets" aria-label="Canvas dimensions">
                {(Object.keys(CANVAS_PRESETS) as CanvasPreset[]).map((preset) => {
                  const dimensions = CANVAS_PRESETS[preset];
                  return (
                    <button
                      key={preset}
                      className={state.canvasPreset === preset ? "studio-preset-active" : ""}
                      onClick={() => send({ type: "set-preset", preset })}
                      aria-pressed={state.canvasPreset === preset}
                      title={`${dimensions.width} × ${dimensions.height}`}
                    >
                      {dimensions.label}
                      <small>{dimensions.width}×{dimensions.height}</small>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900/80 p-1">
                <button
                  className="studio-icon-btn !h-7 !w-7 !border-0"
                  onClick={() => setZoom((value) => Math.max(0.35, Math.round((value - 0.15) * 100) / 100))}
                  aria-label="Zoom out"
                >
                  <Minus size={14} />
                </button>
                <span className="min-w-[42px] text-center text-xs font-semibold text-slate-300">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  className="studio-icon-btn !h-7 !w-7 !border-0"
                  onClick={() => setZoom((value) => Math.min(2.5, Math.round((value + 0.15) * 100) / 100))}
                  aria-label="Zoom in"
                >
                  <Plus size={14} />
                </button>
                <button
                  className="studio-icon-btn !h-7 !w-auto !px-2 !border-0 flex items-center gap-1 text-xs"
                  onClick={() => setZoom(1)}
                  aria-label="Fit canvas to screen"
                  title="Fit to screen"
                >
                  <Maximize2 size={13} />
                  <span>Fit</span>
                </button>
              </div>
            </div>

            <section className="studio-timeline" aria-label="Animation timeline">
              <div className="studio-timeline-toolbar">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-200">
                  <b>Timeline</b>
                  <span className="text-slate-400 font-normal">{state.elements.length} layers</span>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    className="studio-timeline-play"
                    onClick={() => setIsPlaying((playing) => !playing)}
                    aria-label={isPlaying ? "Pause animation" : "Play animation"}
                    aria-pressed={isPlaying}
                  >
                    {isPlaying ? <Pause size={15} /> : <Play size={15} />}
                  </button>
                  <motion.span className="min-w-[48px] text-xs font-semibold tabular-nums text-slate-200">
                    {timelineTimeLabel}
                  </motion.span>
                  <label className="flex items-center gap-1.5 text-xs text-slate-400">
                    <span>Length</span>
                    <input
                      type="number"
                      min="1"
                      max="60"
                      step="1"
                      className="h-7 w-12 rounded-md border border-slate-700 bg-slate-950 px-1.5 text-center text-xs text-slate-100"
                      value={timelineDuration}
                      aria-label="Timeline duration"
                      onChange={(event) => {
                        const value = Number(event.target.value);
                        if (Number.isFinite(value) && value >= 1 && value <= 60) {
                          send({ type: "patch-project", patch: { timelineDuration: value } });
                        }
                      }}
                    />
                    s
                  </label>
                  <label className="flex items-center gap-2 text-xs text-slate-400">
                    <span>Speed</span>
                    <input
                      type="range"
                      min="0.25"
                      max="3"
                      step="0.25"
                      className="w-20 accent-violet-500"
                      value={timelineSpeed}
                      aria-label="Timeline playback speed"
                      onChange={(event) => send({ type: "patch-project", patch: { timelineSpeed: Number(event.target.value) } })}
                    />
                    <b className="min-w-[34px] text-violet-300">{timelineSpeed.toFixed(2)}×</b>
                  </label>
                </div>
              </div>

              <div className="flex items-center gap-2 text-xs text-slate-400">
                <span>0s</span>
                <div className="studio-timeline-scrub-track">
                  <input
                    ref={timelineSeekRef}
                    type="range"
                    min="0"
                    max={timelineDuration}
                    step="0.01"
                    defaultValue="0"
                    aria-label="Timeline playhead"
                    onChange={(event) => playhead.set(Number(event.target.value) * 1000)}
                  />
                  <motion.div className="studio-timeline-playhead" style={{ left: timelineMarkerLeft }} />
                </div>
                <span>{timelineDuration}s</span>
              </div>

              <div className="studio-timeline-lanes">
                {state.elements.map((element) => {
                  const tracks = getAnimationTracks(element);
                  const spans = resolveAnimationTimeline(tracks, element.animationMode ?? "simultaneous");
                  return (
                    <div className="studio-timeline-row" key={element.id}>
                      <div className="studio-timeline-layer">
                        <span className="studio-timeline-layer-name">{layerName(element)}</span>
                        <button
                          className="studio-timeline-layer-delete"
                          type="button"
                          disabled={element.locked}
                          onClick={() => {
                            send({ type: "select", id: element.id });
                            send({ type: "delete-selected" });
                          }}
                          aria-label={`Delete ${layerName(element)} layer`}
                          title={element.locked ? "Unlock this layer to delete it" : `Delete ${layerName(element)}`}
                        >
                          <X size={13} />
                        </button>
                      </div>
                      <div className="studio-timeline-lane">
                        {spans.map(({ track, start, duration }) => {
                          const left = Math.min(100, (start / timelineDuration) * 100);
                          if (!Number.isFinite(left)) return null;
                          const width = duration === Number.POSITIVE_INFINITY
                            ? 100 - left
                            : Math.max(2, Math.min(100 - left, (duration / timelineDuration) * 100));
                          return (
                            <button
                              className={`studio-timeline-clip ${selectedTrack?.id === track.id && activeElement?.id === element.id ? "studio-timeline-clip-active" : ""}`}
                              key={track.id}
                              style={{ left: `${left}%`, width: `${width}%` }}
                              onClick={() => {
                                send({ type: "select", id: element.id });
                                setSelectedTrackId(track.id);
                              }}
                              aria-label={`${getMotionPreset(track.preset).name} animation on ${layerName(element)}`}
                              title={`${getMotionPreset(track.preset).name} · ${track.duration}s`}
                            >
                              {getMotionPreset(track.preset).name}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
                {!state.elements.length && (
                  <span className="text-xs text-slate-400">Add a layer to start animating.</span>
                )}
              </div>
            </section>

            <div className="mt-2 flex items-center gap-2 text-xs text-slate-500">
              <CircleHelp size={13} className="text-violet-400" />
              <span>Shift-click to multi-select · Drag to move · Arrow keys nudge · Ctrl/⌘ Z undo</span>
            </div>
          </section>

          {/* RIGHT DOCK: COLLAPSIBLE INSPECTOR */}
          <aside className="studio-dock-right">
            <div className="flex items-center justify-between mb-3">
              <div>
                <div className="eyebrow-label">Inspector</div>
                <h2 className="m-0 text-lg font-bold">
                  Properties<span className="text-violet-400">.</span>
                </h2>
              </div>
              <span className="pill-count">{selectedElements.length || 0}</span>
            </div>

            {activeElement ? (
              <>
                <div className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-900/80 p-2.5">
                  <span className="grid h-10 w-10 place-items-center rounded-lg bg-slate-800 text-xl">
                    {activeElement.kind === "shape" ? "◈" : activeElement.kind === "text" ? "T" : activeElement.content}
                  </span>
                  <span className="min-w-0 flex-1">
                    <b className="block truncate text-sm text-slate-100">
                      {selectedElements.length > 1 ? `${selectedElements.length} layers` : layerName(activeElement)}
                    </b>
                    <small className="text-xs text-slate-400 capitalize">
                      {activeElement.locked ? "Locked layer" : `${activeElement.kind} · selected`}
                    </small>
                  </span>
                  <button
                    className="studio-icon-btn"
                    onClick={() => send({ type: "patch-element", id: activeElement.id, patch: { locked: !activeElement.locked } })}
                    aria-label={activeElement.locked ? "Unlock active layer" : "Lock active layer"}
                  >
                    {activeElement.locked ? <LockKeyhole size={15} /> : <LockKeyholeOpen size={15} />}
                  </button>
                </div>

                {activeElement.kind === "text" && (
                  <label className="mt-3 grid gap-1.5 text-xs text-slate-400">
                    <span>Text content</span>
                    <textarea
                      className="min-h-[60px] w-full rounded-xl border border-slate-700 bg-slate-950/70 p-2 text-sm text-slate-100"
                      value={activeElement.content}
                      maxLength={120}
                      disabled={!editable}
                      onChange={(event) => send({ type: "patch-selected", patch: { content: event.target.value } })}
                    />
                  </label>
                )}

                <InspectorAccordion
                  title="Transform"
                  badge="PX / DEG"
                  open={openSections.transform}
                  onToggle={() => toggleSection("transform")}
                >
                  <div className="studio-number-grid">
                    <NumberControl label="X" min={-canvas.width} max={canvas.width * 2} value={activeElement.x} disabled={!editable} onChange={(x) => send({ type: "patch-selected", patch: { x } })} />
                    <NumberControl label="Y" min={-canvas.height} max={canvas.height * 2} value={activeElement.y} disabled={!editable} onChange={(y) => send({ type: "patch-selected", patch: { y } })} />
                    <NumberControl label="Width" min={8} max={canvas.width * 2} value={activeElement.width} disabled={!editable} onChange={(width) => send({ type: "patch-selected", patch: { width } })} />
                    <NumberControl label="Height" min={8} max={canvas.height * 2} value={activeElement.height} disabled={!editable} onChange={(height) => send({ type: "patch-selected", patch: { height } })} />
                    <NumberControl label="Rotation" min={-180} max={180} value={activeElement.rotation} disabled={!editable} onChange={(rotation) => send({ type: "patch-selected", patch: { rotation } })} />
                    <NumberControl label="Scale" min={0.2} max={3} step={0.05} value={activeElement.scale} disabled={!editable} onChange={(scale) => send({ type: "patch-selected", patch: { scale } })} />
                  </div>
                  <div className="grid gap-1.5 text-xs text-slate-300">
                    <span className="flex justify-between">
                      <span>Opacity</span>
                      <b className="text-violet-300">{Math.round(activeElement.opacity * 100)}%</b>
                    </span>
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.01"
                      className="w-full accent-violet-500"
                      value={activeElement.opacity}
                      disabled={!editable}
                      {...rangeGestureProps}
                      onChange={(event) => send({ type: "patch-selected", patch: { opacity: Number(event.target.value) } })}
                      aria-label="Layer opacity"
                    />
                  </div>
                </InspectorAccordion>

                <InspectorAccordion
                  title="Color & Glow"
                  open={openSections.color}
                  onToggle={() => toggleSection("color")}
                >
                  <label className={`studio-color-property ${activeElement.kind === "emoji" || activeElement.kind === "sticker" ? "opacity-50" : ""}`}>
                    <span>{activeElement.kind === "shape" ? "Fill color" : "Text color"}</span>
                    <div className="flex items-center gap-2">
                      <code className="text-xs text-slate-300">{safeColor(activeElement.color).toUpperCase()}</code>
                      <input
                        type="color"
                        value={safeColor(activeElement.color)}
                        disabled={!editable || activeElement.kind === "emoji" || activeElement.kind === "sticker"}
                        {...rangeGestureProps}
                        onChange={(event) => send({ type: "patch-selected", patch: { color: event.target.value } })}
                        aria-label="Layer color"
                      />
                    </div>
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${activeElement.shadow ? "border-violet-400 bg-violet-500/20 text-white" : "border-slate-700 bg-slate-900 text-slate-300"}`}
                      disabled={!editable}
                      onClick={() => send({ type: "patch-selected", patch: { shadow: !activeElement.shadow } })}
                    >
                      Shadow
                    </button>
                    <button
                      className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${activeElement.glow ? "border-violet-400 bg-violet-500/20 text-white" : "border-slate-700 bg-slate-900 text-slate-300"}`}
                      disabled={!editable}
                      onClick={() => send({ type: "patch-selected", patch: { glow: !activeElement.glow } })}
                    >
                      Glow
                    </button>
                  </div>
                  <label className="grid gap-1.5 text-xs text-slate-300">
                    <span className="flex justify-between">
                      <span>Blur</span>
                      <b className="text-violet-300">{activeElement.blur}px</b>
                    </span>
                    <input
                      type="range"
                      min="0"
                      max="24"
                      step="1"
                      className="w-full accent-violet-500"
                      value={activeElement.blur}
                      disabled={!editable}
                      {...rangeGestureProps}
                      onChange={(event) => send({ type: "patch-selected", patch: { blur: Number(event.target.value) } })}
                    />
                  </label>
                </InspectorAccordion>

                <InspectorAccordion
                  title="Visual Effects"
                  badge={selectedElements.length === 1 ? `${activeEffects.length}/${MAX_VISUAL_EFFECTS}` : "1 LAYER"}
                  open={openSections.effects}
                  onToggle={() => toggleSection("effects")}
                >
                  <div className="studio-visual-effect-list">
                    {activeEffects.map((effect) => (
                      <div className={`studio-visual-effect-chip ${selectedEffect?.id === effect.id ? "studio-visual-effect-chip-active" : ""}`} key={effect.id}>
                        <button
                          onClick={() => setSelectedEffectId(effect.id)}
                          aria-pressed={selectedEffect?.id === effect.id}
                          disabled={selectedElements.length !== 1}
                        >
                          {getVisualEffect(effect.type).name}
                        </button>
                        <button
                          onClick={() => removeVisualEffect(effect.id)}
                          aria-label={`Remove ${getVisualEffect(effect.type).name} effect`}
                          disabled={!editable || selectedElements.length !== 1}
                        >
                          <X size={12} />
                        </button>
                      </div>
                    ))}
                    {!activeEffects.length && (
                      <span className="text-xs text-slate-400">Choose an effect from the Effects tab on the left.</span>
                    )}
                  </div>
                  {selectedEffect && (
                    <div className="studio-visual-effect-options">
                      {getVisualEffect(selectedEffect.type).particle && (
                        <NumberControl
                          label="Particle count"
                          min={1}
                          max={120}
                          value={selectedEffect.particleCount}
                          step={1}
                          disabled={!editable || selectedElements.length !== 1}
                          onChange={(particleCount) => updateVisualEffect(selectedEffect.id, { particleCount })}
                        />
                      )}
                      {(getVisualEffect(selectedEffect.type).particle || selectedEffect.type === "motion-trails") && (
                        <>
                          <NumberControl
                            label="Effect speed"
                            min={0.1}
                            max={4}
                            value={selectedEffect.speed}
                            step={0.1}
                            disabled={!editable || selectedElements.length !== 1}
                            onChange={(speed) => updateVisualEffect(selectedEffect.id, { speed })}
                          />
                          {(getVisualEffect(selectedEffect.type).particle || selectedEffect.type === "gradient") && (
                            <NumberControl
                              label="Direction °"
                              min={-180}
                              max={180}
                              value={selectedEffect.direction}
                              disabled={!editable || selectedElements.length !== 1}
                              onChange={(direction) => updateVisualEffect(selectedEffect.id, { direction })}
                            />
                          )}
                          <NumberControl
                            label="Duration (s)"
                            min={0.25}
                            max={30}
                            value={selectedEffect.duration}
                            step={0.25}
                            disabled={!editable || selectedElements.length !== 1}
                            onChange={(duration) => updateVisualEffect(selectedEffect.id, { duration })}
                          />
                        </>
                      )}
                      <NumberControl
                        label="Size"
                        min={2}
                        max={64}
                        value={selectedEffect.size}
                        disabled={!editable || selectedElements.length !== 1}
                        onChange={(size) => updateVisualEffect(selectedEffect.id, { size })}
                      />
                      <NumberControl
                        label="Intensity"
                        min={0.1}
                        max={2}
                        step={0.1}
                        value={selectedEffect.intensity}
                        disabled={!editable || selectedElements.length !== 1}
                        onChange={(intensity) => updateVisualEffect(selectedEffect.id, { intensity })}
                      />
                      <label className="studio-color-property col-span-full">
                        <span>Effect color</span>
                        <input
                          type="color"
                          value={selectedEffect.color}
                          disabled={!editable || selectedElements.length !== 1}
                          onChange={(event) => updateVisualEffect(selectedEffect.id, { color: event.target.value })}
                          aria-label="Effect color"
                        />
                      </label>
                      <label className="studio-visual-effect-opacity">
                        <span>
                          Opacity <b>{Math.round(selectedEffect.opacity * 100)}%</b>
                        </span>
                        <input
                          type="range"
                          min="0"
                          max="1"
                          step="0.05"
                          value={selectedEffect.opacity}
                          disabled={!editable || selectedElements.length !== 1}
                          {...rangeGestureProps}
                          onChange={(event) => updateVisualEffect(selectedEffect.id, { opacity: Number(event.target.value) })}
                          aria-label="Effect opacity"
                        />
                      </label>
                    </div>
                  )}
                  {selectedElements.length > 1 && (
                    <span className="text-xs text-violet-300">Select one layer to edit its visual effects.</span>
                  )}
                </InspectorAccordion>

                <InspectorAccordion
                  title="Animation"
                  badge={selectedElements.length === 1 ? `${activeTracks.length} TRACKS` : "1 LAYER"}
                  open={openSections.animation}
                  onToggle={() => toggleSection("animation")}
                >
                  <div className="flex gap-2">
                    <label className="flex-1 min-w-0">
                      <span className="sr-only">Animation preset</span>
                      <select
                        className="h-9 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 text-xs text-slate-100"
                        value={presetToAdd}
                        disabled={!editable || selectedElements.length !== 1 || activeTracks.length >= MAX_ANIMATION_TRACKS}
                        aria-label="Animation preset"
                        onChange={(event) => {
                          if (isMotionPresetId(event.target.value)) setPresetToAdd(event.target.value);
                        }}
                      >
                        {(["ENTRY", "CONTINUOUS", "EXIT"] as const).map((category) => (
                          <optgroup key={category} label={category}>
                            {MOTION_PRESETS.filter((preset) => preset.category === category).map((preset) => (
                              <option key={preset.id} value={preset.id}>{preset.name}</option>
                            ))}
                          </optgroup>
                        ))}
                      </select>
                    </label>
                    <button
                      className="btn-aurora !min-h-[36px] !px-3 !text-xs"
                      disabled={!editable || selectedElements.length !== 1 || activeTracks.length >= MAX_ANIMATION_TRACKS}
                      onClick={() => addAnimationTrack(presetToAdd)}
                    >
                      <Plus size={14} /> Add
                    </button>
                  </div>

                  <label className="flex items-center justify-between gap-2 text-xs text-slate-300">
                    <span>Playback order</span>
                    <select
                      className="h-8 rounded-lg border border-slate-700 bg-slate-950 px-2 text-xs text-slate-100"
                      value={activeMode}
                      disabled={!editable || selectedElements.length !== 1}
                      aria-label="Animation playback order"
                      onChange={(event) => {
                        const mode = event.target.value as AnimationMode;
                        send({ type: "patch-selected", patch: { animationMode: mode } });
                      }}
                    >
                      <option value="simultaneous">Together</option>
                      <option value="sequential">Sequential</option>
                    </select>
                  </label>

                  <div className="grid gap-1.5 max-h-32 overflow-y-auto">
                    {activeTracks.map((track) => (
                      <div
                        className={`flex items-center rounded-lg border px-2 py-1 ${selectedTrack?.id === track.id ? "border-violet-400 bg-violet-500/20" : "border-slate-800 bg-slate-950/60"}`}
                        key={track.id}
                      >
                        <button
                          className="flex flex-1 items-center justify-between text-left text-xs text-slate-200"
                          disabled={selectedElements.length !== 1}
                          onClick={() => setSelectedTrackId(track.id)}
                          aria-pressed={selectedTrack?.id === track.id}
                        >
                          <span className="font-medium">{getMotionPreset(track.preset).name}</span>
                          <small className="text-[11px] text-slate-400">
                            {track.duration.toFixed(2)}s · {track.repeatCount === "infinite" ? "∞" : `${track.repeatCount}×`}
                          </small>
                        </button>
                        <button
                          className="ml-2 text-slate-400 hover:text-rose-300"
                          disabled={!editable || selectedElements.length !== 1}
                          onClick={() => removeAnimationTrack(track.id)}
                          aria-label={`Remove ${getMotionPreset(track.preset).name} animation`}
                        >
                          <X size={13} />
                        </button>
                      </div>
                    ))}
                    {!activeTracks.length && (
                      <span className="text-xs text-slate-400">Add a preset to create an animation track.</span>
                    )}
                  </div>

                  {selectedTrack && (
                    <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-800 bg-slate-950/70 p-2.5 text-xs text-slate-300">
                      <label className="grid gap-1">
                        <span className="text-[11px] text-slate-400">Duration (s)</span>
                        <input
                          type="number"
                          min="0.05"
                          max="60"
                          step="0.05"
                          className="h-8 rounded-md border border-slate-700 bg-slate-900 px-2 text-slate-100"
                          value={selectedTrack.duration}
                          disabled={!editable || selectedElements.length !== 1}
                          aria-label="Animation duration"
                          onChange={(event) =>
                            updateAnimationTrack(selectedTrack.id, {
                              duration: Math.min(60, Math.max(0.05, Number(event.target.value) || 0.05)),
                            })
                          }
                        />
                      </label>
                      <label className="grid gap-1">
                        <span className="text-[11px] text-slate-400">Delay (s)</span>
                        <input
                          type="number"
                          min="0"
                          max="60"
                          step="0.05"
                          className="h-8 rounded-md border border-slate-700 bg-slate-900 px-2 text-slate-100"
                          value={selectedTrack.delay}
                          disabled={!editable || selectedElements.length !== 1}
                          aria-label="Animation delay"
                          onChange={(event) =>
                            updateAnimationTrack(selectedTrack.id, {
                              delay: Math.min(60, Math.max(0, Number(event.target.value) || 0)),
                            })
                          }
                        />
                      </label>
                      <label className="grid gap-1">
                        <span className="text-[11px] text-slate-400">Repeat count</span>
                        <input
                          type="number"
                          min="1"
                          max="100"
                          step="1"
                          className="h-8 rounded-md border border-slate-700 bg-slate-900 px-2 text-slate-100"
                          value={selectedTrack.repeatCount === "infinite" ? 1 : selectedTrack.repeatCount}
                          disabled={!editable || selectedElements.length !== 1 || selectedTrack.repeatCount === "infinite"}
                          aria-label="Animation repeat count"
                          onChange={(event) =>
                            updateAnimationTrack(selectedTrack.id, {
                              repeatCount: Math.min(100, Math.max(1, Math.round(Number(event.target.value) || 1))),
                            })
                          }
                        />
                      </label>
                      <label className="flex items-center gap-2 self-end pb-1.5">
                        <input
                          type="checkbox"
                          className="accent-violet-500"
                          checked={selectedTrack.repeatCount === "infinite"}
                          disabled={!editable || selectedElements.length !== 1}
                          onChange={(event) =>
                            updateAnimationTrack(selectedTrack.id, { repeatCount: event.target.checked ? "infinite" : 1 })
                          }
                        />
                        <span>Infinite loop</span>
                      </label>
                      <label className="grid gap-1">
                        <span className="text-[11px] text-slate-400">Direction</span>
                        <select
                          className="h-8 rounded-md border border-slate-700 bg-slate-900 px-1.5 text-slate-100"
                          value={selectedTrack.direction}
                          disabled={!editable || selectedElements.length !== 1}
                          aria-label="Animation direction"
                          onChange={(event) =>
                            updateAnimationTrack(selectedTrack.id, {
                              direction: event.target.value as AnimationTrack["direction"],
                            })
                          }
                        >
                          <option value="normal">Normal</option>
                          <option value="reverse">Reverse</option>
                          <option value="alternate">Alternate</option>
                          <option value="alternate-reverse">Alternate reverse</option>
                        </select>
                      </label>
                      <label className="grid gap-1">
                        <span className="text-[11px] text-slate-400">Easing</span>
                        <select
                          className="h-8 rounded-md border border-slate-700 bg-slate-900 px-1.5 text-slate-100"
                          value={selectedTrack.easing}
                          disabled={!editable || selectedElements.length !== 1}
                          aria-label="Animation easing curve"
                          onChange={(event) =>
                            updateAnimationTrack(selectedTrack.id, { easing: event.target.value as AnimationEasing })
                          }
                        >
                          <option value="linear">Linear</option>
                          <option value="ease-in">Ease in</option>
                          <option value="ease-out">Ease out</option>
                          <option value="ease-in-out">Ease in-out</option>
                          <option value="circ-in-out">Circ in-out</option>
                          <option value="back-out">Back out</option>
                        </select>
                      </label>
                      <label className="col-span-full flex items-center gap-2 pt-1">
                        <input
                          type="checkbox"
                          className="accent-violet-500"
                          checked={selectedTrack.reverse}
                          disabled={!editable || selectedElements.length !== 1}
                          onChange={(event) => updateAnimationTrack(selectedTrack.id, { reverse: event.target.checked })}
                        />
                        <span>Reverse</span>
                      </label>
                    </div>
                  )}

                  <label className="grid gap-1.5 text-xs text-slate-300">
                    <span className="flex justify-between">
                      <span>Layer speed</span>
                      <b className="text-violet-300">{activeElement.speed.toFixed(1)}×</b>
                    </span>
                    <input
                      type="range"
                      min="0.5"
                      max="2"
                      step="0.1"
                      className="w-full accent-violet-500"
                      value={activeElement.speed}
                      disabled={!editable}
                      {...rangeGestureProps}
                      onChange={(event) => send({ type: "patch-selected", patch: { speed: Number(event.target.value) } })}
                      aria-label="Layer animation speed"
                    />
                  </label>
                </InspectorAccordion>

                <InspectorAccordion
                  title="Arrange & Align"
                  badge={`${selectedElements.length}`}
                  open={openSections.arrange}
                  onToggle={() => toggleSection("arrange")}
                >
                  <div className="grid grid-cols-4 gap-1.5">
                    <button className="studio-icon-btn !w-full text-xs gap-1 !flex" disabled={!editable} onClick={() => send({ type: "reorder", direction: "back" })} title="Send to back">
                      <ArrowDownToLine size={13} /> Back
                    </button>
                    <button className="studio-icon-btn !w-full text-xs gap-1 !flex" disabled={!editable} onClick={() => send({ type: "reorder", direction: "backward" })} title="Send backward">
                      <ArrowDown size={13} /> Down
                    </button>
                    <button className="studio-icon-btn !w-full text-xs gap-1 !flex" disabled={!editable} onClick={() => send({ type: "reorder", direction: "forward" })} title="Bring forward">
                      <ArrowUp size={13} /> Up
                    </button>
                    <button className="studio-icon-btn !w-full text-xs gap-1 !flex" disabled={!editable} onClick={() => send({ type: "reorder", direction: "front" })} title="Bring to front">
                      <ArrowUpToLine size={13} /> Front
                    </button>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    <button className="studio-icon-btn !w-full" disabled={!editable} onClick={() => send({ type: "align", axis: "x", alignment: "start" })} aria-label="Align left"><AlignLeft size={15} /></button>
                    <button className="studio-icon-btn !w-full" disabled={!editable} onClick={() => send({ type: "align", axis: "x", alignment: "center" })} aria-label="Align horizontal center"><AlignCenterHorizontal size={15} /></button>
                    <button className="studio-icon-btn !w-full" disabled={!editable} onClick={() => send({ type: "align", axis: "x", alignment: "end" })} aria-label="Align right"><AlignRight size={15} /></button>
                    <button className="studio-icon-btn !w-full" disabled={!editable} onClick={() => send({ type: "align", axis: "y", alignment: "start" })} aria-label="Align top"><AlignLeft size={15} className="rotate-90" /></button>
                    <button className="studio-icon-btn !w-full" disabled={!editable} onClick={() => send({ type: "align", axis: "y", alignment: "center" })} aria-label="Align vertical center"><AlignCenterVertical size={15} /></button>
                    <button className="studio-icon-btn !w-full" disabled={!editable} onClick={() => send({ type: "align", axis: "y", alignment: "end" })} aria-label="Align bottom"><AlignRight size={15} className="rotate-90" /></button>
                    <button className="studio-icon-btn !w-full" disabled={!editable || selectedElements.length < 3} onClick={() => send({ type: "distribute", axis: "x" })} aria-label="Distribute horizontally"><AlignHorizontalDistributeCenter size={15} /></button>
                    <button className="studio-icon-btn !w-full" disabled={!editable || selectedElements.length < 3} onClick={() => send({ type: "distribute", axis: "y" })} aria-label="Distribute vertically"><AlignVerticalDistributeCenter size={15} /></button>
                  </div>
                </InspectorAccordion>
              </>
            ) : (
              <div className="mt-4 flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-700 p-8 text-center">
                <Layers3 size={24} className="text-violet-400 mb-2" />
                <b className="text-sm text-slate-100">No layer selected</b>
                <p className="mt-1 text-xs text-slate-400">
                  Add an emoji, text, sticker, or shape from the left panel.
                </p>
              </div>
            )}
          </aside>
        </div>

        {shareUrl && (
          <ShareDialog
            shareUrl={shareUrl}
            projectName={state.project.name}
            isLocalOrigin={isLocalShareOrigin}
            onClose={closeShareDialog}
          />
        )}

        <AnimatePresence>
          {toast && (
            <motion.div
              className="toast"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
            >
              <span className="grid h-5 w-5 place-items-center rounded-full bg-violet-500 text-white">
                <Check size={12} />
              </span>
              {toast}
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </MotionConfig>
  );
}
