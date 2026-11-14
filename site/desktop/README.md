# Gamer Profile official desktop

The official local collection entry provides Mail, Challenge Games, real gameplay, results and recorded metrics in a Windows 11-inspired shell.

## Installed entry
K:/neal/AllTheGamesFor11/gamer-profile-site/site/index.html uses base ./desktop/; resources live in site/desktop/. Serve through the existing local collection server. The engine remains in play.html and app.mjs. The separate /desktop-prototype/ route remains a sample.

## Structure and behavior
- index.html, desktop.css and desktop.mjs implement the shell with vendored WinBox 0.2.82.
- model.mjs projects game metadata and engine availability into the folder.
- Existing run storage, sessions, replay allowances and weighted scoring remain authoritative. The shell never writes independent scores.
- Keep the live engine iframe mounted when hidden. Use Save & exit inside a game to return.
- Replays preserve the next game; completion mail opens results and metrics. Desktop keyboard/mouse is required; unsupported devices show Desktop only.

## Verification
The installed-source suite passed 143/143 tests. Browser verification covered six loaded 128px icons, real Circuit Link launch and Save & exit, replay allowance changing from 3 to 2 while Kitchen Chaos stayed next, final mail/results/report round-trip, and keyboard focus. Reviewer disposition: ship; both keyboard and metrics findings resolved. Final screenshot: desktop-official-final.png.

## Provenance
Six distinct built-in image generation outputs are delivered as 128px WebP icons totaling 100,810 bytes (about 98.4 KiB); see the icon manifest. Interface glyphs are authored SVG. The wallpaper is copied from C:/Windows/Web/Wallpaper/Windows/img0.jpg, with Microsoft provenance and local-preview-only use. Replace it with owned or licensed art before public release. WinBox's Apache-2.0 license remains in vendor/LICENSE.winbox.txt. This installation is local, not publicly deployed.

PRODUCT.md records scope and behavior; DESIGN.md and .impeccable/design.json record the approved visual system.


## Immersive gameplay controls

The shared Gamer Profile play bar is hidden during all six games. Each game owns its pause, sound and graphics options: Circuit Link cabinet Menu (sound/graphics), Tower battle menu (sound), Kitchen pause menu (sound/controls), Kart Rush Apex pause menu (sound), Pool Deathmatch pause menu (sound/graphics), and Cellar Stray native Godot pause menu (sound; Escape toggles). No Dev stats launchers appear during play; the final report retains detailed metrics.

The WinBox title bar uses three accessible, tooltip-labelled icons: record attempt and continue, fullscreen game, and save and exit. Fullscreen targets the player iframe using the browser Fullscreen API, excluding the entire desktop and title bar. Escape returns to the window. The persistent player still authenticates commands and uses the existing save, finish-attempt and scoring paths. Game-window status messages report save failures. Desktop mail notifications are hidden when opening gameplay.

Verification: six-game production build, Godot HTML5 export, 143 collection tests, FPS module/graphics checks, native menu interaction checks across all six games, true fullscreen at 1440 × 900, next-game progression, and save/exit. Tests use isolated QA storage.


### Desktop refinements
Fullscreen retains a small Windowed button inside the player, authenticated by the existing parent/frame identity, so leaving fullscreen is available to pointer users. Titlebar controls use a fixed three-slot flex row. Folder details omit previous results and show Plays used including the initial campaign (four total for most games, six for Cellar). Actual replay limits and scoring are unchanged. Tower no longer offers campaign restart in the pause panel or via R; native breach retry and campaign-end replay remain. The FPS briefing uses a roughly50KB WebP still captured from the actual arena, documented beside the asset, plus compact controls. The terminal ending now leads into the completed report.


## Recovered dossier and terminal ending

The completion choice uses native Windows 11 proportions: title-bar app icon, information icon and bottom-aligned Replay/Reveal actions. Completion eligibility and the existing Cellar replay allowance remain authoritative.

Seven real WinBox terminal windows cycle across 0–8 seconds, with at most four visible. Synthetic hex, binary and fake paths execute no commands and read no files. Text streams every 35ms in roughly 30–60-character chunks. From 8–11 seconds, CRT signal loss uses fine 768×432 static, narrow RGB edges, clipped horizontal bands, a rolling bar and two short dark drops. Avoid overall skew or cartoon bounce. From 11–19 seconds, a broken red warning frame, outline warning geometry and layered code introduce three progressive information messages. Fragments and a black cut occupy 19–22 seconds. The recovered dossier appears at 22 seconds; Alex admits the prank at 27 seconds.

Skip remains available, audio starts off each session, and reduced motion goes directly to the dossier. Teardown clears all timers and leaves zero terminal windows. Replays refresh data without forcing another cinematic.

The recovered dossier uses Segoe UI for reading and native controls; Consolas is reserved for logs and scores. Six navigation entries select the signal inspector and named hex chart. Native collapsed Details holds first/latest/best/weighted values and evidence. Combined score remains secondary and is out of 6000 only when all six games are measured; otherwise show Incomplete. Highlight the highest recorded game; show most improved only for an eligible positive change. Otherwise use neutral “Further replays optional” copy. A first attempt must not imply improvement. The 13px HTML mobile legend and viewport-fixed metrics panel remain; Escape closes metrics before the dossier. User references provide inspiration only; no reference raster is copied.

The ending uses desktop/terminal-takeover.mjs, terminal-takeover.css, ending.mjs, ending-data.mjs, ending.css and dossier.css. Desktop layout uses 220px game navigation, a dominant central named hex chart and a 300px signal inspector. Mobile navigation becomes two columns. Gameplay remains desktop only.

The main preview remains http://127.0.0.1:42884/dev/ending-preview.html and uses isolated sample QA storage. Native component data, scores, session validation and replay policy files remain unchanged. Closing the completion choice preserves Mail.

Verification: 148 tests passed, including the eight-second terminal timeline assertion. Desktop review approved shipment with no blockers; the first-attempt fallback uses neutral copy. A Tower replay from 730 to 900 showed +170, weighted 841 and combined 4682. At a 390px mobile viewport the document measured 382px without horizontal overflow. The metrics modal retains viewport-fixed positioning and Escape isolation. Earlier shell and gameplay verification remains applicable.
