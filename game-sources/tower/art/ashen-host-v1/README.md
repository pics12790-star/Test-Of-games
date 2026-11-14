# Ashen Host: soldier and hound, v1

Generated with the built-in image-generation tool on 29 October 2026. Two transparent 1536 × 1024 sheets, each a 4-column × 2-row grid. Top row faces southeast; bottom row faces northeast; engine mirrors for westward movement. Original generated outputs retained in the Codex generated_images folder.

## Integration

- Soldier replaces only E002_Basic; hound replaces only E003_Fast.
- Draw envelope: 65.34 world units, exactly 1.10 × the collection's prior 59.4-unit size. At a 1280 × 720 desktop viewport the current battlefield yields approximately 45 visible CSS pixels for this envelope.
- Hit radii (10 and 8), health, speed, damage, spawning, and rewards retain their original values.
- Frames share one scale; foot baselines are aligned per pose, and health bars follow visible body height.
- Contact shadows are drawn by the renderer; reduced-motion mode displays a still pose.
- The original atlas and other enemy types remain in place. These are four-pose front/rear walk prototypes, not 3D models or eight-direction animation.

## Saved assets

- src/assets/ashen-soldier-walk-v1.png
- src/assets/ashen-hound-walk-v1.png

## Soldier generation prompt

Use case: stylized-concept. Asset type: production 2D game sprite animation sheet on TRUE TRANSPARENT background, for a medieval parchment-map tower defense viewed in a fixed three-quarter overhead perspective.
Subject: ONE character design, the Ashen Host infantry soldier: stocky fallen medieval footsoldier, broad readable shoulders, plain charcoal-blue iron kettle helmet and shoulder plates, pale bone face mask with a single dark eye slit, a short muted oxblood tabard, substantial boots, one short broad sword carried low. Compact shapes, restrained hand-painted ink outlines, large flat shaded color masses. Cool slate armor and ivory face contrast against a tan map. Detailed enough to feel illustrated, simplified enough to read at only 45 pixels tall. No tiny chains, spindly limbs, thin decoration, fire, glows or particles.
LAYOUT IS CRITICAL: exact grid FOUR COLUMNS by TWO ROWS, eight equal cells, no dividers. Each cell contains exactly one full-body pose of this SAME identical soldier. Top row: four consecutive walking poses facing diagonally RIGHT AND DOWN (southeast, front three-quarter). Bottom row: four consecutive walking poses facing diagonally RIGHT AND UP (northeast, rear three-quarter). Same scale, proportions, equipment and camera across all eight poses. Feet consistently on same baseline within each cell. Alternate legs, believable weight shift and counter-swing; four poses make a looping walk cycle in each row. Never change facing direction within a row. Entire body and sword fit inside its own cell with at least 12% transparent margins. No character crossing cell boundaries.
Style: restrained illustrated medieval strategy-game miniature, grounded dimensional volumes with crisp dark silhouette and warm off-white highlights; NOT photorealistic, not plastic 3D, not pixel art, not ornate concept illustration.
Output canvas landscape 3:2, ideally 1536 x 1024. Exactly 4x2 equally spaced grid. Background completely transparent alpha with no painted ground, no contact shadows (engine supplies those), no opaque panels, no checkerboard drawn into image. No text, labels, numbers, frame borders, title or UI.

## Hound generation prompt

Use case: stylized-concept. Asset type: production 2D game sprite animation sheet on TRUE TRANSPARENT background, for a medieval parchment-map tower defense viewed in fixed three-quarter overhead perspective.
Subject: ONE creature design, the Ashen Host war hound: powerful compact wolf-shaped undead siege hound, long low charcoal-blue body, broad ivory bone muzzle mask with ONE small dark eye, two simple slate iron shoulder plates, a short muted oxblood cloth collar or harness, thick legs and paws, long thick tapered tail. Readable animal anatomy and strong canine silhouette. NO giant spikes, thin straps, chains, exposed ribs, drips, flames, glows, particles, or ornate carvings. The pale muzzle and slate back should remain recognizable at only 45 pixels wide. Closed or slightly open jaw, no enormous cartoon teeth.
Style: restrained illustrated medieval strategy-game miniature. Hand-painted ink outline, subtly textured broad flat shaded color masses; crisp dark silhouette, slate grey armour, ivory mask, oxblood accent. Grounded dimensional forms, NOT photorealistic, not plastic 3D, not pixel art. More simple game sprite than detailed concept illustration.
LAYOUT IS CRITICAL: exact grid FOUR COLUMNS by TWO ROWS, eight equal cells, no dividers. Each cell contains exactly one full-body pose of the SAME identical hound. Top row: four consecutive RUNNING/TROTTING poses facing diagonally RIGHT AND DOWN (southeast, front three-quarter). Bottom row: four consecutive RUNNING/TROTTING poses facing diagonally RIGHT AND UP (northeast, rear three-quarter). Same scale, proportions, armour, markings and camera across all eight poses. Four distinct leg positions make a looping grounded trot for each row. Head always on RIGHT, tail on LEFT; whole hound fits each cell without touching boundaries, 12% transparent margins on every side. Same ground baseline inside each cell. Do not stand the hound upright.
Output canvas landscape 3:2, ideally 1536 x 1024. Exactly four columns and two rows evenly spaced. TRUE fully transparent alpha background, no painted ground, no shadows (engine adds ground contact), no opaque panels, no checkerboard drawn in, no vignette. No text, labels, numbers, frame borders, title or UI.

