# Tower siege, round-four easing and enemy catalogue

Implemented 29 October 2026 in both standalone Tower and the canonical gamer-profile-site Tower sources.

## Moderate Warden encounter

- Base health 5,600; current default MEDIUM round-six scaling produces 9,011 HP. It approaches at base speed 20, then stops inside the tower's attack range.
- Two phases: normal siege above half health; cracked armour and a mixed hound/heavy escort below half health. Armour cracking is a visual transition, without a new damage-resistance penalty.
- First summon four seconds after entering siege; later intervals 6.5 seconds in phase one or 5.5 seconds in phase two. A 1.5-second warning appears in the encounter HUD and at the boss's feet.
- Two minions per summon; no more than three waves total or four living escorts simultaneously. Escorts use normal coin rewards. There are no additional direct life-draining boss attacks.
- A single dedicated boss health bar replaces the small bar over its head. Health and phase remain readable while the battlefield stays otherwise clear.
- A checkpoint captures coins, score, tower statistics and upgrade levels immediately before the boss spawns. Retry spends the lost life and restores that checkpoint, so round six does not replay and escort coins cannot be farmed across retries.

## Round four

Enemy movement is multiplied by 0.945 only in round four: exactly 5.5% slower. The slowdown also applies to soldiers released by defeated carriers. Wave counts, timings, health and rewards remain unchanged. This is a movement adjustment, not a claim that perceived difficulty is numerically measurable.

## Catalogue

Seven illustrated family entries with behaviour and counter tips. Available from the pause panel and opening briefing, or C during play. Modal presentation pauses the game. Closing a catalogue opened from Pause leaves the game paused; closing one opened with C during play resumes play. The combined header's Pause button is disabled while the briefing or catalogue is open.

Portraits reuse the already-loaded WebP animation frames, so the catalogue adds no new image downloads. Native dialog, keyboard close, visible focus and a scrollable mobile layout are retained.

Alternative placement: the combined header's Settings menu. The pause-panel placement is implemented to keep the battlefield and shared header compact.

## Validation

- All 29 Node regression tests passed, including nine tests for movement, inherited child speed, siege position under slow effects, summon warning/caps, rewards, boss death and checkpoint restoration.
- Browser checks passed for all seven portraits, desktop/mobile overflow, Escape, nested briefing restoration, C pause/resume and the combined header control handshake.
- Actual seeded MEDIUM Game.update simulations at 60 steps per virtual second, with one legal purchase per 0.5 seconds: the Range/Chain strategy won 20/20 runs, retaining at least two lives. A second upgrade strategy won 17/20, with its losses in round four.
- Successful sampled boss combat lasted approximately 17.3–20.1 seconds after the first hit. These are automated-strategy checks, not a measured human win rate.
- balance-final.json contains all 40 simulated runs. Screenshots show the catalogue and the boss's second-phase warning.
## Reinforcement flank revision

The requested assassin was cancelled before implementation. Reinforcements reuse existing E002 infantry (phase one), E003 hounds (phase two) and the large E042 armoured variant (both phases), with their normal difficulty-scaled statistics. At default MEDIUM round six the heavy has 186 HP.

Each pair approaches from separated flanks around the keep, rather than clustered beside the Warden. Phase one uses opposite sides; phase two uses the opposite side and an alternating perpendicular flank. Approach distance is at least 300 world units or tower range plus 120, whichever is greater. A 1.5-second warning marks the actual approach locations with inward arrows. Positions are held stable during each warning. Delayed waves wait for another warning window after the active-enemy cap clears.

Wave limits remain three pairs total and four living escorts maximum. Chain still works on nearby enemies; the separated approaches prevent one clustered discharge from sweeping the entire reinforcement pair. Boss health, the 5.5% round-four slowdown and checkpoint remain as previously implemented.

All 29 regression tests pass. The updated Range/Chain strategy won 20/20 seeded MEDIUM runs with at least two lives, with boss combat around 20.8–22.1 seconds after the first hit. The second strategy won 17/20. balance-flanks.json records all forty runs. Production browser checks confirmed warning markers, spawn positions, hound/heavy roles, and no runtime errors.