"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Clock3,
  Heart,
  Layers3,
  Plus,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { useProjects } from "@/hooks/use-projects";
import { usePreferences } from "@/hooks/use-preferences";
import { editorHref } from "@/lib/links";
import { EMOJI_LIBRARY, EMOJI_LIBRARY_CATEGORIES, type EmojiLibraryCategory, type EmojiLibraryEntry } from "@/lib/emoji-library";
import { INITIAL_PROJECT } from "@/lib/presets";
import type { EmojiProject } from "@/types/emoji";

type LibraryFilter = "All emojis" | "Recently used" | "Favorites" | EmojiLibraryCategory;
type LibraryItem = EmojiLibraryEntry & { project?: EmojiProject };

const QUICK_FILTERS: LibraryFilter[] = ["All emojis", "Recently used", "Favorites", ...EMOJI_LIBRARY_CATEGORIES];

export function EmojiLibrary() {
  const searchRef = useRef<HTMLInputElement>(null);
  const { projects, storageError } = useProjects();
  const [preferences, setPreferences] = usePreferences();
  const [query, setQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<LibraryFilter>("All emojis");
  const [activeEntry, setActiveEntry] = useState<LibraryItem>(EMOJI_LIBRARY[0]);
  const [selectedEmojis, setSelectedEmojis] = useState<string[]>([]);

  useEffect(() => {
    function handleSearchShortcut(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchRef.current?.focus();
      }
    }

    window.addEventListener("keydown", handleSearchShortcut);
    return () => window.removeEventListener("keydown", handleSearchShortcut);
  }, []);

  const customEntries = useMemo<LibraryItem[]>(() => projects.map((project) => ({
    id: `project-${project.id}`,
    emoji: project.emoji,
    name: project.name,
    category: "Custom creations",
    tags: [project.animation, "saved", "custom", "project"],
    project,
  })), [projects]);

  const allEntries = useMemo<LibraryItem[]>(() => [...EMOJI_LIBRARY, ...customEntries], [customEntries]);
  const uniqueEntries = useMemo(
    () => [...new Map(allEntries.map((entry) => [entry.emoji, entry])).values()],
    [allEntries],
  );
  const entryByEmoji = useMemo<Map<string, LibraryItem>>(
    () => new Map(allEntries.map((entry) => [entry.emoji, entry])),
    [allEntries],
  );

  const filteredEntries = useMemo(() => {
    let entries: LibraryItem[];
    if (activeFilter === "Recently used") {
      entries = preferences.recentEmoji.flatMap((emoji) => {
        const entry = entryByEmoji.get(emoji);
        return entry ? [entry] : [];
      });
    } else if (activeFilter === "Favorites") {
      entries = preferences.favorites.flatMap((emoji) => {
        const entry = entryByEmoji.get(emoji);
        return entry ? [entry] : [];
      });
    } else if (activeFilter === "All emojis") {
      entries = uniqueEntries;
    } else {
      entries = allEntries.filter((entry) => entry.category === activeFilter);
    }

    const search = query.trim().toLocaleLowerCase();
    if (!search) return entries;
    return entries.filter((entry) =>
      `${entry.emoji} ${entry.name} ${entry.category} ${entry.tags.join(" ")}`
        .toLocaleLowerCase()
        .includes(search),
    );
  }, [activeFilter, allEntries, entryByEmoji, preferences.favorites, preferences.recentEmoji, query, uniqueEntries]);

  const visibleSelection = selectedEmojis.length > 0 ? selectedEmojis : [activeEntry.emoji];
  const combination = visibleSelection.join(" ");
  const quickEntry = selectedEmojis.length === 1
    ? entryByEmoji.get(selectedEmojis[0]) ?? activeEntry
    : activeEntry;
  const quickAddProject: EmojiProject = visibleSelection.length === 1 && quickEntry.project
    ? quickEntry.project
    : {
        ...INITIAL_PROJECT,
        emoji: combination,
        name: visibleSelection.length > 1 ? `${visibleSelection.length} emoji combination` : quickEntry.name,
      };

  function recordRecent(emoji: string) {
    setPreferences((current) => ({
      ...current,
      recentEmoji: [emoji, ...current.recentEmoji.filter((recent) => recent !== emoji)].slice(0, 24),
    }));
  }

  function toggleSelected(emoji: string) {
    setSelectedEmojis((current) =>
      current.includes(emoji) ? current.filter((value) => value !== emoji) : [...current, emoji],
    );
    recordRecent(emoji);
  }

  function toggleFavorite(emoji: string) {
    setPreferences((current) => ({
      ...current,
      favorites: current.favorites.includes(emoji)
        ? current.favorites.filter((favorite) => favorite !== emoji)
        : [emoji, ...current.favorites],
    }));
  }

  function setFilter(filter: LibraryFilter) {
    setActiveFilter(filter);
    setSelectedEmojis([]);
  }

  function chooseEntry(entry: LibraryItem) {
    setActiveEntry(entry);
    recordRecent(entry.emoji);
  }

  return (
    <MotionConfig reducedMotion="user">
      <main className="aurora-bg min-h-screen library-page">
        <header className="app-topbar">
          <div className="app-topbar-inner">
            <div className="flex items-center gap-3">
              <Link className="btn-glass !min-h-[38px] !px-3" href="/dashboard" aria-label="Back to workspace" title="Back to workspace">
                <ArrowLeft size={16} />
                <span className="hidden sm:inline">Workspace</span>
              </Link>
              <span className="hidden md:inline text-sm font-semibold text-slate-200">Emoji library</span>
            </div>

            <div className="search-pill">
              <Search size={16} aria-hidden="true" />
              <input
                ref={searchRef}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search 500+ emojis..."
                aria-label="Search the emoji library"
              />
              {query && (
                <button className="search-clear-btn" aria-label="Clear search" onClick={() => { setQuery(""); searchRef.current?.focus(); }}>
                  <X size={15} />
                </button>
              )}
              <kbd className="hidden sm:inline-flex">⌘ K</kbd>
            </div>

            <Link className="btn-aurora !min-h-[38px]" href={editorHref(quickAddProject)}>
              <Sparkles size={15} />
              <span>Open editor</span>
              <ArrowUpRight size={14} />
            </Link>
          </div>
        </header>

        <div className="library-shell">
          <aside className="library-sidebar-card">
            <div className="flex items-center gap-3 pb-4 mb-4 border-b border-slate-800">
              <div className="grid h-9 w-9 place-items-center rounded-xl bg-violet-500/20 text-violet-300 border border-violet-400/30">
                <Layers3 size={17} />
              </div>
              <div>
                <b className="block text-sm text-slate-100">Collection</b>
                <small className="text-xs text-slate-400">{uniqueEntries.length} emojis</small>
              </div>
            </div>

            <nav className="grid gap-1" aria-label="Emoji library filters">
              {QUICK_FILTERS.map((filter) => {
                const count = filter === "All emojis"
                  ? uniqueEntries.length
                  : filter === "Recently used"
                    ? preferences.recentEmoji.length
                    : filter === "Favorites"
                      ? preferences.favorites.length
                      : filter === "Custom creations"
                        ? customEntries.length
                        : allEntries.filter((entry) => entry.category === filter).length;
                const active = activeFilter === filter;
                return (
                  <button
                    key={filter}
                    className={`library-filter-btn ${active ? "library-filter-btn-active" : ""}`}
                    onClick={() => setFilter(filter)}
                    aria-pressed={active}
                  >
                    {filter === "All emojis" ? <Layers3 size={15} /> : filter === "Recently used" ? <Clock3 size={15} /> : filter === "Favorites" ? <Heart size={15} /> : <span className="h-1.5 w-1.5 rounded-full bg-violet-400/80" />}
                    <span className="flex-1 truncate">{filter}</span>
                    <small className="text-xs text-slate-400">{count}</small>
                  </button>
                );
              })}
            </nav>

            <div className="mt-5 rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-xs text-slate-400">
              <b className="block text-violet-300 mb-1">Unicode, as text.</b>
              <p className="m-0 leading-relaxed">Standard Unicode characters rendered by your device’s font.</p>
            </div>
          </aside>

          <section className="min-w-0">
            <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
              <div>
                <div className="eyebrow-label">The feeling finder · {uniqueEntries.length} options</div>
                <h1 className="m-0 mt-1 text-3xl font-bold tracking-tight">
                  {activeFilter}<span className="text-violet-400">.</span>
                </h1>
                <p className="m-0 mt-1 text-sm text-slate-400">
                  {activeFilter === "Custom creations"
                    ? "Your saved projects, all gathered in one place."
                    : "Tap a face to preview it, or click + to build a combination."}
                </p>
              </div>
              <div className="rounded-full border border-slate-800 bg-slate-900/80 px-3 py-1 text-xs text-slate-300">
                <span className="font-bold text-violet-300">{filteredEntries.length}</span> {filteredEntries.length === 1 ? "emoji" : "emojis"}
              </div>
            </div>

            {storageError && (
              <p className="mb-4 rounded-xl border border-amber-500/30 bg-amber-950/30 p-3 text-xs text-amber-200" role="alert">
                Your saved creations couldn&apos;t be loaded: {storageError}
              </p>
            )}

            {activeFilter === "Custom creations" && customEntries.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-700/80 bg-slate-900/40 p-12 text-center">
                <span className="text-4xl mb-3">✨</span>
                <b className="text-base text-slate-100">Your creations will live here.</b>
                <p className="mt-1 mb-4 max-w-xs text-sm text-slate-400">
                  Save a project in the editor and it becomes part of your personal library.
                </p>
                <Link className="btn-aurora" href="/editor">
                  <Plus size={15} /> Make a creation
                </Link>
              </div>
            ) : filteredEntries.length ? (
              <div className="library-grid" aria-live="polite">
                {filteredEntries.map((entry) => {
                  const isFavorite = preferences.favorites.includes(entry.emoji);
                  const isSelected = selectedEmojis.includes(entry.emoji);
                  const isActive = activeEntry.id === entry.id;
                  return (
                    <motion.article
                      className={`library-card ${isActive ? "library-card-active" : ""} ${isSelected ? "library-card-selected" : ""}`}
                      key={entry.id}
                      whileHover={{ y: -2 }}
                      whileTap={{ scale: 0.97 }}
                    >
                      <button
                        className="library-card-main"
                        onClick={() => chooseEntry(entry)}
                        aria-label={`Preview ${entry.name}, ${entry.emoji}`}
                        aria-pressed={isActive}
                      >
                        <span className="library-card-emoji">{entry.emoji}</span>
                        <span className="library-card-name">{entry.name}</span>
                      </button>
                      <button
                        className={`library-card-icon-btn library-card-fav ${isFavorite ? "is-on" : ""}`}
                        onClick={() => toggleFavorite(entry.emoji)}
                        aria-label={`${isFavorite ? "Remove" : "Add"} ${entry.name} ${isFavorite ? "from" : "to"} favorites`}
                      >
                        <Heart size={13} fill={isFavorite ? "currentColor" : "none"} />
                      </button>
                      <button
                        className={`library-card-icon-btn library-card-add ${isSelected ? "is-on" : ""}`}
                        onClick={() => toggleSelected(entry.emoji)}
                        aria-label={`${isSelected ? "Remove" : "Add"} ${entry.name} ${isSelected ? "from" : "to"} combination`}
                      >
                        {isSelected ? <Check size={13} /> : <Plus size={13} />}
                      </button>
                    </motion.article>
                  );
                })}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-700/80 p-12 text-center">
                <Search size={24} className="text-violet-400 mb-3" />
                <b className="text-base text-slate-100">No emoji found for “{query}”</b>
                <p className="mt-1 mb-4 text-sm text-slate-400">Try a different word, feeling, or category.</p>
                <button className="btn-glass" onClick={() => { setQuery(""); setFilter("All emojis"); }}>
                  Clear search
                </button>
              </div>
            )}
          </section>

          <aside className="library-inspector-card">
            <div className="flex items-center justify-between text-xs font-bold tracking-wider text-slate-400">
              <span>LIVE PREVIEW</span>
              <span className="inline-flex items-center gap-1.5 text-cyan-300">
                <span className="h-2 w-2 rounded-full bg-cyan-400 shadow-[0_0_8px_#22d3ee]" /> READY
              </span>
            </div>

            <div className="inspector-stage" aria-label={`Preview ${combination}`}>
              <AnimatePresence mode="popLayout">
                {visibleSelection.map((emoji, index) => (
                  <motion.span
                    key={`${emoji}-${index}`}
                    initial={{ scale: 0.6, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.6, opacity: 0 }}
                    transition={{ type: "spring", stiffness: 360, damping: 20 }}
                    style={{ fontSize: visibleSelection.length > 1 ? "52px" : "86px", lineHeight: 1 }}
                  >
                    {emoji}
                  </motion.span>
                ))}
              </AnimatePresence>
            </div>

            <div className="mt-4 pb-3 border-b border-slate-800">
              <span className="text-[11px] font-bold tracking-wider text-violet-300 uppercase">
                {selectedEmojis.length > 1 ? "Your combination" : quickEntry.category}
              </span>
              <h2 className="m-0 mt-1 text-lg font-bold truncate">
                {selectedEmojis.length > 1 ? "Your combination" : quickEntry.name}
                <span className="text-violet-400">.</span>
              </h2>
              <p className="m-0 mt-1 text-xs text-slate-400">
                {selectedEmojis.length > 1
                  ? `${selectedEmojis.length} emojis together, one brand-new mood.`
                  : quickEntry.tags.slice(0, 4).join(" · ") || "A little expression, ready to go."}
              </p>
            </div>

            <div className="py-3 border-b border-slate-800">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-300">
                <span>COMBINATION</span>
                <span className="text-violet-300">{selectedEmojis.length} selected</span>
              </div>
              {selectedEmojis.length ? (
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {selectedEmojis.map((emoji, index) => (
                    <button
                      key={`${emoji}-${index}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-base"
                      onClick={() => setSelectedEmojis((current) => current.filter((value) => value !== emoji))}
                      aria-label={`Remove ${emoji} from combination`}
                    >
                      {emoji}
                      <X size={12} className="text-slate-400" />
                    </button>
                  ))}
                  <button
                    className="ml-auto text-xs text-slate-400 hover:text-white"
                    onClick={() => setSelectedEmojis([])}
                  >
                    Clear
                  </button>
                </div>
              ) : (
                <p className="m-0 mt-2 text-xs text-slate-400">
                  Click + on emoji cards to combine multiple emojis.
                </p>
              )}
            </div>

            <div className="mt-4 grid gap-2">
              <Link href={editorHref(quickAddProject)} className="btn-aurora w-full">
                <Sparkles size={15} />
                Add {selectedEmojis.length > 1 ? "combination" : "to editor"}
                <ArrowUpRight size={15} />
              </Link>
              {activeEntry.project && selectedEmojis.length === 0 && (
                <Link href={editorHref(activeEntry.project)} className="btn-glass w-full">
                  <ArrowUpRight size={14} /> Open saved project
                </Link>
              )}
            </div>

            <div className="mt-4 pt-3 border-t border-slate-800">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-400">
                <span>RECENTLY USED</span>
                <button
                  className="text-xs text-slate-400 hover:text-white"
                  onClick={() => setPreferences((current) => ({ ...current, recentEmoji: [] }))}
                >
                  Clear
                </button>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {preferences.recentEmoji.slice(0, 8).map((emoji, index) => {
                  const entry = entryByEmoji.get(emoji);
                  return (
                    <button
                      key={`${emoji}-${index}`}
                      className="grid h-8 w-8 place-items-center rounded-lg border border-slate-800 bg-slate-900 text-lg hover:border-violet-400"
                      onClick={() => entry && chooseEntry(entry)}
                      aria-label={`Preview recent ${emoji}`}
                    >
                      {emoji}
                    </button>
                  );
                })}
                {preferences.recentEmoji.length === 0 && (
                  <span className="text-xs text-slate-500">No recent emoji yet.</span>
                )}
              </div>
            </div>
          </aside>
        </div>
      </main>
    </MotionConfig>
  );
}
