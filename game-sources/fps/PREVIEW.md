# Compression playtest — awaiting user acceptance

Play at http://127.0.0.1:42883/ while the local preview server is running.
This is a separate copy. No changes from this playtest were applied to the K: FPS.

## What changed

- Color maps use WebP quality 90; hand color maps use quality 95 at their existing
  resolution (up to 1024). Other weapon and selected prop maps are capped at 512.
  Resized normal/roughness/occlusion maps use lossless encoding.
- Eight separate world-gun files contain the original baked idle pose, no arm meshes
  and no animation clips. Only referenced vertex, index and skin data is retained.
- Startup requests the chosen primary, pistol and knife full rigs. Other first-person
  rigs download when selected. The equipped gun remains usable until the new rig is ready.
- Pending selections are invalidated by a new choice, death, respawn, round reset or
  quitting. Pickups are consumed only after a valid, still-nearby selection is ready.
- The Vector (`mp5` game identifier) now uses a thumbnail rendered from the actual
  retained Vector model rather than the old MP5 artwork. Its HUD, touch, ammo and
  kill-feed image references share this mapping and content-derived revision.

## Size and feasibility

- Current K: build: 59.07 MiB. Separate preview build: approximately 36.13 MiB.
- Observed startup with M4: approximately 21.53 MiB of decoded HTTP resource bodies,
  including game code, world guns, character/arena, sound and the three initial rigs.
  This is not a promised transfer time or compressed-wire size.
- Picking up the Vector adds its rig; the other full rigs remain unrequested.
- Option 3 is technically feasible. Two byte-identical encoded-texture groups were
  found between AK and carbine assets, worth 210,182 bytes (about 205 KiB) in this
  preview. Sharing those files is not implemented. A common newly authored hand rig
  would be a much larger art/animation change, not automatic deduplication.

## Validation

- Existing module/roster/audio checks and five graphics tests pass; static build passes.
- Independent review verified full rig data, 320 retained world accessors, 492 baked
  pose channels, GLB references and seven controlled loading/pickup lifecycle cases.
- Actual browser startup fetched only three full rigs and all eight world guns.
- All eight world poses were compared with their full-rig gun geometry: maximum
  point deviation below 0.000001 metres.
- Inspected M4 gameplay and Vector pickup/icon screenshots. Vector selection requests
  only its additional rig and displays the correct new thumbnail, without browser errors.
- Verified original K: public-file hashes remain unchanged.

The texture/detail tradeoff is for the user to judge by playing. This preview has not
been promoted to the main FPS. Historical OPTIMIZATION.md describes the earlier
lossless baseline; preview-assets-report.json describes these experimental variants.

To restart locally, run `python server.py 42883` from this directory. To regenerate
assets with the optional Sharp development dependency installed, run
`npm run assets:preview`, then `npm run check` and `npm run build`.
