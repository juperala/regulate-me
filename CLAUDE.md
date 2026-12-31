# Regulate Me!

A browser game that teaches mechanical watch regulation. Movements: TMI/SII NH35A, ETA 2824-2 and Sellita SW200-1 (the last two share `src/scene/family2824.ts`). Later: Sellita SW300-1, Miyota 8200 and 9000.

Status: levels 1-3 and a free bench are playable with a first 3D movement. See the status table in `docs/PLAN.md`. Read `docs/PLAN.md` before starting, then `docs/SIMULATION.md`, `docs/NH35.md`, `docs/ETA2824.md` and `docs/SW200.md` for the part you are working on. Ask the owner about anything in `docs/OPEN_QUESTIONS.md` that blocks the current milestone.

## Stack
TypeScript (strict), Vite, three.js, Web Audio, Vitest, Playwright. No UI framework unless the owner asks for one.

## Architecture rules
- `src/sim/` is pure: no three.js, DOM, wall clock or `Math.random`. Pass in time and a seeded random generator.
- Rendering, timegrapher and audio read simulation state. They never calculate rate, amplitude or beat error themselves.
- Player actions go through simulation commands such as `moveRegulator(deg)` and `moveStud(deg)`.
- A movement's 3D model has its own file, registered in `src/scene/view.ts`. Shared code uses the `MovementModel` interface.
- All visible text lives in `src/i18n/`. Never write interface text in code.
- Movements are data in `data/*.json`. Do not write `if (movement === "nh35")` in shared code.
- Every simulation rule gets a unit test, including the reference values in `docs/SIMULATION.md`.

## Accuracy rules
- The owner is a watch expert. Never invent a specification or present an assumption as fact.
- Every value under `spec` needs a source. Tuning values belong under `model` and are assumptions.
- Drawing coordinates come from `tools/extract_geometry.py` (NH35), `tools/measure_2824_photo.py` and `tools/measure_sw200_picture.py`. Change the script, not the generated JSON.

## Third-party material
`reference/` holds manufacturer drawings and photos. It is git-ignored: use it to measure and compare, never ship it or anything traced from it as a game asset. Leave maker logos off the 3D model.

## Commands
- `python3 tools/extract_geometry.py` regenerates geometry (needs numpy and poppler-utils).
- `npm run dev`, `npm test`, `npm run build` (type check and bundle), `npm run e2e` (needs a build first).
- three.js is pinned to 0.180.0: later releases dropped `GTAOPass`, which draws the contact shading.
