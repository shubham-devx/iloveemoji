"use client";

import Link from "next/link";
import { useState } from "react";
import { AnimatePresence, motion, MotionConfig, useReducedMotion } from "motion/react";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  CirclePlay,
  Heart,
  Layers3,
  MoveUpRight,
  Palette,
  Play,
  Sparkles,
  WandSparkles,
  Zap,
} from "lucide-react";
import { ANIMATION_MOTION, ANIMATION_PRESETS } from "@/lib/presets";
import { EMOJI_TEMPLATES } from "@/lib/templates";
import { editorHref } from "@/lib/links";
import type { AnimationPreset } from "@/types/emoji";

const HERO_VIBES: {
  emoji: string;
  background: string;
  animation: AnimationPreset;
  label: string;
}[] = [
  { emoji: "🥹", background: "#DCCBFF", animation: "bounce", label: "SOFT LAUNCH" },
  { emoji: "🥳", background: "#BFF2E6", animation: "wiggle", label: "MAIN CHARACTER" },
  { emoji: "😎", background: "#FDE68A", animation: "float", label: "COOL BREEZE" },
  { emoji: "💖", background: "#FBCFE8", animation: "heartbeat", label: "BIG FEELING" },
];

const FEATURE_CARDS = [
  {
    icon: Palette,
    number: "01",
    title: "Make it yours",
    copy: "Pick your emoji, dial in the color, and find the feeling. Your canvas, your rules.",
    decoration: "Aa",
  },
  {
    icon: Zap,
    number: "02",
    title: "Give it a pulse",
    copy: "Six expressive motion presets turn a tiny reaction into a whole personality.",
    decoration: "↗",
  },
  {
    icon: Layers3,
    number: "03",
    title: "Take it everywhere",
    copy: "Download crisp PNGs or share an animated SVG that stays in motion wherever it goes.",
    decoration: "SVG",
  },
];

export function LandingPage() {
  const [activeMotion, setActiveMotion] = useState<AnimationPreset>("bounce");
  const [heroIndex, setHeroIndex] = useState(0);
  const shouldReduceMotion = useReducedMotion();
  const currentPreset = ANIMATION_MOTION[activeMotion];
  const heroVibe = HERO_VIBES[heroIndex];
  const heroPreset = ANIMATION_MOTION[heroVibe.animation];

  return (
    <MotionConfig reducedMotion="user">
      <main className="landing-page aurora-bg">
        <div className="aurora-orb aurora-orb-violet" aria-hidden="true" />
        <div className="aurora-orb aurora-orb-cyan" aria-hidden="true" />

        <header className="landing-header">
          <div className="landing-header-inner">
            <Link className="mimo-brand" href="/" aria-label="iloveemoji home">
              <motion.span
                className="mimo-brand-mark"
                whileHover={{ rotate: 12, scale: 1.06 }}
                transition={{ type: "spring", stiffness: 360, damping: 18 }}
              >
                <Sparkles size={18} />
              </motion.span>
              <span>
                iloveemoji<span className="mimo-brand-dot">.</span>
              </span>
            </Link>

            <nav className="pill-nav" aria-label="Main navigation">
              <a className="pill-nav-link" href="#features">Why iloveemoji</a>
              <a className="pill-nav-link" href="#motion">Motion lab</a>
              <a className="pill-nav-link" href="#templates">Templates</a>
              <Link className="pill-nav-link" href="/library">Emoji library</Link>
              <Link className="pill-nav-link" href="/editor">Editor</Link>
            </nav>

            <div className="landing-nav-actions">
              <Link className="btn-glass" href="/dashboard">Workspace</Link>
              <Link
                className="btn-aurora"
                href={editorHref({ ...heroVibe, speed: 1, name: "My animated emoji" })}
              >
                Create emoji <ArrowUpRight size={15} />
              </Link>
              <details className="landing-mobile-menu">
                <summary aria-label="Open navigation menu">
                  <ChevronDown size={18} />
                </summary>
                <nav aria-label="Mobile navigation">
                  <a href="#features">Why iloveemoji</a>
                  <a href="#motion">Motion lab</a>
                  <a href="#templates">Templates</a>
                  <Link href="/library">Emoji library</Link>
                  <Link href="/dashboard">Open workspace</Link>
                  <Link href="/editor">Open editor</Link>
                </nav>
              </details>
            </div>
          </div>
        </header>

        <section className="landing-hero">
          <div className="dot-grid" aria-hidden="true" />

          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: "easeOut" }}
          >
            <div className="hero-kicker">
              <Sparkles size={13} />
              YOUR FEELINGS, IN MOTION
            </div>
            <h1 className="hero-title">
              Small emoji.
              <br />
              <span className="hero-gradient-text">Big energy.</span>
            </h1>
            <p className="hero-description">
              Turn your favorite reactions into animated little masterpieces. Simple to start, endlessly expressive, and ready to share anywhere.
            </p>
            <div className="hero-actions">
              <Link
                className="btn-aurora"
                href={editorHref({ ...heroVibe, speed: 1, name: "My animated emoji" })}
              >
                Create my emoji <ArrowRight size={16} />
              </Link>
              <Link className="btn-glass" href="/library">
                <WandSparkles size={15} /> Choose an emoji
              </Link>
              <a className="btn-glass" href="#motion">
                <Play size={14} fill="currentColor" /> Motion lab
              </a>
            </div>
            <div className="hero-proof">
              <div className="proof-faces" aria-hidden="true">
                <span>🥹</span>
                <span>😍</span>
                <span>😎</span>
                <span>✨</span>
              </div>
              <div>
                <strong>Made for the group chat</strong>
                <small>Free to create. Saved right on your device.</small>
              </div>
            </div>
          </motion.div>

          <motion.div
            className="hero-stage"
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, delay: 0.08 }}
          >
            <div className="hero-ring hero-ring-1" aria-hidden="true" />
            <div className="hero-ring hero-ring-2" aria-hidden="true" />

            <motion.button
              type="button"
              className="hero-sticker-card"
              onClick={() => setHeroIndex((current) => (current + 1) % HERO_VIBES.length)}
              animate={{ backgroundColor: heroVibe.background }}
              whileHover={{ scale: 1.025, rotate: -1.5 }}
              whileTap={{ scale: 0.97 }}
              transition={{ duration: 0.35 }}
              aria-label="Cycle preview emoji mood"
              title="Click to cycle vibe"
            >
              <div className="hero-card-top">
                <span className="hero-live-pill">
                  <span className="hero-live-dot" />
                  TAP TO CYCLE
                </span>
                <span>
                  00{heroIndex + 1} <MoveUpRight size={12} />
                </span>
              </div>

              <AnimatePresence mode="wait">
                <motion.div
                  key={heroVibe.emoji}
                  className="hero-big-emoji"
                  initial={shouldReduceMotion ? undefined : { scale: 0.65, opacity: 0, rotate: -10 }}
                  animate={shouldReduceMotion ? undefined : { ...heroPreset.animate, opacity: 1 }}
                  exit={shouldReduceMotion ? undefined : { scale: 0.7, opacity: 0 }}
                  transition={
                    shouldReduceMotion
                      ? { duration: 0 }
                      : {
                          opacity: { duration: 0.2 },
                          scale: { duration: heroPreset.duration, repeat: Infinity, ease: "easeInOut" },
                          y: { duration: heroPreset.duration, repeat: Infinity, ease: "easeInOut" },
                          rotate: { duration: heroPreset.duration, repeat: Infinity, ease: "easeInOut" },
                        }
                  }
                  role="img"
                  aria-label="Animated smiling emoji"
                >
                  {heroVibe.emoji}
                </motion.div>
              </AnimatePresence>

              <div className="hero-card-bottom">
                <span>{heroVibe.label}</span>
                <span className="hero-card-bars" aria-hidden="true">
                  <i /><i /><i /><i /><i /><i /><i />
                </span>
                <span>LOOP ∞</span>
              </div>
            </motion.button>

            <motion.div
              className="floating-badge floating-badge-tl"
              animate={shouldReduceMotion ? undefined : { y: [0, -10, 0], rotate: [-8, 4, -8] }}
              transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
              aria-hidden="true"
            >
              💖
            </motion.div>
            <motion.div
              className="floating-badge floating-badge-tr"
              animate={shouldReduceMotion ? undefined : { y: [0, 7, 0] }}
              transition={{ duration: 3.6, repeat: Infinity, ease: "easeInOut" }}
            >
              <WandSparkles size={15} className="text-violet-300" />
              <span>6 Motion Presets</span>
            </motion.div>
            <motion.div
              className="floating-badge floating-badge-bl"
              animate={shouldReduceMotion ? undefined : { y: [0, -6, 0] }}
              transition={{ duration: 3.8, repeat: Infinity, ease: "easeInOut" }}
            >
              <span className="hero-swatch-dots">
                <span style={{ background: "#8b5cf6" }} />
                <span style={{ background: "#22d3ee" }} />
                <span style={{ background: "#f472b6" }} />
                <span style={{ background: "#fde68a" }} />
              </span>
              <span>COLOR STORY</span>
            </motion.div>
            <motion.div
              className="floating-badge floating-badge-br"
              animate={shouldReduceMotion ? undefined : { y: [0, -8, 0], rotate: [6, -5, 6] }}
              transition={{ duration: 2.9, repeat: Infinity, ease: "easeInOut" }}
              aria-hidden="true"
            >
              😎
            </motion.div>
          </motion.div>
        </section>

        <section className="marquee-strip" aria-label="iloveemoji highlights">
          <div className="marquee-track">
            {Array.from({ length: 2 }, (_, row) => (
              <div className="marquee-group" key={row} aria-hidden={row === 1}>
                <span>YOUR MOOD, IN MOTION</span><i>✦</i>
                <span>NO DESIGN DEGREE NEEDED</span><i>✦</i>
                <span>500+ EMOJIS & EFFECTS</span><i>✦</i>
                <span>EXPORT PNG & ANIMATED SVG</span><i>✦</i>
              </div>
            ))}
          </div>
        </section>

        <section className="landing-section" id="features">
          <div className="section-heading">
            <div className="hero-kicker">
              <Sparkles size={12} /> A LITTLE STUDIO, A LOT OF FEELING
            </div>
            <h2>
              All the expression. <span>None of the effort.</span>
            </h2>
            <p>
              Everything you need is one click away—pick a face, add live motion & particles, and share it anywhere.
            </p>
          </div>
          <div className="bento-grid">
            {FEATURE_CARDS.map((feature, index) => {
              const Icon = feature.icon;
              return (
                <motion.article
                  className="bento-card"
                  key={feature.number}
                  initial={{ opacity: 0, y: 22 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.42, delay: index * 0.08 }}
                  whileHover={{ y: -5 }}
                >
                  <div className="bento-card-head">
                    <span>{feature.number} / STUDIO</span>
                    <Icon size={18} className="text-violet-300" />
                  </div>
                  <div className="bento-art" aria-hidden="true">
                    {feature.decoration}
                  </div>
                  <h3>{feature.title}</h3>
                  <p>{feature.copy}</p>
                  <Link className="bento-link" href="/dashboard">
                    Explore workspace <ArrowUpRight size={15} />
                  </Link>
                </motion.article>
              );
            })}
          </div>
        </section>

        <section className="motion-lab-band" id="motion">
          <div className="landing-section motion-lab-grid">
            <div className="section-heading">
              <div className="hero-kicker">
                <CirclePlay size={12} /> MEET THE MOTION LAB
              </div>
              <h2>
                Give it a <span>little pulse.</span>
              </h2>
              <p>
                A bounce, a wiggle, a whole main-character moment. Tap any motion to preview it live.
              </p>

              <div className="motion-preset-grid" role="group" aria-label="Preview animation styles">
                {ANIMATION_PRESETS.map((preset) => {
                  const isActive = activeMotion === preset.id;
                  return (
                    <motion.button
                      key={preset.id}
                      className={`motion-preset-btn ${isActive ? "motion-preset-btn-active" : ""}`}
                      onClick={() => setActiveMotion(preset.id)}
                      aria-pressed={isActive}
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                    >
                      <span className={`motion-preset-icon preset-${preset.id}`}>🥹</span>
                      <span>{preset.name}</span>
                      {isActive && <Check size={15} className="ml-auto text-violet-300" />}
                    </motion.button>
                  );
                })}
              </div>
            </div>

            <div className="motion-stage-box">
              <div className="dot-grid" aria-hidden="true" />
              <div className="motion-stage-top">
                <span className="inline-flex items-center gap-2">
                  <span className="hero-live-dot" />
                  PLAYGROUND / {activeMotion.toUpperCase()}
                </span>
                <CirclePlay size={16} />
              </div>

              <AnimatePresence mode="wait">
                <motion.div
                  className="motion-stage-emoji"
                  key={activeMotion}
                  initial={shouldReduceMotion ? undefined : { scale: 0.8, opacity: 0 }}
                  animate={shouldReduceMotion ? undefined : { ...currentPreset.animate, opacity: 1 }}
                  exit={shouldReduceMotion ? undefined : { scale: 0.8, opacity: 0 }}
                  transition={
                    shouldReduceMotion
                      ? { duration: 0 }
                      : {
                          opacity: { duration: 0.18 },
                          default: { duration: currentPreset.duration, repeat: Infinity, ease: "easeInOut" },
                        }
                  }
                >
                  🥹
                </motion.div>
              </AnimatePresence>

              <div className="motion-stage-bottom">
                <span>FEEL THE FEELING</span>
                <span>LOOPING FOREVER ∞</span>
              </div>
            </div>
          </div>
        </section>

        <section className="landing-section" id="templates">
          <div className="section-heading-row">
            <div className="section-heading">
              <div className="hero-kicker">
                <Sparkles size={12} /> START WITH A FEELING
              </div>
              <h2>
                Inspiration, <span>pre-loaded.</span>
              </h2>
              <p>Pick a ready-made mood and jump straight into the editor.</p>
            </div>
            <Link className="btn-glass" href="/dashboard#templates">
              See all templates <ArrowRight size={15} />
            </Link>
          </div>

          <div className="templates-grid-4">
            {EMOJI_TEMPLATES.slice(0, 4).map((template, index) => (
              <motion.div
                key={template.id}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.4, delay: index * 0.06 }}
              >
                <Link className="template-card" href={editorHref({ ...template, speed: 1 })}>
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
              </motion.div>
            ))}
          </div>
        </section>

        <section className="landing-section" id="how-it-works">
          <div className="section-heading">
            <div className="hero-kicker">
              <Sparkles size={12} /> TWO SIMPLE STEPS
            </div>
            <h2>
              Create fast. <span>Then make it yours.</span>
            </h2>
          </div>

          <div className="steps-grid-3 steps-grid-two">
            <div className="step-card">
              <span className="step-num">01</span>
              <h3>Create your emoji</h3>
              <p>Tap Create my emoji to open a ready-made animated design instantly.</p>
            </div>
            <div className="step-card">
              <span className="step-num">02</span>
              <h3>Download it</h3>
              <p>Tap Quick PNG for an instant download, or open Export for SVG and project options.</p>
            </div>
          </div>
        </section>

        <section className="closing-band">
          <div className="hero-kicker">
            <Heart size={12} fill="currentColor" /> NO SIGN-UP REQUIRED
          </div>
          <h2>Make something that feels like you.</h2>
          <p>Your first animated emoji is about 30 seconds away.</p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link className="btn-aurora" href={editorHref({ ...heroVibe, speed: 1, name: "My animated emoji" })}>
              Create my emoji <ArrowRight size={16} />
            </Link>
            <Link className="btn-glass" href="/library">
              Browse 500+ Emojis
            </Link>
          </div>
        </section>

        <footer className="site-footer">
          <Link className="mimo-brand" href="/" aria-label="iloveemoji home">
            <span className="mimo-brand-mark">
              <Sparkles size={16} />
            </span>
            <span>
              iloveemoji<span className="mimo-brand-dot">.</span>
            </span>
          </Link>
          <nav aria-label="Footer navigation">
            <a href="#features">About</a>
            <a href="#templates">Templates</a>
            <Link href="/library">Library</Link>
            <Link href="/dashboard">Workspace</Link>
            <Link href="/editor">Editor</Link>
          </nav>
          <span className="text-xs text-slate-500">© 2026 iloveemoji Studio</span>
        </footer>
      </main>
    </MotionConfig>
  );
}
