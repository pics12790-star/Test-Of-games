# Firearm recording credits

Source recordings: Free Firearms SFX Library by Ben Jaszczak (2014).
Mirror: https://github.com/buddingmonkey/FreeFirearmsSFXLibrary
Licence: CC0 1.0 Universal; see LICENSE-CC0.txt.

Changes: split repeated-shot recordings into individual events; retained attack lead-in and decay, applied short edge fades, peak-normalised to approximately -1.1 dBFS, converted to 48 kHz mono PCM16 WAV. No audio was synthesized for these files.

Game weapon | Source recording
---|---
ak | Prepared SFX/AK-47/C_28P.wav
m4 | Prepared SFX/AR-15/D_32P.wav
mp5 | Prepared SFX/Carl Gustav M45/G_31P.wav
shotgun | Prepared SFX/Nova/O_21P.wav
awp | Prepared SFX/Tikka/W_29P.wav
pistol | Prepared SFX/1911/A_42P.wav
scar (scoped carbine) | Reuses the AR-15/M4 recordings above.

Vector uses the Carl Gustav M45 9mm SMG recording as a substitute; sniper uses Tikka Model T3 .30-06.
Tikka uses its right channel because the left has a prominent secondary transient approximately 250 ms after the attack. Other sources use the stereo average.
Cuts and technical waveform measurements were checked; perceptual listening / realness classification was not performed.

## Footsteps and AK reload actions

- Ground: FPS Footsteps Loop by qubodup, https://freesound.org/people/qubodup/sounds/816019/ (CC0). The source credits Hiking Boot Footsteps on Stone by Fission9 and Footsteps on Tile by jtnewlin13 (both CC0).
- Water: deep-water-footsteps.wav by brunoauzet, supplied by the project owner; original ID 553863, https://freesound.org/s/553863/. The source page was unavailable during setup; its licence is not asserted to be CC0.
- AK magazine removal / insertion: Free Firearms SFX Library, C_11.wav / C_10.wav (CC0).
- AK bolt pull / release: Free Firearms SFX Library, C_12.wav / C_13.wav (CC0).

Changes: selected individual events, converted to 48 kHz mono PCM16, adjusted levels and added short edge fades. Earshot 0.3.0 (CLAP + AudioSet) was used for source analysis; gun-action identification also follows the library master sheet.

## Approved audition choices — 2026-10-28

S2 replaces the sniper shot; all other gunshots remain unchanged. User-approved IDs: S2, R1, R2, R3, R4, R5, E1, E2, E3, E4, K1, K2, K4, I2, I5, I6, I9, I10, P1, P2, U1, U3, U4, U7, U8, U9. P3 pain reel was additionally approved for individual pain clips and its third chronological grunt for deaths. No rejected or undecided candidate was added. Reloads use individual recorded actions, not the assembled preview WAV. Quiet kill/respawn cues reuse approved U4/E3 while further candidates await a separate audition.

The Freesound S2 and P3 sources are HQ MP3 previews decoded to 48 kHz mono PCM16 WAV; this conversion does not restore lossless quality. Short edge fades/level changes were applied. All sources below are CC0-1.0.

- qubodup: https://freesound.org/people/qubodup/sounds/182051/ — CC0-1.0.
- Ben Jaszczak et al.: https://opengameart.org/node/21826 — CC0-1.0.
- Kenney: https://opengameart.org/content/50-rpg-sound-effects — CC0-1.0.
- Kenney: https://kenney.nl/assets/impact-sounds — CC0-1.0.
- GO_s0unds123: https://freesound.org/people/GO_s0unds123/sounds/730351/ — CC0-1.0.
- cedarstudios: https://freesound.org/people/cedarstudios/sounds/148840/ — CC0-1.0.
- Kenney: https://opengameart.org/content/interface-sounds — CC0-1.0.
- unfa: https://freesound.org/people/unfa/sounds/610998/ — CC0-1.0.

Detailed source action names, preview IDs and cut times: approved-sources.json. Pain cuts from P3: grunt 1 (1.105–2.200s), grunt 2 (4.890–6.095s), grunt 4 (10.395–11.300s). Death: grunt 3 (7.130–8.265s). No complete grunt reel is played in-game.

## Shotgun update — 2026-10-29

Shotgun shots now use user-selected Prepared SFX/Nova/O_17P.wav from the Free Firearms SFX Library (Ben Jaszczak et al., CC0). Split separated shots, edge-faded and converted to 48 kHz mono PCM16; other guns unchanged. Pain/death grunts now play only for the local player.

## Shotgun update — 2026-10-29

Shotgun shots now use user-selected Prepared SFX/Nova/O_17P.wav from the Free Firearms SFX Library (Ben Jaszczak et al., CC0). Split separated shots, edge-faded and converted to 48 kHz mono PCM16; other guns unchanged. Pain/death grunts now play only for the local player.

## Approved announcer update — 2026-10-29

W1–W6: WARLORD by VoiceBosch, https://opengameart.org/content/warlord-video-game-announcer — CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/). Modified audio retains CC BY-SA 4.0: silence trimmed, level adjusted, edge faded, converted to 48 kHz mono WAV. Attribution: VoiceBosch. No endorsement implied.

M1/M5: Voiceover Pack by Kenney.nl, https://opengameart.org/content/voiceover-pack-40-lines — CC0. C1: Kenney Interface Sounds, https://opengameart.org/content/interface-sounds — CC0. C3: Kenney RPG Audio, https://opengameart.org/content/50-rpg-sound-effects — CC0. Same preview edits as above. Exact source filenames and hashes are in approved-voice-sources.json. No undecided round-number or cmesias voice clips were installed. Aim-in/out audio is disabled.
