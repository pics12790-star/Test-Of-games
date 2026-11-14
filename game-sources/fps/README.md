# Gamer Profile — Pool Deathmatch

**Separate compression playtest:** read [PREVIEW.md](PREVIEW.md) for the new texture,
world-model and progressive-loading behavior. The K: project is unchanged by this
playtest. The older lossless optimization notes below describe the starting baseline.

Standalone adaptation of [CORO SOLTO](https://github.com/corosolto/client).
The existing Three.js FPS engine, movement, bots and weapon handling are retained.

## Run locally

Run `python server.py` from this directory, then open <http://localhost:8001/>.
An optional port can be supplied: `python server.py 8002`.
Python 3.10 or newer is sufficient; no npm installation or external services are needed.

## Current trial

- Piscina is the only arena: Pool 11 signage, lane numbers, warmer deck tiles and blue/red floor markings.
- Team deathmatch only: player and three allied bots against four enemy bots.
- Three fixed one-minute rounds, with respawns and round transitions.
- One Trapfunk body and animation set; clothing materials identify blue allies and red enemies.
- Eight supplied animated weapons: AK, M4, scoped carbine, Vector, shotgun, scoped sniper, heavy pistol and knife.
- Each first-person weapon uses its supplied hand, finger, magazine and bolt animations; reloading fills only the selected weapon.
- Normal guns use centred iron sights; the carbine and sniper have optical aiming.
- Weapons remain at spawn racks; the pool deck stays clear of scattered guns and death drops.
- All four enemies are normal in round 1, hard in round 2 and expert in round 3; all three allies stay hard throughout. Each bot uses its own aiming, focus, dodge and firing-pause settings, plus nearby reachable cover and weapon-specific ranges.
- Mixed bot loadouts include one scoped sniper per team; bots keep their assigned role rather than grabbing floor guns.
- Real CC0 gunshot recordings: two or three individual-shot variations per firearm family, preloaded for player and bots. Ground and water footsteps use the supplied recordings; AK reloads use separate magazine/bolt actions. Other effects retain their procedural sounds.
- Gunfire follows the weapon firing rate; bullets and target acquisition respect visibility and collisions.
- Match result is stored locally as `fps-trial-last-result`.

Controls: WASD move, mouse aim/shoot, right click aim, R reload, E pick up,
1/2/3 primary/pistol/knife, Q previous weapon, Space jump, Shift quiet walk,
Ctrl crouch, Tab scoreboard, Esc pause. Use the mouse wheel to cycle weapons.

## Build and checks

`npm run check` checks syntax, module links and the retained asset roster.
`npm run build` emits a static `dist/` folder with content-based module cache revisions.
The game remains vanilla JavaScript and vendored Three.js, suitable for a same-origin
iframe or its own path in the collection. Collection scoring and the result bridge are separate work.

## Graphics and optimized assets

The menu offers Auto, Performance, Balanced and High graphics. Auto starts at Balanced,
then reduces the internal render scale (0.85, 0.7, 0.6) after sustained slow live play;
the second step also disables real-time shadows. It ignores loading, paused/background
time and isolated stalls. Performance uses 0.75 render scale without multisample
antialiasing or real-time shadows. High allows device pixel ratio up to 2. HUD text
remains at CSS resolution. No mode changes teams, bot difficulty, weapons or physics.
The choice is stored locally; `?q=low`, `?q=med`, `?q=high` and `?q=auto` select an initial mode.

Eleven model assets were reduced from 57.34 to 47.32 MiB (17.5%) using **lossless**
WebP at unchanged dimensions. This improves downloads; it does not reduce decoded
texture memory or promise a frame-rate increase. Geometry, rigs, animation samples,
material settings and embedded source notices are preserved. Originals live in
`source-assets/models/`, outside `public/` and `dist/`. `asset-optimization-report.json`
records file sizes, SHA-256 hashes and verified decoded pixel hashes.

Running and building do not require npm packages. To regenerate the optimized models,
install the optional development dependency with `npm install`, then run
`npm run assets:optimize` and `npm run build`. The optimizer checks pixel equality and
preserves non-image buffer data. Asset revisions are regenerated from file contents
during the build, so browsers request changed models instead of reusing old URLs.

See SOUND-ASSETS.md for the recording checklist. Gunshot source credits and trim details: public/audio/CREDITS.md.
Animated weapon and arm provenance, creator credits, licence links and modifications: public/models/animated/CREDITS.md.
Older fallback-arm provenance is retained in public/models/fparms/WRAD-SOURCE.md.

## Source and credits

The upstream source license is retained in `LICENSE`. Three.js and its bundled notices
remain in `public/vendor/`. Original asset provenance is retained alongside relevant models.
No account, multiplayer server, database, remote telemetry or paid service is required.
