## Current production assets (30 October 2026)

The runtime uses the WebP files, fonts and recorded audio currently in src/assets. Historical PNG sources and underwater-scene.svg mentioned below have been removed from the active game and preserved, with SHA-256 checksums, in ../../../_backups/kitchen-wire-assets-2026-10-30/wire/. The historical provenance notes below are retained. No license or font/audio credit files were removed.

# Recording Studio asset

## Production encoding (29 October 2026)

The active hull, console artwork and user-provided underwater scene are shipped
as quality-90 WebP derivatives. The original PNG/SVG files remain in src/assets
for provenance and future editing; the production allowlist excludes them and the
unused studio-panel, submarine-fittings and submarine-fan images. Original licenses
and the existing unverified SVG status are unchanged. Audio recordings and OFL
font notices remain included. The underwater derivative is 2048 pixels wide.

The 14 loaded image sources totalled 9,121,363 bytes; their WebP derivatives total
1,508,788 bytes. An AVIF hull trial was also generated (323,082 bytes versus WebP
535,246 bytes); WebP is used consistently in this pass. A screenshot comparison
of the unchanged High-mode board measured mean absolute RGB difference 1.81/255
and PSNR 39.84 dB, and was visually reviewed for node shape, labels and material.

## Current approved console (29 October 2026)

Current audio: user-supplied metal/digital clicks, lamp buzz, full completion ding
and the josefpres piano loop are compressed into src/assets/audio/. CREDITS.md in
that directory retains filenames, cue mapping, edits and unverified licensing.
The prior claim of entirely procedural audio no longer describes this revision.

The outer page background is src/assets/underwater-scene.svg, copied unchanged
from the user's supplied Downloads/37130 (1).svg on 29 October 2026. It contains
the reef, fish and turtle scene; no generated replacement is used. The file is
self-contained. Its original creator and license have not been supplied or
verified, so it is recorded as user-provided artwork with unverified licensing.
It appears only around the original-size cabinet; the playable hull is unchanged.

The live version now uses the user's selected second submarine arcade console.
Its generated production files live in src/assets/console/. The matched skin includes
rusted enamel panel frames, display bezel, mechanical key, grab handles and material
swatches. Replacement opaque sprites are steel guide rollers, ceramic INS reels,
recessed fan hazards and socket mounts. Separate pilot lights, labels, the plug,
cables, faults, controls and statistics remain live code.

The accepted image and the two fresh Image Gen production atlases are preserved in
design/wire-console/ at the collection root, with the design and generation brief.
Atlas pieces are extracted as ordinary runtime assets. No opacity wash is applied
to the previous round fittings. Original hull art is unchanged. Historical art
records below describe earlier passes, rather than the currently loaded hardware.
The local Barlow Condensed and Share Tech Mono fonts include their SIL OFL notices.

Current version: Submarine Control Room. Its metal panel, brass fittings, spinning fan blades,
cables, sleeves and fault warnings are drawn in code. The studio background below is retained
as an unused previous-theme asset and is no longer loaded by the game.

Date: 27 October 2026 (Asia/Calcutta).

- File: src/assets/studio-panel.png (copied to dist/assets by the build).
- Created with the built-in imagegen tool for this project.
- Reference: the Recording Studio quadrant of the user's selected four-theme generated comparison.
- Sockets, cables, labels, meter, menus and controls are drawn in code, rather than embedded in the background.
- Original Re-Wire source and its MIT notice remain credited separately.

Generation prompt:

Use ONLY the bottom-right Recording Studio quadrant as a MATERIAL reference. Generate one standalone empty 16:9 top-down background texture for the actual cable puzzle game. Fill almost the entire image with a pale warm cream enamel metal faceplate, softly worn, subtle fine scratches and very faint speckling, evenly lit and high contrast for dark game objects. The centre 94% of the image must be completely empty of equipment, graphics or marks. At the very outer 2% edges only, narrow dark walnut trim and a few tiny realistic screw heads. Straight orthographic view, no perspective, no room, no hand, no dramatic lighting. Match the restrained tactile studio equipment materials of the selected reference. Absolutely NO cables, sockets, nodes, knobs, buttons, labels, text, logos, gauges, dividers, UI, diagrams or interface. This is a quiet equipment background underneath real game objects drawn separately in code, not another mockup. Wide landscape 16:9, high quality game-ready texture.


## Reference-matched submarine fittings

src/assets/submarine-fittings.png was generated with the built-in imagegen tool using the selected
bottom-left Submarine Control Room quadrant. The transparent atlas contains a brass indicator node,
ceramic insulator, trident OUT plate and octagonal IN plate. Live/error lamp states and the rubber
plug are drawn in code. Existing circular collision sizes, cable anchors and all ten levels are unchanged.

Prompt: Create a transparent 2x2 game sprite atlas matching only the submarine quadrant: circular
segmented brass power node with amber glass centre; brass/ceramic insulator; rectangular trident OUT
plate with recessed socket; octagonal IN socket plate. Orthographic worn brass, screws, machined
edges, dark recesses, equal transparent margins. No text, cables, attached plugs, backgrounds or UI.


## Hull and fan reference pass

- src/assets/submarine-hull.png: built-in imagegen, based on the bottom-left reference. Prompt: empty orthographic weathered deep-teal steel faceplate; chipped paint, rust at edges, brass rim and rivets, cropped far-left porthole; restrained central wear; no UI, objects, sockets or cables.
- src/assets/submarine-fan.png: built-in imagegen, based on the brass fitting atlas. Prompt: centred transparent top-down four-blade steel ventilation hazard, realistic weathered brass housing, screws and worn yellow/black hazard rim; no text, cables, UI, grille or background. Only the inner blade region is animated.
- Fitting sizes increased without changing cable anchors or collision radii. The yellow cable, green live stripe, grey insulation and red fault warnings are rendered in code.
