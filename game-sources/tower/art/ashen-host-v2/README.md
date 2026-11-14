# Ashen Host: complete enemy families, WebP release

Generated with the built-in image-generation tool on 29 October 2026. This release completes the earlier soldier and hound prototype. Seven transparent 1536 × 1024 sheets each contain four southeast walk poses and four northeast walk poses; horizontal reflection supplies westward directions.

## Runtime artwork

All 57 ordinary enemy classes plus SiegeBoss use these families. These are seven illustrated families shared by the stat variants, not 58 separately generated sheets.

| Role ID | Primary enemy | Distinguishing silhouette |
|---|---|---|
| skitter | E001_Swarm | Pale skull shell and six crawling legs |
| soldier | E002_Basic | Kettle helmet, bone mask and broad shoulders |
| hound | E003_Fast | Low wolf body and bone muzzle |
| carrier | E004_Splitter | Coffin carried on the back; existing two-soldier split retained |
| berserker | E005_Rage | Red hood/cape and broad cleaver; existing rage behavior retained |
| shieldbearer | E006_Tank | Broad tower shield and heavy armor |
| warden | SiegeBoss | Fortress shoulders, crown helmet and massive arms |

Additional numbered variants inherit a family from stable artRole IDs assigned in the base constructor. Explicit roles on the six named enemies override that default. Runtime selection never depends on minified class names.

## Size and behavior

The draw envelope is the prior collection envelope multiplied by 1.05: (boss ? 164 : clamp(radius × 4.5, 54, 112)) × 1.1 × 1.05 world units. The user reduced the earlier ten-percent request to five percent for every family, including soldier and hound. Their draw envelope is now 62.37 world units, and the boss is 189.42 world units. Collision radii, health, speed, rewards, spawning and campaign progression retain their previous values.

Foot baselines are registered per pose; health bars follow visible character height. The renderer supplies small contact shadows. Reduced-motion mode uses a still pose. Death effects retain the correct artRole through their existing enemy clone.

## WebP conversion

The browser loads only the seven ashen-*-walk-v1.webp sheets from src/assets/ for enemy art. The legacy atlas and both prototype PNGs are no longer runtime dependencies. Original generated PNGs are archived here under originals/.

Lossless conversion retains full 1536 × 1024 dimensions. Every pixel's alpha channel and every visible RGB pixel were compared after decoding; all seven passed with zero differences. conversion-report.json records per-sheet byte counts. Total PNG size: 14,869,389 bytes. Total WebP size: 6,702,370 bytes, a 54.93% reduction.

## Source and prompts

The original soldier and hound prompts remain in ../ashen-host-v1/README.md. New sheets use the exact shared prompt below followed by the matching SUBJECT paragraph. The built-in image-generation tool produced PNG source sheets; Sharp/libwebp performed the explicitly requested lossless WebP conversion locally.

### Shared prompt

Use case: stylized-concept. Asset type: production 2D game sprite animation sheet for The Ashen Host medieval army in a parchment-map tower defense. Style is hand-painted illustrated medieval strategy-game miniature: charcoal-blue/slate armor, ivory bone masks or shell, restrained oxblood cloth accents, crisp dark ink silhouette, broad flat shaded color masses and very little small texture. Clear chunky proportions and thick limbs, readable at only 40-60 pixels tall. Fixed three-quarter overhead camera, grounded dimensional forms, not photorealism, plastic 3D or pixel art.
LAYOUT CRITICAL: exactly FOUR equal columns by TWO equal rows, eight poses of ONE identical character design, no borders. Top row: four consecutive walking/trotting poses facing diagonally RIGHT AND DOWN (southeast, front three-quarter). Bottom row: four consecutive poses facing diagonally RIGHT AND UP (northeast, rear three-quarter). Each row makes a four-pose looping walk cycle with alternating limbs and believable weight shift. Never change direction within a row. Same character proportions, equipment, colors, camera and scale across all eight cells. Full body visible and completely within its cell, 12% clear transparent margins on each side. Feet on consistent baseline within each cell.
Output landscape 3:2 canvas, ideally 1536 x 1024, strictly 4x2 evenly spaced cells. TRUE transparent alpha background. No backdrop, checkerboard painted into image, floor, shadows, glows, particles, text, labels, numbers, UI, borders, or extraneous objects. Engine supplies ground shadow. Do not show any other character type.

### skitter

SUBJECT: Bone skitter, the small swarming enemy. A low squat six-legged beetle-like vermin with one large solid ivory skull-shaped domed carapace, a charcoal-blue segmented body, six short thick clawed legs, two dark eye holes and ONE muted oxblood strap across its shell. Distinct rounded broad beetle silhouette, no canine features. Small but sturdy; large simple pale shell contrasts with tan map. Scuttling walk poses, no fragile hair-thin legs, spikes, chains or dripping effects.

### carrier

SUBJECT: Reliquary carrier, the splitter enemy that releases two soldiers on defeat. A stocky hunched armored medieval porter with very heavy boots and a broad squat iron coffin strapped upright to its back; coffin has one large ivory bone latch and a single dark red cloth band. Porter wears a simple bone mask and charcoal-blue shoulder plates. The oversized rectangular coffin/backpack and bent heavy stance form the unmistakable silhouette, distinct from ordinary soldiers. Broad shoulders, thick limbs, no thin chains, tiny carvings, extra figures, or equipment outside cell. Walking with weight of its cargo.

### berserker

SUBJECT: Ashen berserker, the enraging melee elite. A tall broad-shouldered fallen executioner wearing a simple ivory full-face bone mask, charcoal-blue iron armor, a short oxblood hood and a solid ragged oxblood half-cape, carrying ONE oversized broad short-handled iron cleaver low at its side. Forceful forward-leaning stride, hefty arms and boots; recognizable triangle of red cloth and single wide cleaver. Restrained and readable, no ornate trim, chains, spikes or long narrow weapons. No shield. Equipment identical in every pose.

### shieldbearer

SUBJECT: Ashen shield bearer, the heavy tank. A squat broad medieval armored infantry brute, charcoal-blue iron full helmet with one large ivory visor, thick heavy boots, a small oxblood cloth sash, carrying ONE oversized plain rectangular tower shield with slightly clipped top corners, slate-blue face and ONE broad ivory vertical bone emblem. Shield covers much of the torso, broad rectangular defensive silhouette. Clear heavy planted walking poses. No axe, sword, heraldic lettering, ornate filigree, spikes, thin straps or chains. Thick uncomplicated proportions.

### warden

SUBJECT: The Iron Warden, the final boss: a huge broad humanoid medieval siege golem made from charcoal-blue iron plates, two massive blocky forearms and planted armored boots, a simple ivory skull-like visor beneath a low heavy crown-shaped iron helmet with THREE broad blunt crenellations. Shoulder plates resemble two squat fortress battlements; one plain large oxblood tabard hangs at the waist. Imposing top-heavy castle-shaped silhouette, instantly distinct from the shield bearer and other infantry. Empty hands, no shield, no carried weapons. Armor made of a few large readable planes, no intricate chains, thin limbs, delicate spikes, glowing aura or baroque details. Four heavy walking poses per direction, arms swing slightly, not a static character turnaround.

