# Gamer Profile

A desktop-only, six-game challenge presented as a Windows-inspired desktop. Open Alex's mail, play the games, revisit completed games within their replay allowances, and reveal your weighted performance profile through a simulated terminal takeover.

| Game | Genre |
|---|---|
| Circuit Link | Puzzle |
| The Tower | Strategy |
| Kitchen Chaos | Cooking |
| Kart Rush Apex | Racing |
| Pool Deathmatch | FPS |
| Cellar Stray | Platformer |

## Run locally

Install Node.js 22.12 or newer (Node 24 was tested), then run these commands from the repository root:

```sh
npm ci
npm test
npm run build
npm start
```

Open **http://127.0.0.1:42884/**. If another copy is using that port, run `node tools/serve.mjs 42886` instead. Open the site through HTTP rather than double-clicking HTML files.

The root lockfile and pinned root dependencies build all games. You do not need the original projects, a `K:` drive, or separate installs inside each game directory. FPS uses its retained browser vendor files. The two Three.js versions used by Kitchen and Racing are pinned separately to preserve their existing behavior.

## What belongs in Git

Commit `site/`, `game-sources/`, `tools/`, `tests/`, `.github/`, `LICENSES/`, the root manifests/lockfile and documentation. `.gitignore` excludes dependency directories, caches, generated `dist/` directories, environment files and local backups.

The **tested Cellar Stray web export in `game-sources/stomper/Build/` is intentionally tracked**. This allows `npm run build` to assemble all six games without installing Godot. Its editable Godot source and matching web export templates are included too. Generated Godot `.import/` caches are excluded.

## Build and deploy

`npm run build` creates the complete website in **`dist/`**: desktop, all six games, metrics/scoring modules, results and license notices. Deploy the **contents of that one folder together**. The source repository and the deployed output are different artifacts; you do not need a separate scoring deployment or six separate game sites.

See [DEPLOYMENT.md](DEPLOYMENT.md) for GitHub Pages and other static hosts. The included GitHub Actions CI builds/tests the repository, and the Pages workflow can be started manually after configuring Pages. No cloud deployment is performed by running these local commands.

## Scores, saves and replays

Scoring runs in the browser. Scores, attempts, progress and remaining replays are stored in that browser's `localStorage` for the website's origin. There is no account database, remote score service or required backend. The original storage keys and scoring/replay rules are preserved.

The original/current/best/weighted observations are separate; most games allow three additional plays, Cellar Stray allows five, and Circuit Link replay availability also depends on skipped/solved circuits. [SCORING.md](SCORING.md) documents the policy.

A different domain, protocol or port has separate saved progress. Deploying to a new domain does not automatically move your local-preview scores there. Clearing browser storage also clears saves. Local scores are not a secure public leaderboard.

## Editing Cellar Stray

Open `game-sources/stomper/project.godot` in **Godot 3.5.3**. After changing the native game, re-export its HTML5 build before building the collection:

```sh
# Set GODOT_BIN to your Godot 3.5.3 executable if it is not named godot on PATH.
npm run export:stomper
npm run build
```

The normal collection build uses the already tested export; it does not silently rebuild the native game. Do not open this project in Godot 4 and save a migration unless you intend to port it.

## Verification and size

```sh
npm run check:fps
npm run audit:build
```

See [PERFORMANCE.md](PERFORMANCE.md) for the measured size/loading audit, the lossless Tower texture optimization, and its limitations. The audit tool writes a fresh report to `.cache/build-audit.json`.

## Licensing

Original project-owned code, including the collection shell, scoring/replay code and Kitchen Chaos code, is under [MIT](LICENSE.md). Incorporated third-party games, libraries and assets retain their own terms, including the FPS game's AGPL license. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) and [LICENSES/](LICENSES/README.md). The Tower is MIT as declared in its README.

The terminal takeover is a website animation. Parody folders, browser searches and antivirus screens are local props; they do not run system commands or inspect device files.


## Platformer controls

Use A/D or left/right arrows to move. W or Space jumps; tapping makes a short jump and holding makes a higher jump. S mirrors the down-arrow action (combine with jump to drop through supported platforms). Shift dash, R free level retry and Escape/menu behavior are unchanged.

For the FPS size review, see [the full report](docs/FPS-SIZE-AUDIT.md) and [every file sorted by size](docs/FPS-ASSET-SIZES.csv). No FPS compression changes were applied by that audit.

## Desktop repository link and licenses

Copy `.env.example` to `.env`, set `GITHUB_REPO_URL=https://github.com/your-name/your-repo`, then run `npm run build`. The GitHub desktop shortcut opens that URL in a new tab. The shortcut defaults to https://github.com/spiderkd/Test-Of-games; the environment variable overrides it. Only this public URL is exported; other environment variables stay private. Do not put secrets in the URL.

For Netlify or other build hosts, set `GITHUB_REPO_URL` in the build environment. For the included GitHub Pages workflow, add a repository Actions variable named `GITHUB_REPO_URL`. Rebuild/redeploy after changing it. `.env` and `.env.local` are ignored by Git.

The Licenses desktop folder displays the bundled game, audio, asset, font and library notices, with read-only original texts and downloads. The overview retains unresolved permissions instead of assigning invented licenses.

