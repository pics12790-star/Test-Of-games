# Third-party notices and asset licenses

The MIT license in [LICENSE.md](LICENSE.md) applies to original project-owned code, including the collection shell, scoring/replay system and Kitchen Chaos code. It does not replace licenses on incorporated third-party games, libraries, images, models, fonts or audio. Those retain the notices below.

Reviewed 14 November 2026. This inventories identified notices and gaps; it is not a statement that every shipped asset has been cleared. This collection includes six games. The Tower is treated as MIT based on its README declaration.

Paths below are relative to this repository unless marked otherwise. The external STOMPER source notice is bundled at [LICENSES/STOMPER-MIT.txt](LICENSES/STOMPER-MIT.txt). Source folders may contain retained or optional assets that are not used by the current game route; those remain distinguished below.

## Games and repositories

| Game | Identified license | Evidence / attribution |
|---|---|---|
| Circuit Link, derived from Re-Wire | MIT | `game-sources/puzzle/LICENSE`; copyright 2018 Jan Mankopf. Preserve the copyright and license notice. |
| The Tower | MIT (README declaration) | `game-sources/tower/README.md`, License section. The README declaration is accepted as the upstream license evidence. |
| Kart Rush Apex | MIT | `game-sources/racing/LICENSE`; copyright 2026 BridgeMind. |
| Pool Deathmatch, derived from CORO SOLTO | AGPL-3.0 | `game-sources/fps/LICENSE`. Preserve notices and comply with applicable distribution/source requirements, including the modified network version's source offer. Asset licenses remain separate. |
| Cellar Stray, derived from STOMPER | MIT | `game-sources/stomper/LICENSE`; copyright 2023 Diego Escalante. README links https://github.com/diego-escalante/GO2022-Stomper . |
| Project-owned collection shell, scoring/replay code and Kitchen Chaos code | MIT | [Root LICENSE.md](LICENSE.md). Kitchen Chaos is project-owned code as confirmed by the project owner; its third-party assets retain their separate licenses. |

## Runtime libraries and tools

| Component | License / status | Evidence |
|---|---|---|
| WinBox | Apache-2.0 | `site/desktop/vendor/LICENSE.winbox.txt`. |
| Three.js | MIT | Dependency LICENSE / existing `LICENCES.md`; FPS vendor notices. |
| lil-gui | MIT | Dependency notice; kitchen debug controls. |
| meshoptimizer decoder | MIT | `game-sources/fps/public/vendor/meshopt_decoder.module.js.LICENSE`; Arseny Kapoulkine. |
| Godot 3.5 runtime | MIT plus bundled third-party notices | STOMPER README identifies Godot 3.5. Engine notice is distinct from the game's license. https://godotengine.org/license/ and its linked third-party component list. Verify notices for the actual exported engine build. |
| Vite, esbuild | MIT | Build-only dependencies documented by existing inventory. |
| TypeScript, Playwright, Sharp | Apache-2.0 | Build/test tooling documented by existing inventory. Sharp's native dependencies retain their own licenses. These tools are not all shipped browser libraries. |

## Models, illustrations, sprites and icons

| Asset group | Identified license / provenance | Evidence |
|---|---|---|
| KayKit Adventurers, Restaurant Bits | CC0 | `game-sources/kitchen/public/assets/kaykit/Adventurers-License.txt`, `Restaurant-Bits-License.txt`; Kay Lousberg. |
| FPS animated AK, carbine, shotgun, sniper, pistol, knife | CC BY 4.0 | DJMaesen; model-specific source URLs and adaptation notes in `game-sources/fps/public/models/animated/CREDITS.md`. |
| FPS M4 and Kriss Vector; Vector-derived thumbnail | CC BY 4.0 | BarcodeGames / BarcodeGame as credited per source; same weapon credits file. Credit creator, source, license and modifications. |
| Shoji screen | CC BY 4.0 | Geraldo Pratama Wahyu Teddy; `game-sources/fps/public/models/props/BATHHOUSE-CREDITS.md`. |
| Japanese bath stool and bucket | CC BY 4.0 | Shorty_Digitan; same bathhouse notice. |
| Retained fallback WRAD arms | CC0 | wriks; dark texture credit Royalty3D; `public/models/fparms/WRAD-SOURCE.md` and `WRAD-LICENSE.txt` under FPS. Do not assume they are the currently selected weapon arms. |
| Optional Mixamo animation pack | Adobe Mixamo terms, not MIT/CC0 | `game-sources/fps/public/models/anims/mixamo/SOURCES.md`. It is documented as an alternate animation route. Review Adobe terms and raw asset redistribution restrictions rather than treating the mirror repository as the license. |
| Other FPS props / generated characters | Per-file; some generation-account publication terms unconfirmed | `game-sources/fps/public/models/props/FONTE.md`, embedded GLB metadata and retained manifests. Do not generalize the weapon or game license to these assets. |
| Generated puzzle/Tower art, cellar cat/enemies/tiles, six game shortcut icons, two parody game covers | Generated for this project; no blanket CC0/MIT declaration | `game-sources/puzzle/ASSET_SOURCES.md`, art-generation records, `site/desktop/icon-manifest.json`, `site/desktop/assets/curiosities/ASSET-SOURCES.md`. The generated-image service's terms and separate recognizable branding/trademark issues still apply. |
| Underwater background derivative | User-supplied; original creator/license unverified | Puzzle `ASSET_SOURCES.md` documents the original SVG archived outside the public build and its active WebP derivative. Conversion does not change licensing. |
| Microsoft wallpaper and extracted app/system icons | Proprietary Microsoft assets; redistribution permission not established | Wallpaper from `C:/Windows/Web/Wallpaper/Windows/img0.jpg`; exact Office/Windows icon executable paths and indices in `site/desktop/assets/curiosities/local-icon-sources.json`. Extraction from an installed copy does not establish a web redistribution license. |

## Music and sound

| Asset group | Identified license / status | Evidence |
|---|---|---|
| FPS gunshots / gun actions | CC0 | Ben Jaszczak et al., Free Firearms SFX Library; `game-sources/fps/public/audio/CREDITS.md`, `LICENSE-CC0.txt`. Edited events retain their source provenance. |
| FPS approved footsteps, impacts, interface sounds and pain clips | CC0 where individually credited | qubodup, Kenney, GO_s0unds123, cedarstudios, unfa and other individually recorded contributors in FPS audio credits and approved source manifests. |
| FPS WARLORD announcer W1–W6 | CC BY-SA 4.0 | VoiceBosch; https://opengameart.org/content/warlord-video-game-announcer . Edited clips need attribution and the same license for adaptations. FPS audio credits record trimming, level changes and conversion. |
| FPS additional Kenney announcer/interface clips | CC0 | FPS audio credits and `approved-voice-sources.json`. |
| FPS deep-water footsteps, original ID 553863 | **UNVERIFIED** | brunoauzet; https://freesound.org/s/553863/ . Existing credits explicitly do not assert CC0. |
| Circuit Link piano loop and four supplied effects | **UNVERIFIED** | `game-sources/puzzle/src/assets/audio/CREDITS.md`: josefpres piano 871863, o_ciz click 475435, creatorshome click 357350, community-named ding 36029 and lamp buzz 6132. Filenames alone are not license evidence. |
| Tower medieval ambience and recorded click/impact files | **UNVERIFIED** in reviewed notices | `game-sources/tower/public/audio/ambient-medieval.mp3`, `powerup-click.wav`, `powerup-denied.wav`, `arrow-impact.wav`; original ambient WAV retained under `art/audio-sources/`. Compression verification is not a license notice. |
| Racing / kitchen procedural sound, puzzle cable/hum, takeover cues | Synthesized by project/game code | Existing inventory and audio modules. Original project-owned code is covered by the root MIT license; independently licensed assets retain their own terms. |
| Original STOMPER audio | Repository MIT notice; README describes original production using Chiptone, Audacity and PO-20 | STOMPER README and `Audio/`. No separate third-party audio exception was identified in the notices reviewed; retain the repository's author/license credits. This does not license newly imported audio automatically. |

## Fonts

- Barlow Condensed and Share Tech Mono: SIL OFL 1.1 notices included with the puzzle console assets (`barlow-OFL.txt`, `share-tech-OFL.txt`).
- Lora and Cinzel: SIL OFL 1.1 notices included under `game-sources/kitchen/public/fonts/`.
- Other bundled fonts, including FPS Rajdhani, JetBrains Mono, Bebas Neue, Barlow variants and Anton, plus puzzle `instrument.woff2`: verify exact downloaded versions and retain their specific notices. Their presence does not prove the notices were shipped.
- Segoe UI, Consolas, Calibri and other CSS system-font references use locally installed fonts; that differs from distributing font binaries.

## Publication items still open

1. Retain the upstream game notices. The Tower is MIT from its README; project-owned Kitchen Chaos code is covered by the root MIT license.
2. Confirm the unresolved audio sources, underwater source and retained generated-model account terms.
3. Replace the extracted Microsoft assets with owned/licensed alternatives or establish permission. They are not open-source icons.
4. Retain author/source/adaptation credits for CC BY assets and CC BY-SA announcer edits.
5. Provide the applicable AGPL corresponding-source offer for the modified FPS; verify what constitutes the covered work separately from unrelated assets.
6. Complete font and Godot third-party notice packaging; reconcile this inventory with the exact release asset list before calling the release fully cleared.

## Official references consulted

- GNU AGPL-3.0: https://www.gnu.org/licenses/agpl-3.0.html
- CC BY-SA 4.0: https://creativecommons.org/licenses/by-sa/4.0/
- Godot engine license: https://godotengine.org/license/
- Microsoft content permissions: https://www.microsoft.com/en-us/legal/intellectualproperty/copyright/permissions
- Microsoft brand guidelines: https://www.microsoft.com/en-us/legal/intellectualproperty/trademarks

See [LICENSE.md](LICENSE.md) for the repository-level license summary and [LICENSES/README.md](LICENSES/README.md) for bundled copies. UNVERIFIED entries remain unresolved; no permission is inferred from public repository access.
