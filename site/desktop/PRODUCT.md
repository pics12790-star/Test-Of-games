# Gamer Profile official challenge desktop

## Purpose and platform
The official six-game collection opens as a Windows 11-inspired desktop. Alex's mail opens Challenge Games directly. Real games launch in a window, Save & exit returns to the desktop, and completion mail opens results and recorded metrics. Static HTML/CSS/JavaScript and vendored WinBox 0.2.82 provide the shell.

## Authority and behavior
Existing run storage, sessions, attempts, replay availability and weighted scoring remain authoritative. The desktop requests engine actions and consumes state; it never writes independent scores. The authenticated same-origin game bridge preserves session validation. The shell validates message origin and source. Keep the live game iframe mounted when hidden to avoid resetting gameplay.

The sequence is Circuit Link, The Tower, Kitchen Chaos, Kart Rush Apex, Pool Deathmatch, Cellar Stray. Completed games normally allow three additional plays; Cellar Stray allows five. Circuit Link also closes replaying when every circuit is solved. Replays preserve the next unplayed game and all earlier recorded attempts. Resume an unfinished game before starting another.

## Scope and visual authority
The approved world is Windows 11: native Segoe labels, light Mica-like chrome, blue accent and familiar window controls. Six distinct generated raster icons identify the games. Desktop keyboard/mouse is required; narrow or coarse-pointer devices show an explicit Desktop only message. Gameplay remains desktop only; the completion choice and ending report support mobile layouts.

The installed main entry is K:/neal/AllTheGamesFor11/gamer-profile-site/site/index.html with base ./desktop/ and resources in site/desktop/. The existing engine remains in play.html and app.mjs. The separate /desktop-prototype/ route remains illustrative. This is a local-server installation, not a public deployment.

## Assets
The icon manifest records built-in image generation outputs: six 128px WebP assets totaling 100,810 bytes (about 98.4 KiB). Interface glyphs are authored SVG. Wallpaper comes from C:/Windows/Web/Wallpaper/Windows/img0.jpg with Microsoft provenance, for local preview only; public release requires an owned or licensed replacement. WinBox's Apache-2.0 license is retained.


## Immersive gameplay controls

The shared Gamer Profile play bar is hidden during all six games. Each game owns its pause, sound and graphics options: Circuit Link cabinet Menu (sound/graphics), Tower battle menu (sound), Kitchen pause menu (sound/controls), Kart Rush Apex pause menu (sound), Pool Deathmatch pause menu (sound/graphics), and Cellar Stray native Godot pause menu (sound; Escape toggles). No Dev stats launchers appear during play; the final report retains detailed metrics.

The WinBox title bar uses three accessible, tooltip-labelled icons: record attempt and continue, fullscreen game, and save and exit. Fullscreen targets the player iframe using the browser Fullscreen API, excluding the entire desktop and title bar. Escape returns to the window. The persistent player still authenticates commands and uses the existing save, finish-attempt and scoring paths. Game-window status messages report save failures. Desktop mail notifications are hidden when opening gameplay.

Verification: six-game production build, Godot HTML5 export, 143 collection tests, FPS module/graphics checks, native menu interaction checks across all six games, true fullscreen at 1440 × 900, next-game progression, and save/exit. Tests use isolated QA storage.


## Recovered dossier and terminal ending

The completion choice uses native Windows 11 proportions: title-bar app icon, information icon and bottom-aligned Replay/Reveal actions. Completion eligibility and the existing Cellar replay allowance remain authoritative.

Seven real WinBox terminal windows cycle across 0–8 seconds, with at most four visible. Synthetic hex, binary and fake paths execute no commands and read no files. Text streams every 35ms in roughly 30–60-character chunks. From 8–11 seconds, CRT signal loss uses fine 768×432 static, narrow RGB edges, clipped horizontal bands, a rolling bar and two short dark drops. Avoid overall skew or cartoon bounce. From 11–19 seconds, a broken red warning frame, outline warning geometry and layered code introduce three progressive information messages. Fragments and a black cut occupy 19–22 seconds. The recovered dossier appears at 22 seconds; Alex admits the prank at 27 seconds.

Skip remains available, audio starts off each session, and reduced motion goes directly to the dossier. Teardown clears all timers and leaves zero terminal windows. Replays refresh data without forcing another cinematic.

The recovered dossier uses Segoe UI for reading and native controls; Consolas is reserved for logs and scores. Six navigation entries select the signal inspector and named hex chart. Native collapsed Details holds first/latest/best/weighted values and evidence. Combined score remains secondary and is out of 6000 only when all six games are measured; otherwise show Incomplete. Highlight the highest recorded game; show most improved only for an eligible positive change. Otherwise use neutral “Further replays optional” copy. A first attempt must not imply improvement. The 13px HTML mobile legend and viewport-fixed metrics panel remain; Escape closes metrics before the dossier. User references provide inspiration only; no reference raster is copied.

The ending uses desktop/terminal-takeover.mjs, terminal-takeover.css, ending.mjs, ending-data.mjs, ending.css and dossier.css. Desktop layout uses 220px game navigation, a dominant central named hex chart and a 300px signal inspector. Mobile navigation becomes two columns. Gameplay remains desktop only.

The main preview remains http://127.0.0.1:42884/dev/ending-preview.html and uses isolated sample QA storage. Native component data, scores, session validation and replay policy files remain unchanged. Closing the completion choice preserves Mail.

Verification: 148 tests passed, including the eight-second terminal timeline assertion. Desktop review approved shipment with no blockers; the first-attempt fallback uses neutral copy. A Tower replay from 730 to 900 showed +170, weighted 841 and combined 4682. At a 390px mobile viewport the document measured 382px without horizontal overflow. The metrics modal retains viewport-fixed positioning and Escape isolation. Earlier shell and gameplay verification remains applicable.
