# Deployment

## One website, one output folder

Run `npm ci`, `npm test`, and `npm run build` at the repository root. Publish the contents of `dist/`, including its `games/` and `desktop/` directories. Never deploy just the HTML file or the `site/` folder: neither contains the complete built game collection.

The scoring and replay implementation is part of the browser code in this output. It does not require a separate backend. Keep the output on one origin so the desktop, games and browser-local saves share their existing integration.

## GitHub Pages

1. Create an empty GitHub repository and push this source folder, excluding files ignored by `.gitignore`.
2. In the repository's Settings → Pages, select **GitHub Actions** as the source.
3. Open Actions → **Deploy GitHub Pages** → **Run workflow**.
4. The workflow installs dependencies, runs tests and builds `dist/`. It uploads that output as a Pages artifact, then deploys it.

There is no need to commit `dist/` to the main source branch. The workflow handles the separate build artifact. It has not been executed against a GitHub account during local preparation.

## Other static hosts

Use `npm ci && npm run build` as the build command and `dist` as the publish/output directory. No environment secret is required for the current local scoring design. For Node hosting, `npm start` serves `dist/`; set `PORT` if your host needs a different port (this local server binds loopback, so an internet-facing deployment needs an appropriate host/server configuration).

For a plain static upload, upload every file inside `dist/` together. Preserve filename case: deployment on Linux is case-sensitive. The site uses relative asset paths to support a repository subpath.

## Compression and headers

The build creates `.br`/`.gz` siblings for supported assets and the Godot binary/data. The supplied Node server negotiates these files and sends the correct `Content-Encoding` and `Vary` headers. A generic host may serve the uncompressed originals unless its compression is configured. Do not publish `.br` as the main filename without its encoding header. GitHub Pages does not use this custom Node handler; its transfer sizes can differ from the local Brotli audit.

WebAssembly must be served as `application/wasm`. HTML/modules need normal web MIME types. The current tested Godot export works without adding cross-origin-isolation headers; do not change engine threading/export options without retesting.

## Saved scores

Saved data belongs to a browser and origin, not to the GitHub repository or `dist/` directory. Deploying a new version at the same origin preserves it if storage keys and data versions remain compatible. Changing the domain/port gives a fresh save area. No existing local history is uploaded by deployment.

## Release notices

Keep the accompanying license/attribution files. Review the outstanding asset-permission entries in `THIRD_PARTY_NOTICES.md` for a public release. For the modified AGPL FPS, provide an appropriate link to its corresponding source at the actual repository URL once that URL exists; this preparation cannot invent that URL.
