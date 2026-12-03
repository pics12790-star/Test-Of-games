# Working in this repository

## What this is

Gamer Profile is a desktop-only, Windows-inspired six-game challenge. WinBox hosts the desktop windows; embedded games report real metrics to the collection. Results include weighted scores, a hexagon chart, detailed metrics and a simulated terminal takeover. There is no backend: progress is stored in browser localStorage per origin.

## Where to work

- `site/desktop/`: desktop, mail, Games folder, parody apps, ending sequence and desktop shortcuts. Follow `PRODUCT.md` and the existing Windows-style UI.
- `site/index.html` and `site/desktop/index.html`: two desktop entry points. Keep shared behavior/styles working through both.
- `site/app.mjs`, `session.mjs`, `score-policy.mjs`: collection flow, saved attempts, scoring and replay policy. `SCORING.md` explains the rules.
- `site/collection-adapter.js`: game/collection messaging. `site/stomper-collection-bridge.js` connects the native platformer.
- `site/results-chart.mjs` and `metrics-report*`: results and detailed metrics. `site/dev/` contains isolated QA previews.
- `game-sources/{puzzle,tower,kitchen,racing,fps,stomper}/`: the six editable games. Read any nested `AGENTS.md`, especially for FPS.
- `tools/`: portable build, local server, audits and Godot export. `tests/`: Node test suites.

## Run and verify

Use Node 24 and run commands from the repository root:

```sh
npm ci
npm test
npm run build
npm start
```

Open http://127.0.0.1:42884/. For another port: `node tools/serve.mjs 42886`.
The server serves `dist/`, so source edits need a rebuild. After an initial full build, `node tools/build.mjs tower` rebuilds just that game plus the shared shell; substitute another game slug as needed.

Run relevant tests for behavior changes; use `npm test` for collection/scoring changes. For release checks, use `npm run audit:repo`, `npm run check:fps` and `npm run audit:build` after building. Verify UI changes in a browser. Use isolated QA state, not the user's saved challenge.

## Rules that matter

- Edit source, not generated `dist/`. Work in this checkout rather than old sibling projects or staging copies. Do not introduce machine-specific paths.
- Preserve score formulas, storage keys, replay limits and message authentication unless explicitly asked to change them. Never fabricate real results. Keep desktop-only sample data out of actual assessments.
- Keep games and the collection on one origin. Preserve origin/source/run/attempt validation in iframe messages.
- Cellar Stray uses **Godot 3.5.3**, not Godot 4. After native changes, run `npm run export:stomper` and rebuild. Its tested `game-sources/stomper/Build/` export is intentionally tracked; editor caches are not.
- `GITHUB_REPO_URL` in `.env` overrides the desktop repository link at build time. Only that public setting is exported. Never commit `.env`, credentials, dependencies, caches or generated `dist/` folders.
- Preserve licenses and asset credits. `tools/public-desktop.mjs` builds the desktop license index from `LICENSES/` and root notices. Do not invent licenses for unverified assets.
- Deploy the complete `dist/` together. See `README.md`, `DEPLOYMENT.md` and `.github/workflows/`. Do not push or publish unless requested.


## Deploying this project
This project is hosted on Antideploy. The application id is in .antideploy.json.
When the user asks to ship or update it, deploy to Antideploy: follow https://antideploy.com/agent.md,
or use the Antideploy tools if they are installed. Do not set up another host unless the user asks.
The account token lives in ~/.antideploy/config.json, outside this repo. Never write it into the project.
