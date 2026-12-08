"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { motion, MotionConfig } from "motion/react";
import {
  ArrowRight,
  ArrowUpRight,
  BookmarkPlus,
  Clock3,
  Command,
  CopyPlus,
  Download,
  Heart,
  Layers3,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Smile,
  Sparkles,
  Trash2,
  Upload,
  WandSparkles,
  X,
} from "lucide-react";
import { useProjects } from "@/hooks/use-projects";
import { usePreferences } from "@/hooks/use-preferences";
import { editorHref, savedProjectHref } from "@/lib/links";
import { MAX_PROJECT_FILE_BYTES } from "@/lib/project-schema";
import { isSafeBlobUrl, sanitizeFilename } from "@/lib/security";
import { exportProjectJson, getProjectThumbnail, importProjectJson } from "@/lib/storage";
import { EMOJI_TEMPLATES, TEMPLATE_CATEGORIES } from "@/lib/templates";
import { ANIMATION_PRESETS, INITIAL_PROJECT } from "@/lib/presets";
import type { EmojiTemplate } from "@/lib/templates";
import type { EmojiProject, ProjectDraft } from "@/types/emoji";

function templateHref(template: EmojiTemplate) {
  return editorHref({ ...template, speed: 1 });
}

function projectDraft(project: EmojiProject): ProjectDraft {
  return {
    name: project.name,
    emoji: project.emoji,
    background: project.background,
    animation: project.animation,
    speed: project.speed,
    timelineDuration: project.timelineDuration,
    timelineSpeed: project.timelineSpeed,
    elements: project.elements,
    canvasPreset: project.canvasPreset,
  };
}

export function Dashboard() {
  const router = useRouter();
  const searchRef = useRef<HTMLInputElement>(null);
  const importRef = useRef<HTMLInputElement>(null);
  const { projects, templates, storageError, storageWarning, create, duplicate, rename, remove, refreshTemplates, saveTemplate, removeTemplate } = useProjects();
  const [preferences, setPreferences, preferencesUnavailable] = usePreferences();
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState<(typeof TEMPLATE_CATEGORIES)[number]>("All");
  const [favoriteProjectsOnly, setFavoriteProjectsOnly] = useState(false);
  const [feedback, setFeedback] = useState<{ message: string; error: boolean } | null>(null);
  const [thumbnailUrls, setThumbnailUrls] = useState<Record<string, string>>({});
  const thumbnailUrlsRef = useRef<Record<string, string>>({});

  useEffect(() => {
    void refreshTemplates().catch((error: unknown) => {
      setFeedback({ message: error instanceof Error ? error.message : "Could not load saved templates.", error: true });
    });
  }, [refreshTemplates]);

  useEffect(() => {
    let disposed = false;
    const urls: Record<string, string> = {};
    void Promise.all(projects.map(async (project) => {
      const thumbnail = await getProjectThumbnail(project.id);
      if (thumbnail) urls[project.id] = URL.createObjectURL(thumbnail);
    })).then(() => {
      if (disposed) Object.values(urls).forEach((url) => URL.revokeObjectURL(url));
      else {
        Object.values(thumbnailUrlsRef.current).forEach((url) => URL.revokeObjectURL(url));
        thumbnailUrlsRef.current = urls;
        setThumbnailUrls(urls);
      }
    }).catch((error: unknown) => {
      Object.values(urls).forEach((url) => URL.revokeObjectURL(url));
      if (!disposed) setFeedback({ message: error instanceof Error ? error.message : "Could not load project thumbnails.", error: true });
    });
    return () => {
      disposed = true;
      Object.values(thumbnailUrlsRef.current).forEach((url) => URL.revokeObjectURL(url));
      thumbnailUrlsRef.current = {};
    };
  }, [projects]);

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

  const filteredTemplates = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return EMOJI_TEMPLATES.filter((template) => {
      const matchesCategory = activeCategory === "All" || template.category === activeCategory;
      const matchesSearch =
        !normalizedQuery ||
        `${template.name} ${template.description} ${template.emoji} ${template.category}`
          .toLowerCase()
          .includes(normalizedQuery);
      return matchesCategory && matchesSearch;
    });
  }, [activeCategory, query]);

  const filteredProjects = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    const recentOrder = new Map(preferences.recentProjectIds.map((id, index) => [id, index]));
    return projects.filter((project) => {
      const matchesSearch = !normalizedQuery
        || `${project.name} ${project.emoji} ${project.animation}`.toLowerCase().includes(normalizedQuery);
      const matchesFavorite = !favoriteProjectsOnly || preferences.favoriteProjectIds.includes(project.id);
      return matchesSearch && matchesFavorite;
    }).sort((left, right) => {
      const leftOrder = recentOrder.get(left.id);
      const rightOrder = recentOrder.get(right.id);
      if (leftOrder !== undefined || rightOrder !== undefined) return (leftOrder ?? Number.MAX_SAFE_INTEGER) - (rightOrder ?? Number.MAX_SAFE_INTEGER);
      return right.updatedAt - left.updatedAt;
    });
  }, [favoriteProjectsOnly, preferences.favoriteProjectIds, preferences.recentProjectIds, projects, query]);

  async function createAndOpen(seed: EmojiProject = INITIAL_PROJECT) {
    try {
      const project = await create(projectDraft(seed));
      router.push(savedProjectHref(project.id));
    } catch (error) {
      setFeedback({ message: error instanceof Error ? error.message : "Could not create the project.", error: true });
    }
  }

  function toggleProjectFavorite(id: string) {
    setPreferences((current) => ({
      ...current,
      favoriteProjectIds: current.favoriteProjectIds.includes(id)
        ? current.favoriteProjectIds.filter((favorite) => favorite !== id)
        : [id, ...current.favoriteProjectIds],
    }));
  }

  async function renameSavedProject(project: EmojiProject) {
    const nextName = window.prompt("Rename project", project.name);
    if (nextName === null) return;
    try {
      await rename(project.id, nextName);
      setFeedback({ message: "Project renamed.", error: false });
    } catch (error) {
      setFeedback({ message: error instanceof Error ? error.message : "Could not rename the project.", error: true });
    }
  }

  async function duplicateSavedProject(project: EmojiProject) {
    try {
      await duplicate(project.id);
      setFeedback({ message: "Project duplicated.", error: false });
    } catch (error) {
      setFeedback({ message: error instanceof Error ? error.message : "Could not duplicate the project.", error: true });
    }
  }

  async function deleteSavedProject(project: EmojiProject) {
    if (!window.confirm(`Delete “${project.name}”? This also removes its local assets and thumbnail.`)) return;
    try {
      await remove(project.id);
      setPreferences((current) => ({
        ...current,
        favoriteProjectIds: current.favoriteProjectIds.filter((id) => id !== project.id),
        recentProjectIds: current.recentProjectIds.filter((id) => id !== project.id),
      }));
      setFeedback({ message: "Project deleted from this device.", error: false });
    } catch (error) {
      setFeedback({ message: error instanceof Error ? error.message : "Could not delete the project.", error: true });
    }
  }

  function downloadProject(project: EmojiProject) {
    const url = URL.createObjectURL(exportProjectJson(project));
    try {
      const link = document.createElement("a");
      link.href = url;
      link.rel = "noopener noreferrer";
      link.download = `${sanitizeFilename(project.name, "iloveemoji-project")}.json`;
      link.click();
    } finally {
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
    setFeedback({ message: "Project JSON exported.", error: false });
  }

  async function saveAsTemplate(project: EmojiProject) {
    try {
      await saveTemplate(project, `${project.name} template`.slice(0, 80));
      setFeedback({ message: "Template saved on this device.", error: false });
    } catch (error) {
      setFeedback({ message: error instanceof Error ? error.message : "Could not save the template.", error: true });
    }
  }

  async function createFromTemplate(template: EmojiProject) {
    try {
      const project = await create(projectDraft(template));
      router.push(savedProjectHref(project.id));
    } catch (error) {
      setFeedback({ message: error instanceof Error ? error.message : "Could not create a project from this template.", error: true });
    }
  }

  async function deleteUserTemplate(id: string) {
    if (!window.confirm("Delete this saved template?")) return;
    try {
      await removeTemplate(id);
      setFeedback({ message: "Template deleted.", error: false });
    } catch (error) {
      setFeedback({ message: error instanceof Error ? error.message : "Could not delete the template.", error: true });
    }
  }

  async function importProject(file: File | undefined) {
    if (!file) return;
    try {
      if (file.size > MAX_PROJECT_FILE_BYTES) {
        throw new Error("Project files must be smaller than 5 MB.");
      }
      const project = importProjectJson(await file.text());
      const imported = await create(projectDraft(project));
      setFeedback({ message: "Project imported to this device.", error: false });
      router.push(savedProjectHref(imported.id));
    } catch (error) {
      setFeedback({ message: error instanceof Error ? error.message : "Could not import this project.", error: true });
    } finally {
      if (importRef.current) importRef.current.value = "";
    }
  }

  function autoCreateEmoji() {
    const template = EMOJI_TEMPLATES[Math.floor(Math.random() * EMOJI_TEMPLATES.length)];
    void createAndOpen({
      ...INITIAL_PROJECT,
      name: template.name,
      emoji: template.emoji,
      background: template.background,
      animation: template.animation,
    });
  }

  return (
    <MotionConfig reducedMotion="user">
      <main className="aurora-bg min-h-screen" id="dashboard-top">
        <header className="app-topbar dashboard-topbar">
          <div className="app-topbar-inner">
            <Link className="mimo-brand" href="/" aria-label="Home" title="Home">
              <span className="mimo-brand-mark">
                <Sparkles size={17} />
              </span>
              <span>
                iloveemoji<span className="mimo-brand-dot">.</span>
              </span>
            </Link>

            <nav className="pill-nav hidden md:inline-flex" aria-label="Dashboard navigation">
              <a className="pill-nav-link pill-nav-link-active" href="#dashboard-top">
                <Layers3 size={15} /> Overview
              </a>
              <a className="pill-nav-link" href="#recent-projects">
                <Clock3 size={15} /> Projects
                <span className="pill-count">{projects.length}</span>
              </a>
              <Link className="pill-nav-link" href="/library">
                <Smile size={15} /> Library
              </Link>
              <Link className="pill-nav-link" href="/editor">
                <WandSparkles size={15} /> Editor
              </Link>
            </nav>

            <div className="search-pill" role="search">
              <Search size={16} />
              <input
                ref={searchRef}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search projects, moods, templates..."
                aria-label="Search projects and templates"
              />
              {query ? (
                <button
                  type="button"
                  className="search-clear-btn"
                  onClick={() => {
                    setQuery("");
                    searchRef.current?.focus();
                  }}
                  aria-label="Clear search"
                >
                  <X size={15} />
                </button>
              ) : (
                <kbd>
                  <Command size={11} /> K
                </kbd>
              )}
            </div>

            <button type="button" className="btn-glass" onClick={() => importRef.current?.click()} aria-label="Import project JSON">
              <Upload size={15} /> <span className="hidden sm:inline">Import JSON</span>
            </button>
            <input ref={importRef} className="sr-only" type="file" accept=".json,application/json" onChange={(event) => void importProject(event.target.files?.[0])} aria-label="Import an iloveemoji project JSON file" />
            <button type="button" className="btn-aurora" onClick={() => void createAndOpen()} aria-label="New project">
              <Plus size={16} />
              <span className="hidden sm:inline">New project</span>
            </button>
          </div>
        </header>

        {(feedback || storageWarning || preferencesUnavailable) && (
          <div className={`project-feedback ${feedback?.error || preferencesUnavailable ? "project-feedback-error" : ""}`} role={feedback?.error || preferencesUnavailable ? "alert" : "status"}>
            <span>{feedback?.message ?? storageWarning ?? (preferencesUnavailable ? "Favorites could not be saved because browser preferences are unavailable." : "")}</span>
            <button type="button" onClick={() => setFeedback(null)} aria-label="Dismiss project message"><X size={14} /></button>
          </div>
        )}

        <div className="dashboard-main-wrap">
          <motion.section
            className="dash-hero-card"
            initial={{ opacity: 1, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
          >
            <div className="dash-hero-copy">
              <div className="hero-kicker">
                <Sparkles size={12} /> YOUR CREATIVE WORKSPACE
              </div>
              <h1>
                Good things start with <span>a feeling.</span>
              </h1>
              <p>
                Jump right into a blank canvas, remix a curated template, or explore 500+ Unicode emojis.
              </p>
              <div className="hero-actions">
                <button className="btn-aurora" type="button" onClick={() => void createAndOpen()}>
                  <WandSparkles size={16} /> Create something new <ArrowRight size={15} />
                </button>
                <Link className="btn-glass" href="/library">
                  <Smile size={15} /> Browse 500+ emojis
                </Link>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-slate-400">
                <span>✓ No account needed</span>
                <span>✓ Saved on your device</span>
              </div>
            </div>

            <div className="dash-hero-visual" aria-label="Animated emoji preview">
              <div className="dot-grid" aria-hidden="true" />
              <motion.div
                className="dash-orb-card"
                whileHover={{ scale: 1.05, rotate: -4 }}
                transition={{ type: "spring", stiffness: 260, damping: 16 }}
              >
                <span className="preset-float">🥹</span>
              </motion.div>
            </div>
          </motion.section>

          <section className="quick-actions-grid" aria-label="Quick creation actions">
            <button className="quick-action-tile" type="button" onClick={() => void createAndOpen()}>
              <span className="quick-action-badge bg-violet-500/20 text-violet-300 border border-violet-400/30">
                <Plus size={20} />
              </span>
              <span className="flex-1 min-w-0">
                <b>Blank canvas</b>
                <small>Start fresh in the studio</small>
              </span>
              <ArrowUpRight size={16} className="text-slate-400" />
            </button>

            <button type="button" className="quick-action-tile" onClick={autoCreateEmoji}>
              <span className="quick-action-badge bg-cyan-500/20 text-cyan-300 border border-cyan-400/30">
                <WandSparkles size={19} />
              </span>
              <span className="flex-1 min-w-0">
                <b>Auto-create emoji</b>
                <small>Build, save, and open a random mood</small>
              </span>
              <ArrowUpRight size={16} className="text-slate-400" />
            </button>

            <a className="quick-action-tile" href="#favorites">
              <span className="quick-action-badge bg-pink-500/20 text-pink-300 border border-pink-400/30">
                <Heart size={18} />
              </span>
              <span className="flex-1 min-w-0">
                <b>Pick a favorite</b>
                <small>{preferences.favorites.length} saved emojis</small>
              </span>
              <ArrowUpRight size={16} className="text-slate-400" />
            </a>
          </section>

          <section className="dash-section" id="recent-projects">
            <div className="dash-section-head">
              <div>
                <div className="eyebrow-label">Pick up where you left off</div>
                <h2>
                  Recent projects<span>.</span>
                </h2>
              </div>
              <div className="project-list-toolbar">
                <span className="text-xs text-slate-400">{filteredProjects.length} of {projects.length} projects</span>
                <button type="button" className={`filter-pill ${favoriteProjectsOnly ? "filter-pill-active" : ""}`} onClick={() => setFavoriteProjectsOnly((active) => !active)} aria-pressed={favoriteProjectsOnly}>
                  <Heart size={13} /> Favorites
                </button>
              </div>
            </div>

            {storageError && (
              <p className="mb-3 rounded-xl border border-amber-500/30 bg-amber-950/30 p-3 text-xs text-amber-200" role="alert">
                Your local project library couldn’t be loaded: {storageError}
              </p>
            )}

            {filteredProjects.length ? (
              <div className="dash-cards-grid">
                {filteredProjects.map((project) => (
                  <article className="template-card project-manage-card" key={project.id}>
                    <Link className="project-card-open-link" href={savedProjectHref(project.id)} aria-label={`Open ${project.name}`}>
                      <div className="template-card-preview" style={{ backgroundColor: project.background }}>
                        <span className="template-badge">LOCAL PROJECT</span>
                        {isSafeBlobUrl(thumbnailUrls[project.id]) ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img className="project-thumbnail-image object-cover" src={thumbnailUrls[project.id]} alt="Saved project preview" />
                        ) : (
                          <span className={`template-card-emoji preset-${project.animation}`}>{project.emoji}</span>
                        )}
                        <span className="template-card-open"><ArrowUpRight size={15} /></span>
                      </div>
                      <div className="template-card-meta">
                        <span className="min-w-0">
                          <b>{project.name}</b>
                          <small>
                            {ANIMATION_PRESETS.find((preset) => preset.id === project.animation)?.name ?? "Motion"} ·{" "}
                            {new Date(project.updatedAt).toLocaleDateString()}
                          </small>
                        </span>
                      </div>
                    </Link>
                    <div className="project-manage-actions">
                      <button type="button" className="project-favorite-button" onClick={() => toggleProjectFavorite(project.id)} aria-label={`${preferences.favoriteProjectIds.includes(project.id) ? "Remove" : "Add"} ${project.name} ${preferences.favoriteProjectIds.includes(project.id) ? "from" : "to"} favorites`} aria-pressed={preferences.favoriteProjectIds.includes(project.id)}>
                        <Heart size={15} fill={preferences.favoriteProjectIds.includes(project.id) ? "currentColor" : "none"} />
                      </button>
                      <details className="project-action-menu">
                        <summary aria-label={`Actions for ${project.name}`}><MoreHorizontal size={17} /></summary>
                        <div className="project-action-menu-items">
                          <button type="button" onClick={() => void renameSavedProject(project)}><Pencil size={14} /> Rename</button>
                          <button type="button" onClick={() => void duplicateSavedProject(project)}><CopyPlus size={14} /> Duplicate</button>
                          <button type="button" onClick={() => downloadProject(project)}><Download size={14} /> Export JSON</button>
                          <button type="button" onClick={() => void saveAsTemplate(project)}><BookmarkPlus size={14} /> Save as template</button>
                          <button type="button" className="project-delete-action" onClick={() => void deleteSavedProject(project)}><Trash2 size={14} /> Delete</button>
                        </div>
                      </details>
                    </div>
                  </article>
                ))}
                <button type="button" className="template-card justify-center items-center text-center border-dashed min-h-[210px]" onClick={() => void createAndOpen()}>
                  <span className="quick-action-badge bg-violet-500/20 text-violet-300 border border-violet-400/30 mb-3">
                    <Plus size={20} />
                  </span>
                  <b className="text-sm text-slate-100">Start a new project</b>
                  <small className="text-xs text-slate-400 mt-1">Make a whole new mood</small>
                </button>
              </div>
            ) : projects.length > 0 ? (
              <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-slate-700/80 p-10 text-center">
                <Search size={22} className="text-violet-400" />
                <b className="text-sm text-slate-100">No projects match these filters.</b>
                <button type="button" className="btn-glass mt-2" onClick={() => { setQuery(""); setFavoriteProjectsOnly(false); }}>Clear project filters</button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-dashed border-slate-700/80 bg-slate-900/50 p-5">
                <div className="flex items-center gap-4">
                  <div className="flex -space-x-2 text-2xl">
                    <span className="grid h-10 w-10 place-items-center rounded-xl border border-slate-800 bg-slate-800">🥹</span>
                    <span className="grid h-10 w-10 place-items-center rounded-xl border border-slate-800 bg-slate-800">✨</span>
                    <span className="grid h-10 w-10 place-items-center rounded-xl border border-slate-800 bg-slate-800">🪄</span>
                  </div>
                  <div>
                    <b className="text-sm text-slate-100">Your next favorite is waiting.</b>
                    <p className="m-0 text-xs text-slate-400">
                      Saved projects show up here automatically.
                    </p>
                  </div>
                </div>
                <Link className="btn-glass" href={editorHref(INITIAL_PROJECT)}>
                  Create your first <ArrowRight size={14} />
                </Link>
              </div>
            )}
          </section>

          {templates.length > 0 && (
            <section className="dash-section" id="saved-templates">
              <div className="dash-section-head">
                <div>
                  <div className="eyebrow-label">Your reusable starting points</div>
                  <h2>Saved templates<span>.</span></h2>
                </div>
                <span className="text-xs text-slate-400">{templates.length} saved</span>
              </div>
              <div className="dash-cards-grid">
                {templates.filter((template) => !query.trim() || `${template.name} ${template.project.emoji}`.toLowerCase().includes(query.trim().toLowerCase())).map((template) => (
                  <article className="template-card project-manage-card" key={template.id}>
                    <button type="button" className="project-card-open-link" onClick={() => void createFromTemplate(template.project)} aria-label={`Create a project from ${template.name}`}>
                      <div className="template-card-preview" style={{ backgroundColor: template.project.background }}>
                        <span className="template-badge">YOUR TEMPLATE</span>
                        <span className={`template-card-emoji preset-${template.project.animation}`}>{template.project.emoji}</span>
                        <span className="template-card-open"><ArrowUpRight size={15} /></span>
                      </div>
                      <div className="template-card-meta">
                        <span className="min-w-0">
                          <b>{template.name}</b>
                          <small>Saved {new Date(template.updatedAt).toLocaleDateString()}</small>
                        </span>
                      </div>
                    </button>
                    <div className="project-manage-actions">
                      <button type="button" className="project-create-from-template" onClick={() => void createFromTemplate(template.project)}>
                        <Plus size={14} /> Use template
                      </button>
                      <button type="button" className="project-favorite-button project-delete-action" onClick={() => void deleteUserTemplate(template.id)} aria-label={`Delete ${template.name}`}>
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}

          <section className="dash-section" id="templates">
            <div className="dash-section-head">
              <div>
                <div className="eyebrow-label">A good place to begin</div>
                <h2>
                  Made for this mood<span>.</span>
                </h2>
              </div>
              <span className="text-xs text-slate-400">{filteredTemplates.length} ideas</span>
            </div>

            <div className="filter-pill-row" role="group" aria-label="Filter templates by category">
              {TEMPLATE_CATEGORIES.map((category) => (
                <button
                  key={category}
                  className={`filter-pill ${activeCategory === category ? "filter-pill-active" : ""}`}
                  onClick={() => setActiveCategory(category)}
                  aria-pressed={activeCategory === category}
                >
                  {category}
                </button>
              ))}
            </div>

            {filteredTemplates.length ? (
              <div className="dash-cards-grid">
                {filteredTemplates.map((template) => (
                  <Link className="template-card" href={templateHref(template)} key={template.id}>
                    <div className="template-card-preview" style={{ backgroundColor: template.background }}>
                      <span className="template-badge">{template.category.toUpperCase()}</span>
                      <span className={`template-card-emoji preset-${template.animation}`}>{template.emoji}</span>
                      <span className="template-card-open">
                        <ArrowUpRight size={15} />
                      </span>
                    </div>
                    <div className="template-card-meta">
                      <span className="min-w-0">
                        <b>{template.name}</b>
                        <small>{template.description}</small>
                      </span>
                      <span className="template-motion-pill">{template.animation}</span>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-slate-700/80 p-10 text-center">
                <Search size={22} className="text-violet-400" />
                <b className="text-sm text-slate-100">No matches for “{query}”</b>
                <span className="text-xs text-slate-400">Try another mood or category.</span>
                <button
                  className="btn-glass mt-2"
                  onClick={() => {
                    setQuery("");
                    setActiveCategory("All");
                  }}
                >
                  Clear filters
                </button>
              </div>
            )}
          </section>

          <section className="favorites-dock" id="favorites">
            <div>
              <div className="eyebrow-label">Your shortlist</div>
              <h2 className="m-0 mt-1 text-lg font-bold">
                Always in your orbit<span className="text-violet-400">.</span>
              </h2>
              <p className="m-0 text-xs text-slate-400">Tap any emoji to open it in the editor.</p>
            </div>
            <div className="favorites-row">
              {preferences.favorites.slice(0, 8).map((emoji, index) => (
                <Link
                  key={`${emoji}-${index}`}
                  className="favorite-chip"
                  href={editorHref({ ...INITIAL_PROJECT, emoji, name: `${emoji} favorite` })}
                  aria-label={`Create project with ${emoji}`}
                >
                  {emoji}
                </Link>
              ))}
              <Link className="btn-glass" href="/library">
                <Plus size={15} /> More emoji
              </Link>
            </div>
          </section>

          <footer className="site-footer mt-10">
            <Link className="mimo-brand" href="/" aria-label="iloveemoji home">
              <span className="mimo-brand-mark">
                <Sparkles size={15} />
              </span>
              <span>
                iloveemoji<span className="mimo-brand-dot">.</span>
              </span>
            </Link>
            <nav>
              <Link href="/#how-it-works">How it works</Link>
              <Link href="/library">Library</Link>
              <Link href="/editor">Editor</Link>
            </nav>
            <span className="text-xs text-slate-500">Made for feelings too big for one emoji.</span>
          </footer>
        </div>
      </main>
    </MotionConfig>
  );
}
