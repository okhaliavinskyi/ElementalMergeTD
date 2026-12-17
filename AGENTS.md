# Elemental Guardians — Merge + Tower Defense

## Overview & Stack
- **Game**: *Elemental Guardians* — pure Merge + Tower Defense (no Match-3 board) rendered on a 1080×1920 (9:16) HTML5 `<canvas>` with procedural Web Audio (`src/AudioEngine.ts`).
- **Tech Stack**: TypeScript + Vite (`base: '/elemental-merge-td/'`), zero runtime npm dependencies.
- **Deployment Target**: Cloudflare Worker `elemental-merge-td` (`wrangler.jsonc`), served at `https://onlineboard.fun/elemental-merge-td/`.

## Key Files
- `src/Game.ts` — main game loop, arena combat, egg summoning/hatching, 3-dragon merge selection & evolution preview, HUD, waves, tutorial/FTUE.
- `src/DragonRegistry.ts` — 5 Tier-1 elemental dragons (`fire`, `water`, `nature`, `light`, `dark`), 15 Tier-2 pair/triple hybrids, and Tier-3 evolutions.
- `src/AssetManager.ts` & `src/SpriteSheetAutoSlicer.ts` — WebP sprite sheet loading and automatic 4×3 / 6×3 frame slicing.
- `src/PathSpline.ts`, `src/constants.ts`, `src/types.ts`, `src/Storage.ts` — spline pathing, constants, types, and persistence.
- `public/concepts.html` & `public/redesign/` — interactive GDD, UI mockups, and merge storyboard served at `/elemental-merge-td/concepts.html`.
- `GEMINI_5_INPUT/PROMPTS.md` & `GEMINI_5_INPUT/00_LAYOUT_REFS/` — canonical art prompts and 4×3 sprite sheet layout reference images for generating new dragon/enemy sheets.

## Common Commands
- `npm run dev` — start Vite dev server (pass `-- --host 0.0.0.0` for Antigravity Cloud live preview).
- `npm run typecheck` — run TypeScript type checking (`tsc --noEmit`).
- `npm run build` — build production bundle (`tsc && vite build`).
- `npm run deploy:dry-run` — full production build + `public-dist/elemental-merge-td` packaging + Wrangler dry-run verification.
- `npm run deploy` — build, package assets into `public-dist/elemental-merge-td`, and deploy Worker `elemental-merge-td` to Cloudflare (`https://onlineboard.fun/elemental-merge-td/`).

## Cloudflare Deployment Notes
- Vite builds with `base: '/elemental-merge-td/'`; `scripts/prepare-assets.mjs` copies `dist/` into `public-dist/elemental-merge-td/` because `wrangler.jsonc` serves `./public-dist` on `https://onlineboard.fun/elemental-merge-td/`. Never deploy `dist/` directly without `prepare:assets`.
- Do not add a `routes` array to `wrangler.jsonc` unless explicitly requested, so existing Cloudflare dashboard routing on `onlineboard.fun` is preserved.
- In Antigravity Cloud / Remote Agents, `npm run deploy` authenticates via the `CLOUDFLARE_API_TOKEN` **Environment variable** (not a proxy-only Network secret).
