# Regulate Me!

A browser game for learning to regulate mechanical watches, with the NH35A, ETA 2824-2 and Sellita SW200-1. Read the timegrapher, move the regulator and stud support on a 3D movement, and hand over a well-regulated watch.

Playable now: levels 1-3 and a free bench, beginner and enthusiast, English and Finnish.

```
npm install
npm run dev      # play at the address it prints
npm test         # simulation, levels and translations
npm run build && npm run e2e   # browser tests, desktop and phone
```

- `src/sim/`: watch and timegrapher, no graphics
- `src/game/levels.ts`: targets and faults, the place to tune difficulty
- `src/i18n/`: languages. Copy `en.ts`, translate, list it in `index.ts`
- `src/scene/`: 3D movement; `src/ui/`: timegrapher display
- `data/`: movement specifications and measured geometry, and the start screen's movement list (`catalog.json`)
- `docs/`: plan, simulation model, movement notes, backlog, open questions
- `reference/`: manufacturer PDF and photos, excluded from git

Address options: `?seed=5` repeats the same watches, `?gfx=low` or `?gfx=high` fixes the picture quality.

To publish: set Settings > Pages > Source to "GitHub Actions", then run "Publish to GitHub Pages" from the Actions tab.
