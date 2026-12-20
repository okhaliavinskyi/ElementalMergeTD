# Elemental Guardians — Merge + Tower Defense (GDD v3.2)

## Overview & Stack
- **Game**: *Elemental Guardians* — pure Merge + Tower Defense (Concept C: Living Battlefield, 14 slots: 8 road combat pedestals + 6 meadow nests) rendered on a 1080×1920 (9:16) HTML5 `<canvas>` with MP3 + procedural Web Audio (`src/AudioEngine.ts`). Features `2-Merge` (`1+1`, Solo `Ranks I–VI` → Grand Synthesis `Rank VII` 64× R1), Altar of Summoning (`Lv.1–3`) with Ascension Wave, 18 waves across 3 acts, `Interest` economy, `5 × 5` Codex, `Casual` vs `Hard Mode` with unlockable mutators, and GDD v3.2 **Animation Juice, Viral Moments & Casual Retention** (spring physics, additive VFX, reaction combos, instant first-run Casual entry, 3-step diegetic FTUE, micro-quests, `×3` speed, and `1080×1920` PNG Share Cards).
- **Tech Stack**: TypeScript + Vite (`base: '/elemental-merge-td/'`), zero runtime npm dependencies.
- **Deployment Target**: Cloudflare Worker `elemental-merge-td` (`wrangler.jsonc`), served at `https://onlineboard.fun/elemental-merge-td/`.

## Key Files
- `src/Game.ts` — main loop, 14-slot arena combat & 5 field reactions (with `COMBO ×N` `3.5s` rolling chain), Altar of Summoning (`Lv.1–3`) & cascaded `60ms` Ascension Wave, `10-Card Pair Bag` & `Board-Fullness Pity` (`>= 11/14`), `2-Merge` (`1+1`) & `Rank VII` Awakening Ritual (divine rays, flash, `2.2s` banner `✦ ПРОБУЖДЁН: <name>`), "3 Ages × ★/★★" visual readability, `Focus-Dimming 35%`, `2.5s` idle glint, smart `⚡ СЛИЯНИЕ ×2`, `Interest` chests, 18 waves, `Casual` vs `Hard Mode` (1.5s boss slam telegraphs, elemental shields, commanders, mutators), two-tab `5 × 5` Codex, inspector `totalDamageDealt`, Top-3 MVP end summary, v3.2 juice (damped spring squash & stretch, `0.22s` `swapArc`, damped drag tilt `±0.24 rad`, `±2.2%` idle breath, trailing ghost bars, Y-deconflicted elastic `FloatingText`, guarded `35–55ms` hitstop, camera zoom-punch `1.032–1.05`, additive `'lighter'` VFX capped `≤ 260`, living ambient mist/fireflies/portal/braziers), instant Casual first-run entry & clickable HUD mode badge (`🌟 ХРОНИКИ ▾` / `🔥 HARD ▾`), 3-step `uiPointerHand` FTUE (`summon → merge → position`), double-tap auto-deploy (`340ms`), `×1 / ×2 / ×3` speed, 3 sequential micro-quests, and offscreen `1080×1920` PNG Share Card generator (`📤 ПОДЕЛИТЬСЯ` + Web Share / download / clipboard + toast).
- `src/DragonRegistry.ts` — `SOLO_ELEMENT_PROGRESSION` (5 elements × `Ranks 1..6` with R5 talents and R6 road auras/ultimates), `TITAN_VII_REGISTRY` (5 Primordial Absolutes VII + 10 Super-Hybrids VII = 15 Rank VII Titans), and `evaluateTwoMerge`.
- `src/AudioEngine.ts` — MP3 loop/SFX playback plus procedural Web Audio synths (`playTitanAwakeningSynth`, `playAltarAscendSynth`, `playInterestChime`, `playComboChime`, `playUiPopSynth`, `playSwapWhooshSynth`, `playQuestCompleteSynth`).
- `src/AssetManager.ts` & `src/SpriteSheetAutoSlicer.ts` — WebP sprite sheet loading (`4×3` T1/eggs/enemies, `6×3` T2 & exclusive `merges/merge_<A>_<B>_6x3` hybrid animations) and automatic frame slicing.
- `src/PathSpline.ts`, `src/constants.ts`, `src/types.ts`, `src/Storage.ts` — spline pathing, `WAVES_18`, `MICRO_QUESTS` & economy/Altar/Hard Mode constants, `DragonRank (1..7)`/`AltarLevel`/`GameMode`/`MutatorId`/`MicroQuestId`/`FtueStep`/`TimeScale` types, and `SaveDataV3` v3.2 persistence (`elemental_guardians_save_v1`: `bestWaveCasual`, `bestWaveHard`, `unlockedTitans`, `unlockedMutators`, `bestHardScore`/`Rank`, `ftueCompleted`, `totalMerges`, `totalRuns`, `bestReactionCombo`).
- `index.html` — `1080×1920` canvas shell plus updated OpenGraph/canonical meta tags (`og:title`, `og:description`, `og:image` `cover.jpg`) for social sharing.
- `public/concepts.html`, `DESIGN_REDESIGN.md` & `public/redesign/` — GDD v3.2 design specification, interactive showcase (`concepts.html` served at `/elemental-merge-td/concepts.html`), UI mockups, and storyboard.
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
