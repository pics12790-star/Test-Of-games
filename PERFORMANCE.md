# Size and loading audit — 14 November 2026

## What was measured

All six production game routes were opened in fresh browser contexts at a 1366×768 viewport, using the local production HTTP server with its compression handler. Resources were sampled about two seconds after load (four to five for Godot). Kitchen, Racing and FPS were also started to check additional asset requests. This is a local transfer/loading smoke test, not a slow-network or frame-rate benchmark. Document `load` timing is not equivalent to interactive readiness, especially for WebAssembly and deferred 3D assets.

No JavaScript errors or HTTP 4xx/5xx asset requests were observed in those checks. The desktop, folder, racing route, sample score report and metrics view also passed a `/gamer-profile/` URL-subpath check.

## Built game sizes

These totals include all files for each game, not just the initial download. MiB = 1,048,576 bytes. Brotli delivery assumes each available compressed counterpart is negotiated by the host; binary images/models without sidecars remain at their original size. Disk size is larger because originals and compression variants coexist.

| Game | Raw files | With available Brotli | Initial sampled transfer |
|---|---:|---:|---:|
| Circuit Link | 1.80 MiB | 1.74 MiB | 1.73 MiB |
| The Tower | 11.34 MiB | 11.24 MiB | 10.48 MiB |
| Kitchen Chaos | 3.50 MiB | 2.84 MiB | 2.82 MiB |
| Kart Rush Apex | 0.92 MiB | 0.23 MiB | 0.23 MiB |
| Pool Deathmatch | 36.23 MiB | 33.68 MiB | 0.88 MiB before match |
| Cellar Stray | 16.08 MiB | 5.67 MiB | 5.63 MiB |

The FPS match-start check reached about **19.63 MiB** transferred as weapon/model/audio assets loaded. Its menu is therefore much smaller than its actual match payload. The existing compressed models were retained; none were removed based solely on menu usage. Kitchen and Racing started without additional failed asset requests.

Initial document load events were 0.08–0.44 seconds in the post-change local run. These figures benefit from a local server and do not promise public-network readiness or FPS. Test a hosted release under representative network/GPU conditions before making performance claims.

## Changes made

- Converted Tower's two active PNG map textures to **lossless WebP** without resizing. ImageMagick's decoded-pixel comparison reported zero differing pixels for both. Together they decreased from 6,707,298 to 4,251,096 bytes.
- Tower's sampled initial transfer fell from **13,446,473 to 10,990,256 bytes**, about **18.3%**.
- Removed four unreferenced original Tower PNG sheets from the prepared repository after checking the runtime sources. The active roster already used their WebP replacements.
- Excluded duplicate FPS/Wire build outputs, dependency/import caches, editor backups, raw audio-editing sessions and unused reference artwork from the publishable source copy. Provenance/credit notes remain.
- Removed the unused original STOMPER `music.wav`; the game references `music.ogg`. Audacity's `music_data/` session was also excluded.
- Preserved the exact tested Cellar HTML5 export. Its `index.wasm` is 13,790,961 bytes before compression; its Brotli counterpart is about 3.59 MiB. Repository-local Godot templates were used to verify a fresh export; the resulting `.pck` and `.wasm` SHA-256 hashes matched the retained export.
- Centralized pinned build dependencies in the root lockfile. Removed all external `K:` paths from build/test code. The matching two Three.js versions are pinned separately.

## Verification

- `npm ci --offline --ignore-scripts` succeeded from the generated lockfile and downloaded cache.
- `npm run build` built all six games using only this repository.
- `npm test`: **148 passed**.
- `npm run check:fps`: module/asset validation and **5 graphics tests passed**.
- Browser startup checks for all six routes and started Kitchen/Racing/FPS: no observed JavaScript errors or missing assets.
- Source score-policy, session, ending-data and Cellar metrics modules were checked unchanged against the working collection; gameplay/scoring edits were not part of this cleanup.
- `npm run audit:repo` checks the Git publish set for oversized files, cache/backup artifacts, machine-specific executable-code paths and common credential patterns. No matches were found in that basic scan. It is not a comprehensive security audit.

## Remaining costs and host differences

Tower still has several large animated sprite sheets. FPS still downloads a substantial 3D match payload. Cellar still needs to initialize the Godot WebAssembly engine. Further lazy loading, resolution changes or engine pruning would need a separate gameplay/visual review; no speculative changes were made here.

The root source set is roughly **86 MiB**, including the editable Godot project, tested web export and matching export templates. No individual source file approaches GitHub's normal 100 MiB limit. The largest is the 13.15 MiB Godot engine binary. `node_modules/`, `.cache/`, `.npm-cache/` and `dist/` may exist locally but are ignored by Git.

The supplied server supports `.br`/`.gz` negotiation. GitHub Pages and other static hosts may transfer different sizes depending on their compression configuration. Run `npm run audit:build` after future asset changes to regenerate exact build totals in `.cache/build-audit.json`.
