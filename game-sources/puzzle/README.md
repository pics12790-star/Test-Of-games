# Circuit Link

The puzzle trial for Gamer Profile, based on **Re-Wire** by Jan Mankopf.
Drag the green cable connector around every power node, then plug it into the red socket.

The Submarine Control Room version uses nine original puzzles in order **1, 2, 3, 8, 5, 4, 6, 9, 7**. Puzzle 10 is removed.
Level layouts and cable-routing, collision, and insulation rules are preserved. The desktop UI
uses the existing sea-green hull, patinated fittings, clearly marked blade hazards,
braided bare copper and an opaque protective cable sleeve.
A green centre stripe shows live power. Grey ribbed sleeves identify insulation independently of
colour. Faulted segments have red breaks and warning symbols. Instructions introduce blades on
level 2 and insulation on level 3; Help and the persistent legend explain the same rules.
Reset, saved progress, the ten-level ending and replay are unchanged. Desktop only.

## Run locally

Requires Node.js 22 or newer and npm.

```powershell
cd K:\neal\AllTheGamesFor11\circuit-link
npm install
npm run dev
```

Open http://127.0.0.1:5175. TypeScript and HTML edits compile/copy automatically;
refresh the browser to see them. Set `$env:PORT = 5176` before starting if you need another port.
Press Ctrl+C in the server terminal to stop it.

```powershell
npm run typecheck
npm run build
```

`dist/index.html`, `dist/app.js`, `dist/studio.css`, `dist/assets/`, and `dist/LICENSE` are the static build.
The HTML references the script relatively so the build can later live under its own suite path.
The development server listens only on the local machine. No accounts or external services are needed.
Progress uses `gamer-profile:circuit-link:level:v1` in localStorage and does not share the original game's key.

## Source map

- `src/index.html`: title, menu, and interface styles.
- `src/level.ts`: original level layouts.
- `src/start.ts`: menu, level flow, and progression.
- `src/spool-system.ts`: cable connections and completion rules.
- `src/input.ts` and `src/mouse-drag-system.ts`: mouse input and connector dragging.
- `src/gfx-generator.ts` and `src/resources.ts`: generated artwork and tutorial images.
- `src/render-systems.ts`: cable and node drawing.

## Credits

Original source: https://github.com/jmankopf/js13k-rewire

Upstream commit: `301ddc7cf865d324b13e23e837274452e4de8a14`.

Copyright (c) 2018 Jan Mankopf. The original MIT license is retained in `LICENSE` and the build.
See `STARTER_SOURCE.md` for the bootstrap changes.

The submarine panel, blades and wires are drawn in code; the reference-matched brass fittings use a generated transparent atlas. The prior studio texture is retained as an unused source asset; see `ASSET_SOURCES.md`.
Submarine update: two desktop review passes checked a real level-1 completion, blade faults,
live power, actual insulated attachments, Help and Reset. No browser errors occurred.
Two visual review passes were performed. Real mouse input completed level 1; next-level navigation,
Help, Reset, a smaller desktop window, saved-progress validation, and replay were checked.
The ten-level flow and final ending were exercised with browser-only completion callbacks;
this was not a manual playthrough of every puzzle. The build passed.



Reference fidelity pass: worn teal hull texture, compact physical toolbar, yellow rubber cable, larger brass IN/OUT plates and a material-matched fan. The 1280×720 simulation is displayed inside an inset 1440×810 viewport; pointer coordinates subtract that visual inset. No level layouts or routing rules changed.
