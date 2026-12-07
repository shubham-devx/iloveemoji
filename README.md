# iloveemoji — Animated Emoji Studio

iloveemoji is a client-side creative studio for composing, animating, previewing, saving, and exporting emoji-based artwork. The project is built as a responsive web app; it does not require an account, application server, database service, paid API, or paid animation library.

This README is also the project handoff for future contributors and coding agents. Read it before changing persistence, project imports/exports, or branding.

## Product and design goals

- Premium, playful creative-software experience with a dark-first palette (background `#0B1020`, primary `#8B5CF6`, secondary `#06B6D4`, surface `#151C2E`, text `#F8FAFC`) and Inter typography.
- Responsive layouts for the landing page, dashboard, emoji library, and editor.
- Accessible controls, reduced-motion support, local-first storage, and clear feedback for storage/import errors.
- Emoji glyphs are Unicode text rendered by the user's platform font. They are not represented as custom animated 3D assets.

## Technology

- Next.js 15 App Router and React 19
- TypeScript (strict type checking)
- Tailwind CSS and project-specific CSS
- Motion (`motion` package), native Web APIs, SVG, CSS, and Canvas 2D
- Lucide React icons
- IndexedDB for projects and larger local data; LocalStorage for small preferences
- Vitest for focused unit tests

There is no Supabase, Firebase, PostgreSQL, mandatory authentication, or required backend.

## Routes

- `/` — branded landing page, animated hero, emoji showcase, feature/animation sections, templates, how-it-works, and footer.
- `/dashboard` — local project workspace, recent projects, search, favorites, quick creation actions, and template filters.
- `/library` — searchable Unicode emoji catalog, categories, large preview, favorites, recent items, combinations, and editor actions.
- `/editor` — layered editor with canvas, element controls, animation timeline, effects, project management, and export.

Editor URLs can carry an initial emoji, background, animation, speed, project name, and timeline settings so a shared link can recreate a starting composition.

## Implemented functionality

### Emoji library

- `data/emoji-library.json` contains 549 unique built-in Unicode emoji characters with local labels and search keywords.
- Catalog categories include smileys, love, emotions, reactions, celebration, animals, food, objects, symbols, and gaming. Custom creations are represented through local user content.
- Search, category filters, favorites, recently used items, multi-selection/combinations, preview, and quick-add-to-editor are implemented.
- Catalog content is local JSON; the app does not fetch an external emoji API.

### Editor

- Responsive editor with an emoji/sticker/text/shape/effects/background tool area, interactive canvas, and layer inspector.
- Multiple editable layers support moving, resizing, rotating, scaling, opacity, color, shadow/glow/blur, visibility, lock state, duplication, deletion, and ordering.
- Canvas presets: square, portrait, landscape, and full-screen.
- Undo/redo, copy/paste, alignment/distribution, zoom/fit, keyboard shortcuts, and live preview are implemented.
- Background customization and element controls update the composition immediately.

### Animation

- Presets cover entry, continuous, and exit motion (including zoom, bounce, fade, slide, pop, elastic, floating, pulse, shake, swing, rotate, wobble, heartbeat, jelly, breathing, shrink, explode, and disappear).
- Per-layer animation tracks support sequential or simultaneous playback, duration, delay, repeat count/infinite loop, reverse, direction, easing, and playback speed.
- A shared timeline provides play/pause and scrubbing. Animation frames are sampled from timeline time so playback is independent of render-frame rate.
- The animation engine and animated layer renderer coordinate transforms to avoid competing animations and clean up scheduled work on unmount.

### Visual effects

- Particle effects include confetti, floating hearts, sparkles, fireworks, bubbles, stars, and decorative smoke-like particles.
- Layer effects include glow, neon outline, gradient overlay, background blur, and motion trails.
- Effect settings expose count, speed, direction, size, intensity, color, duration, and opacity where applicable.
- Rendering is capped (30 FPS and 360 total particles) and respects reduced-motion preferences.

### Projects and local persistence

- Create, rename, duplicate, delete, favorite, search, autosave, manually save, and recover projects.
- Project thumbnails and user-created templates are stored locally. IndexedDB also has stores for projects, templates, assets, thumbnails, recovery drafts, and quarantined corrupt records.
- Project data is validated and versioned. Current project schema is version 2; legacy version 1 records are migrated on read.
- Import/export project JSON; imports are size-limited and validated before use. Corrupt records are preserved in quarantine rather than repeatedly breaking the project list.
- IndexedDB failures, blocked upgrades, quota exhaustion, and corrupt data are surfaced as storage errors.
- LocalStorage is used only for lightweight preferences such as emoji/project favorites and recents.

**Compatibility note:** Keep the existing IndexedDB database name `emoji-studio`, LocalStorage preference key `emoji-studio-preferences`, and JSON format identifier `mimo-emoji-project`. They are legacy internal identifiers, not visible brand names. Changing them without a migration would make existing local projects or exported files inaccessible. The `mimo-*` CSS classes and animation keyframe names are internal styling/implementation names; user-visible branding is iloveemoji.

### Export and sharing

- Export a still PNG, a self-contained animated SVG, or project JSON.
- Import project JSON and restore validated project data.
- Share a URL that restores editor starting settings.
- Browser downloads are generated locally; no upload service is required.
- PNG and animated SVG downloads were observed in an earlier local browser check. JSON download/import was not confirmed in that check and should be tested before calling all download flows verified.

## Architecture map

- `app/` — App Router routes, metadata, and global styles.
- `components/landing/landing-page.tsx` — landing page and motion showcase.
- `components/dashboard/dashboard.tsx` — project workspace and template discovery.
- `components/library/emoji-library.tsx` — searchable emoji catalog UI.
- `components/studio/studio.tsx` — editor shell, project lifecycle, and export actions.
- `components/studio/animated-layer-motion.tsx` — animated layer rendering.
- `components/studio/effect-canvas.tsx` — Canvas 2D visual effects.
- `hooks/use-projects.ts` — React integration for IndexedDB projects/templates/recovery.
- `hooks/use-preferences.ts` — React integration for LocalStorage preferences.
- `lib/storage.ts` — IndexedDB database lifecycle, CRUD, recovery, thumbnails, assets, and quarantine.
- `lib/project-schema.ts` — schema validation, migration, import parsing, and JSON serialization.
- `lib/editor-state.ts` — editor state transitions and history operations.
- `lib/animation-engine.ts` — motion presets, track validation, timeline resolution, and frame sampling.
- `lib/visual-effects.ts` — effect definitions, validation, and performance constraints.
- `lib/export.ts` — image/SVG export helpers.
- `lib/security.ts` — safe parsing and input/identifier validation.
- `data/emoji-library.json` — bundled Unicode catalog.
- `types/` — shared project, animation, and editor types.
- `tests/` — catalog, editor state, animation, effects, project schema, and security tests.
- `LICENSES.md` and `licenses/` — provenance and font licensing information.

## Run and validate locally

Requirements: a supported Node.js/npm installation.

```bash
npm install
npm run dev
```

Quality commands:

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

The test script runs the Vitest suite in `tests/`. ESLint ignores generated `.tsupgrader/` runtime-validation artifacts. There is one existing unused-import warning in `components/studio/effect-canvas.tsx`; lint exits successfully.

## Current handoff status — 2026-12-07

- Public branding, route metadata, package name, user-facing import/export labels, and README use **iloveemoji**.
- After the rename, `npm run typecheck` passed and `npm test` passed (6 test files, 21 tests). `npm run lint` passed with the warning noted above.
- The dashboard hero now server-renders at full opacity and only animates its vertical entrance, so it remains visible if client animation code does not initialize.
- Next.js development CSP now allows `unsafe-eval` only in development for webpack/React Refresh; production CSP does not include it. The dashboard returned HTTP 200 with visible hero markup after this change.
- The live `/dashboard` page on port 3000 was observed showing iloveemoji branding. Another shared browser page on port 3001 still showed the old Mimo editor title; treat that as a potentially stale/different server and confirm process ownership before stopping or changing either server.
- A production build passed before the final branding rename, but was not rerun afterward because a dev server was active and the user chose non-disruptive checks only. Run a fresh production build before deployment.
- Vercel was selected as the hosting target, but no deployment has been performed and no Vercel project link/configuration is present in this workspace.
- The remaining verification items are a post-rename production build, JSON export/import in a browser, and a deployment from the user's authorized Vercel environment.

Suggested pre-deployment sequence:

1. Confirm ownership and stop the relevant development server, or use an isolated build output/worktree.
2. Run `npm run build`.
3. In a browser, create a temporary project, export JSON, confirm the downloaded file parses/imports, and clean up the temporary project.
4. Deploy through the user's Vercel account (for example, `npx vercel`, then `npx vercel --prod`) and verify the deployed routes and browser-local storage behavior.

Browser storage is origin-specific and device-local. Projects stored on localhost will not automatically appear on the deployed domain or another device; there is no cloud sync or account system.

## Licensing

The emoji catalog contains Unicode text characters, not third-party emoji illustrations, animated images, or 3D models. Glyph appearance and font licensing are controlled by the user's platform. The locally bundled Inter variable font is licensed under SIL Open Font License 1.1. See [LICENSES.md](./LICENSES.md) and [licenses/Inter-OFL.txt](./licenses/Inter-OFL.txt).
#   i l o v e e m o j i  
 