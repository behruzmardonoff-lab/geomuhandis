# GeoMuhandis — Agent Guidelines

## Project Identity
- Name: **GeoMuhandis**
- Type: Mobile-portrait-first (9:16, tested at `390x844` AND landscape) 3D Low-Poly Isometric Idle Management Tycoon.
- Stack: Vite + React + TypeScript + Three.js + Tailwind CSS.
- Language: **ALL visible UI text, labels, buttons, notifications, and game reports MUST be in natural Uzbek (Latin script).** Keep code/types in English.

## Folder Boundaries (Multi-Agent Safe)
- `src/scenes/` — Pure procedural Three.js 3D rooms (`KesishScene.tsx`, `MaydalashScene.tsx`, `OmborScene.tsx`, `KonScene.tsx`, `LabScene.tsx`, `XaritaScene.tsx`). No external GLB or image texture URLs.
- `src/game/` — Core state, types, economy, logistics, exploration, credit/bankruptcy, random events, audio, `localStorage` auto-save.
- `src/components/` — Translucent HUD, room switcher, bottom controls, modals (`Do‘kon`, `Moliya`, `Arbitraj`, optional boost mini-games).
- Do NOT edit files outside your assigned scope unless required by a shared interface in `src/game/types.ts`.

## Locked Visual Standard (Do NOT Regress!)
- Style: Clean matte 3D low-poly isometric (*Lumber Inc* aesthetic) — NOT flat 2D boxes.
- Renderer: `THREE.ACESFilmicToneMapping` (exposure ~1.0), `THREE.SRGBColorSpace`, crisp PCF soft shadows, `devicePixelRatio` clamped to `<= 2`.
- Lighting: Balanced warm sun directional light (`~1.6–1.8`), soft hemisphere/ambient (`~0.45–0.55`) so shadows stay rich and readable (never harsh black, never washed-out white).
- Palette:
  - Backdrop: slate `#3b434f`
  - Floor: medium-warm concrete `#8c8f91` with darker tile seams `#737679` & safety-yellow `#f5b82e` dashed outlines
  - Walls/Steel: taupe `#6f7882`, steel `#55606e`, sky-blue windows `#7ec4ef`
  - Conveyors: emerald green `#2e8b57`
  - Key accents: yellow saw/rigs `#f7b724`, orange `105°C` oven `#e86a24` (+ warm amber glow `#ffae34`), oak wood `#b87b3b`, cobalt racks `#2b6cb0`, blue worker overalls `#2f75c4`, yellow hardhats `#ffd026`, granite cores `#6e7378`
- UI: Sleek semi-transparent dark-amber smoked-glass panels with thin brass borders. Zero overlapping badges on `390x844` mobile portrait!

## Exact 9-Stage Connected Architecture (`Ombor` = Central Hub)
1. `Kon` — **1. Burg‘ulash (Kern/Shlam)** + **2. Geologik hujjatlashtirish va markirovka** (Oltin / Mis / Temir mines)
2. `Kesish` — **3. Kernni arralash** (`1/2` → `Ombor`) + **4. Quritish (`105°C`)** → `Ombor`
3. `Ombor` (Hub) — connects `Kesish` ↔ `Maydalash` → `Lab`; holds **Kern ombori (1/2)** + **Dublikat saqlash** + **Arbitraj / Qayta tahlil**
4. `Maydalash` — **5. Maydalash (`2–3 mm`)** → **6. Qisqartirish / Bo‘lgich** (Dublikat → `Ombor`) → **7. Kukunlash (`0.074 mm`)** → `Ombor`
5. `Lab` — **8. QA/QC nazorat** (*Standart / Blank / Dublikat*) → **9. Kimyoviy tahlil** (*Au g/t, Cu %, Fe %*, payout)

## Core Game Rules
- **Start:** Rebuilding bankrupt geological expedition party (`$2,500` seed grant, 1 starter unit at each stage).
- **Endless Expansion:** Buy extra machines/rigs (not just level up), skilled workers, automatic repair mechanics (`Ta’mirlovchi usta`), and haul trucks (`Yuk mashinalari` — queues/bottlenecks grow with volume!).
- **Exploration (`Razvedka`):** Pick a survey sector, invest funds, optional quick mini-game to boost discovery odds, then buy/license discovered deposits.
- **Economy & Risk:**
  - Dual expenses: per-batch variable cost (reagents/fuel) + end-of-shift fixed costs (salaries, electricity, maintenance, loan interest).
  - Bank Credit (`Kredit`) with real **Bankrot** risk if cash/debt defaults.
  - Balanced escalating resistance: technical (hard rock, breakdowns, power outages, dust storms), economic (rising wages/fuel/taxes), and quality (stricter QA/QC & arbitration disputes).
- **Mini-Games:** Always optional (2× speed / bonus boost); workers keep running automatically.

## Engineering Rules
- Always dispose Three.js geometries, materials, and renderers on room unmount/switch.
- Keep animations silky-smooth right from frame 1 (workers, belts, rotating blades, steam/dust puffs, floating `+$` popups).
- Run `npm run build` (`tsc -b && vite build`) after every change — zero TypeScript errors allowed.

## Game Dev Skills (Lightweight, On-Demand)
Selected skills from https://github.com/gamedev-skills/awesome-gamedev-agent-skills are vendored in `.agents/skills/<name>/SKILL.md` (only these 8; no Godot/Unity/Unreal). Read the relevant SKILL.md only when working on that topic — do not preload them all:
- `threejs-scene-setup` — renderer/camera/resize/render loop in `src/scenes/`.
- `threejs-materials-lighting` — materials, lights, shadows, tone mapping (respect Locked Visual Standard).
- `threejs-gltf-loading` — only if loading models is ever approved (default: procedural, no GLB).
- `game-feel` — juice: popups, particles, animation, feedback.
- `game-ui-ux` — HUD, modals, mobile-portrait layout in `src/components/`.
- `game-visuals` — art direction, palette, readability.
- `performance-optimization` — draw calls, disposal, mobile FPS.
- `save-systems` — `localStorage` auto-save/versioning in `src/game/`.
AGENTS.md rules take precedence over any skill advice.
