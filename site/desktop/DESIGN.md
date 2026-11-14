---
name: Gamer Profile challenge desktop
description: A familiar Windows 11 desktop for a six-game challenge
colors:
  primary: "#0067c0"
  primary-hover: "#075ba4"
  ink: "#20242b"
  muted: "#58616e"
  line: "#e2e5ea"
  surface: "#f9f9fb"
  chrome: "#eef2f7"
  white: "#ffffff"
  selected: "#e8f1fd"
  ending-background: "#080e17"
  ending-panel: "#101c29"
  ending-cyan: "#7de8f5"
  ending-green: "#b6f57e"
  ending-warning: "#ff5261"
  dossier-background: "#0c1118"
  dossier-cyan: "#a4dbeb"
  dossier-reading: "#a5dbea"
  dossier-muted: "#91a9bd"
  dossier-green: "#b4d798"
  dossier-warning: "#ff5462"
typography:
  headline:
    fontFamily: '"Segoe UI Variable", "Segoe UI", Arial, sans-serif'
    fontSize: "27px"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-0.6px"
  body:
    fontFamily: '"Segoe UI Variable", "Segoe UI", Arial, sans-serif'
    fontSize: "14px"
    lineHeight: 1.65
  label:
    fontFamily: '"Segoe UI Variable", "Segoe UI", Arial, sans-serif'
    fontSize: "13px"
    fontWeight: 600
  measurement:
    fontFamily: 'Consolas, "Courier New", monospace'
    fontSize: "12px"
    lineHeight: 1.35
rounded:
  control: "5px"
  item: "6px"
  window: "10px"
spacing:
  compact: "8px"
  standard: "12px"
  roomy: "16px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.white}"
    rounded: "{rounded.control}"
    padding: "10px 16px"
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
  report-card:
    backgroundColor: "{colors.ending-panel}"
    textColor: "{colors.ending-cyan}"
    padding: "12px"
  dossier-panel:
    backgroundColor: "{colors.dossier-background}"
    textColor: "{colors.dossier-reading}"
  button-secondary:
    backgroundColor: "{colors.white}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "9px 16px"
---

# Design System: Gamer Profile challenge desktop

## Overview

**Creative North Star: "The Familiar Challenge Desktop"**

The familiar Windows desktop is the visual authority: compact Segoe labels, pale app surfaces, light Mica-like chrome and a restrained blue action color. Windows and their contents carry the experience; the shell stays quiet around the games.

Six distinct generated raster game icons provide folder identity. Authored SVG interface glyphs remain crisp and functional. This document records the approved implemented world.

**Key Characteristics:**
- Familiar Windows 11 proportions.
- Light surfaces with blue action and selection cues.
- Distinct raster game art inside compact desktop controls.

## Colors

Frontmatter is normative and extracted from desktop.css. Primary blue marks actions, focus and selected navigation accents. The deeper hover blue provides interaction feedback. Ink carries reading text; muted carries supporting labels. Surface and white separate folder, list and reading areas. Chrome supports title bars, line supplies quiet dividers, and selected supplies the pale game selection fill.

The retained ending tokens describe the original terminal/report subsystem. The dossier-prefixed tokens govern the approved recovered dossier: charcoal ground, ice cyan headings, muted blue-gray support, restrained green measurements and red staged warnings. All incumbent light Windows shell tokens remain unchanged.

**The Action Blue Rule.** Reserve the primary accent for actionable and selected states.

## Typography

Use Segoe UI Variable, Segoe UI, Arial, sans-serif for desktop reading and controls. The report uses Segoe UI; Consolas with Courier New/monospace fallback is reserved for terminal status, logs and measurements. Native-size labels and modest semibold hierarchy keep the desktop familiar. Body copy uses the body role; game names and actions use compact labels. Title bars use Segoe UI at 12px with a 40px line-height. Supporting labels generally range from 11px to 13px. Large headings belong in reading panes.

## Layout

The desktop reserves 52px at the bottom for the centered taskbar. WinBox windows drag, resize, minimize and maximize. Mail has folder navigation, message list and reading pane. Challenge Games has navigation, a three-column icon grid and detail pane, plus toolbar and status bar. Reading copy is capped at 65ch.

Desktop keyboard/mouse is the supported product. At widths up to 760px or with a coarse pointer, the explicit Desktop only message replaces the shell. Gameplay remains desktop only. The completion choice and ending report are responsive exceptions: a three-column dossier with 220px six-game navigation, a dominant central named hex chart and a 300px signal inspector. Below 1250px the inspector moves beneath the chart; below 950px the layout stacks with three-column navigation, and below 760px navigation uses two columns. Desktop radar axes are named; mobile uses indices with a separate 13px HTML legend. The metrics panel is fixed to the viewport, including after report scrolling.

## Elevation & Depth

Pale chrome and solid reading surfaces establish depth. Windows use 0 12px 36px #00000038, Start uses 0 10px 40px #00000038, and notifications use 0 8px 26px #00000030. Contextual backdrop blur is 30px. Keep blur on desktop chrome and floating surfaces, with solid reading content. Reduced-motion preferences suppress animation and transitions.

## Shapes

Windows use the window radius; maximized windows become square. Controls use compact rounded corners and game tiles use the item radius. Taskbar buttons are 42px square. Title-bar controls are 46px wide and 40px high. Focus-visible uses a 2px primary outline with a 2px offset.

## Components

Primary and secondary buttons use the frontmatter variants. Search fields are white and lightly outlined. Selected navigation uses pale fill and a narrow blue indicator. Game tiles combine generated art, name and textual status so availability is not color-only. Detail art is 104px square; grid art is 66px by 62px with contain sizing. Six 128px WebP icons total 100,810 bytes (about 98.4 KiB), with provenance in the icon manifest.

Mail attachments are clickable folder rows. Results mail shares the challenge mail hierarchy. Gameplay and metrics occupy windows with native chrome. Keep the live engine mounted when hidden to preserve gameplay state.

The wallpaper is local Microsoft Windows img0.jpg, for preview only; replace it with owned or licensed art before public release. Vendored WinBox 0.2.82 retains its Apache-2.0 license.


**Immersive gameplay controls**

The shared Gamer Profile play bar is hidden during all six games. Each game owns its pause, sound and graphics options: Circuit Link cabinet Menu (sound/graphics), Tower battle menu (sound), Kitchen pause menu (sound/controls), Kart Rush Apex pause menu (sound), Pool Deathmatch pause menu (sound/graphics), and Cellar Stray native Godot pause menu (sound; Escape toggles). No Dev stats launchers appear during play; the final report retains detailed metrics.

The WinBox title bar uses three accessible, tooltip-labelled icons: record attempt and continue, fullscreen game, and save and exit. Fullscreen targets the player iframe using the browser Fullscreen API, excluding the entire desktop and title bar. Escape returns to the window. The persistent player still authenticates commands and uses the existing save, finish-attempt and scoring paths. Game-window status messages report save failures. Desktop mail notifications are hidden when opening gameplay.

Verification: six-game production build, Godot HTML5 export, 143 collection tests, FPS module/graphics checks, native menu interaction checks across all six games, true fullscreen at 1440 × 900, next-game progression, and save/exit. Tests use isolated QA storage.


**Desktop refinements**
Fullscreen retains a small Windowed button inside the player, authenticated by the existing parent/frame identity, so leaving fullscreen is available to pointer users. Titlebar controls use a fixed three-slot flex row. Folder details omit previous results and show Plays used including the initial campaign (four total for most games, six for Cellar). Actual replay limits and scoring are unchanged. Tower no longer offers campaign restart in the pause panel or via R; native breach retry and campaign-end replay remain. The FPS briefing uses a roughly50KB WebP still captured from the actual arena, documented beside the asset, plus compact controls. The approved terminal ending now supplies the results reveal.


**Terminal ending and report**

The completion choice uses native Windows 11 proportions: title-bar app icon, information icon and bottom-aligned Replay/Reveal actions. Completion eligibility and the existing Cellar replay allowance remain authoritative.

Seven real WinBox terminal windows cycle across 0–8 seconds, with at most four visible. Synthetic hex, binary and fake paths execute no commands and read no files. Text streams every 35ms in roughly 30–60-character chunks. From 8–11 seconds, CRT signal loss uses fine 768×432 static, narrow RGB edges, clipped horizontal bands, a rolling bar and two short dark drops. Avoid overall skew or cartoon bounce. From 11–19 seconds, a broken red warning frame, outline warning geometry and layered code introduce three progressive information messages. Fragments and a black cut occupy 19–22 seconds. The recovered dossier appears at 22 seconds; Alex admits the prank at 27 seconds.

Skip remains available, audio starts off each session, and reduced motion goes directly to the dossier. Teardown clears all timers and leaves zero terminal windows. Replays refresh data without forcing another cinematic.

The recovered dossier uses Segoe UI for reading and native controls; Consolas is reserved for logs and scores. Six navigation entries select the signal inspector and named hex chart. Native collapsed Details holds first/latest/best/weighted values and evidence. Combined score remains secondary and is out of 6000 only when all six games are measured; otherwise show Incomplete. Highlight the highest recorded game; show most improved only for an eligible positive change. Otherwise use neutral “Further replays optional” copy. A first attempt must not imply improvement. The 13px HTML mobile legend and viewport-fixed metrics panel remain; Escape closes metrics before the dossier. User references provide inspiration only; no reference raster is copied.

**The Bounded Performance Rule.** Confine red warnings, RGB tearing, terminal logs and fragmentation to the staged ending; keep the report readable and the Windows shell visually familiar.

## Do's and Don'ts

### Do:
- Do keep controls compact and keyboard focus visible.
- Do use raster art for game identity and SVG for interface glyphs.
- Do keep blur on chrome and floating surfaces.

### Don't:
- Don't turn the desktop into a dashboard or marketing page.
- Don't add mobile gameplay; keep the completion choice and report responsive.
- Don't treat the Microsoft wallpaper as a public-release asset.

