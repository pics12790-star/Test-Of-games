# Game scoring and developer metrics

Updated: 12 November 2026. This document contains existing metrics and the agreed target design for **six games**: Circuit Link, The Tower, Kitchen Chaos, Kart Rush Apex, Pool Deathmatch and Cellar Stray. Implement the target design one game at a time.

Performance, engagement evidence and learning are recorded separately. The target result is a six-axis radar/hexagon chart, **Performance across six games**, with one weighted performance score per game. It does not assign a single preferred genre, personality type or enjoyment verdict. Do not add an enjoyment questionnaire. Numeric weights and behavioural labels remain provisional and require calibration.

**Status and precedence:** Sections 1–2 document the established Wire and Tower implementations. Sections 3–4 preserve the previous shared behavior and historical checks. Sections 5–10 specify the new target policy and take precedence where they conflict with older behavior. Phases 1–6 implement shared policy, scoring for all six games and the weighted six-axis results chart. Numeric references and behavioural interpretations still require human calibration.

| Game | Current baseline | Target work |
|---|---|---|
| Circuit Link | Phase 1: detailed metrics, numeric circuit scores, 40%/60% circuit weighting, conditional three-replay cap | Calibrate execution weighting with human play data |
| The Tower | Phase 1: existing campaign metrics/score, 35%/65% weighting, three-replay cap, native restart routed through collection | Additional calibration and UI polish if needed |
| Kitchen Chaos | Phase 2: rich order/action metrics, fixed-schedule score, 40%/60% weighting, three-replay cap including native restart, partial snapshots and inspector/export | Human calibration and playable checkpoint recovery |
| Kart Rush Apex | Rich metrics, racing-crossroads-v1, 40/60 weighting, three additional plays, partial exits and developer inspector | Human calibration and exact playable checkpoint recovery |
| Pool Deathmatch | Phase 4: rich combat metrics, fps-pool-v1, 50/50 weighting, three additional plays, partial snapshots, interruption settlement and inspector | Human calibration; exact playable checkpoint recovery |
| Cellar Stray | Phase 5: native stage/action/death telemetry, cellar-stages-v1, stage-wise 30/70 weighting, five additional plays, free live-level retries and developer inspector | Human play validation; exact playable checkpoint recovery |

## 1. Circuit Link / Wire

### Outcome and performance

The nine circuits follow original puzzle order **1, 2, 3, 8, 5, 4, 6, 9, 7**. Wire now has **`wire-score-v1`**, with a 1,000-point maximum. Each solved circuit contributes `800/9` achievement points. An observed, fully measured solved circuit also contributes `(200/9) / (1 + faults + resets)` execution points. This provisional rule is deliberately independent of speed, clicks, route length and retry rewards. Native circuit resets affect execution but do not become additional campaign observations. Calibrate the rule against human play before making proficiency claims.

Weighted scores use 40% for the first circuit observation and 60% shared by later comparable observations. A single observation receives 100%. Legacy/partially observed solved circuits retain progress but are excluded from numeric comparison; missing measurements do not become invented zero-efficiency scores.

| Campaign result | Rule |
|---|---|
| Win | Every circuit was solved. |
| Complete | The campaign finished with one or more skipped circuits. |

Each round records its outcome, active solving time, initial thinking time, attempts, resets, meaningful drags, distinct paths, faults, corrections, insulation changes and peak powered nodes. Attempts start at one; each reset adds an attempt. Pausing/resuming does not add an attempt. Skipped, paused and solved rounds remain distinct.

Active time includes visible, focused thinking and excludes menus, hidden tabs, other-window focus and developer-stats inspection. A meaningful drag requires at least **35 world units** of movement. Distinct paths approximate movement through **96-unit cells**, combined with cable attachments; they are an approximation of route changes, not proof of strategy.

A continuous fault counts once. Correcting it increments recoveries. Average correction time is total correction time divided by recoveries. Resetting a faulty circuit is recorded separately and does not count as correction. A restored fault does not create a new incident.

### Engagement evidence

Each fault can register one response through continued movement, changed attachments, correction or resetting. Response rate is responded-to fault incidents divided by fault incidents.

The developer labels apply in this order:

| Condition | Label |
|---|---|
| Unobserved round | Not measured |
| Skipped without a meaningful drag | Skipped without attempt |
| No faults | Insufficient evidence |
| At least two responses and response rate at least 50% | Consistent response |
| Any response | Some response |
| Otherwise | No response observed |

Opportunity-based confidence is insufficient with zero faults, limited with one or two, and “more observed opportunities” with three or more. Clean play without faults is not low engagement. Automatic Next transitions provide no interest evidence. These labels describe observed behaviour; they do not establish enjoyment or personality.

### Persistence and inspection

Stats persist locally across save/resume and support per-round inspection and JSON export. Older rounds remain unmeasured; partially observed resumed rounds are marked partial. Compare performance within the same original puzzle, accounting for input device and difficulty.

A full-game replay uses a distinct save key with a replay suffix. It starts fresh while preserving the previous circuit save and metrics. A native circuit reset remains a reset/round attempt; it is not a retry after terminal defeat.

Developer popup: `gamer-profile-site/site/dev/wire-stats.html`.

## 2. The Tower

### Campaign score: maximum 1,000

| Component | Maximum | Calculation |
|---|---:|---|
| Ordinary waves | 600 | Each of six rounds contributes 100 × distinct ordinary waves cleared ÷ 3. |
| Final boss | 250 | 250 × highest fraction of Warden health removed in any boss attempt. |
| Survival | 150 | On victory only: 50 × remaining lives, up to three lives. |

The total is rounded to the nearest integer. Displayed components are also rounded. The boss encounter is not a fourth scored ordinary wave in round six.

Examples:

- Clear every ordinary wave, defeat the boss and retain three lives: **1,000**.
- Complete the same campaign with two lives: **950**.
- Clear every ordinary wave and lose the campaign after removing 75% of boss health in the best attempt: **788**, with no survival bonus.

A wave earns credit only after its scheduled enemies and surviving splitter children have been cleared. A breached attempt earns no credit for the failed wave. Previously earned distinct wave credit survives retries. Boss fractions use the best attempt, never the sum of damage across attempts. Reinforcements, splitter children and repeated kills cannot farm campaign points. Internal kill points remain separate diagnostics. Time, spending, clicks and retry counts do not directly award performance points.

### Campaign, round and attempt measurements

Each campaign records:

- Campaign ID, collection attempt/replay IDs, previous-campaign link, start/end timestamps, replay/restart reason and available choice delay.
- Outcome, difficulty, balance/metrics version, viewport, pixel ratio and coarse/fine pointer context.
- Active time, round reached, lives lost/remaining, native round/boss retries and retries after defeat.
- Kills by visual family, denied purchase counts, coins remaining and legacy kill score.
- Successful upgrade purchases with upgrade ID, group, cost, resulting level, round, timestamp and active time.
- Current/final upgrade levels, per-round progress, upgrade timelines and attempt records.
- Boss attempts with starting upgrades, active time, best damage fraction, phase reached, reinforcement waves and outcome; reinforcement and final-advance events are also recorded.

Ordinary-wave and boss retry records retain separate start/end builds, outcome, actual progress and duration. Ordinary attempts are compared by waves cleared; boss attempts by damage fraction. Comparisons stay within their context and retain the earlier attempt on a tie. Checkpoint restoration changes the playable build and coins as before; historical purchase/attempt records remain available.

Active time requires focused, visible play and excludes pauses, menus, hidden tabs, other-window focus and developer-popup inspection. An unfinished record is not classified as a loss or rejection. Reloading starts a new Tower combat campaign rather than resuming combat.

### Core upgrades and superpowers

| Group | Upgrades / stored IDs |
|---|---|
| Core: first four | Power (`damage`), Fire rate (`cooldown`), Shot speed (`speed`), Reach (`range`) |
| Superpowers: last three | Blast (`splash`), Chain (`lightning`), Frost (`slow`) |

Analysis reports separate spending, purchase counts, levels and per-upgrade totals for each group. It also shows the first six purchases, first-superpower timing, per-round purchase sequences and build snapshots around breaches/retries. Spending is gross spending across recorded attempts, including purchases later undone by checkpoint restoration; current/final levels describe the restored build.

Strategy labels use transparent rules based on final levels, or current levels during play:

1. No core levels: **No core upgrades**. Otherwise, Power plus Fire rate at least 60% of core levels: **Damage and fire-rate core**.
2. Otherwise, Reach at least 40%: **Reach-led core**; otherwise Shot speed at least 40%: **Projectile-speed core**; otherwise **Mixed core**.
3. No superpower levels: **No superpowers**. Otherwise, one superpower at least 60% of superpower levels receives that specialization; otherwise **Mixed superpowers**.

These labels describe allocation, not proven player intent, optimal play or enjoyment. Purchase counts, levels and spending are shown separately because upgrade prices differ.

### Measured combat contribution

New runs record shots fired, effective damage, overkill, hits and last-hit kills by source, including arrows, Chain and Blast. Effective damage is capped to the target's remaining positive health. Excess damage is overkill; it cannot inflate effective contribution. Last-hit attribution does not prove that one upgrade caused a kill independently of the others.

Frost records **enemy-seconds slowed**: slowing several enemies at once adds their affected time. It is not global combat duration or a damage score. Old records without these counters remain explicitly unmeasured; damage shares cannot be reconstructed from purchase history alone.

### Best campaign and engagement evidence

Comparable Tower campaigns must share difficulty and balance/metrics version. Campaign analysis follows the previous-campaign chain and retains the better comparable record by outcome, campaign score, round reached, boss damage and lives remaining, in that order. Ties retain the earlier record. Older boss versions remain inspectable but are not numerically ranked against the new version.

Deliberate replays, retries after a breach and changes in subsequent upgrade purchases are engagement observations. Decision delays and build timelines support inspection without assuming that changes were improvements. Automatic firing, enemy deaths, elapsed time and automatic transitions provide no engagement evidence. Retry counts are separate from performance points.

### Current boss balance context

Metrics version: **`tower-health-waves-2026-10-v2`**. Boss base health is 5,600 (9,011 at MEDIUM round six). Its approach walking distance to the siege position is halved.

| Boss health threshold | Reinforcement stage |
|---:|---|
| 90% | 20 skitters |
| 80% | 17 Ashen soldiers |
| 70% | 12 war hounds |
| 60% | 10 carriers |
| 50% | 7 berserkers |
| 40% | 5 shieldbearers |
| 30% | Boss resumes advancing toward the keep. |

Each reinforcement stage triggers once, warns for 1.5 seconds and queues if multiple thresholds are crossed. A 30-living-escort cap delays later stages; carrier children count as escorts. Three flanks and entry-depth spacing spread arrivals. At 30% health, the boss advances at 40% of approach speed and remains affected by Frost. Death cancels further summons. Round four remains 5.5% slower; boss retries restore entry coins/upgrades while retaining the spent life.

### Developer popup and storage

Use **Dev stats** in the collection header/result screen. Standalone Tower provides a paused-panel button and **F8**. The plain HTML popup has campaign selection, grouped strategy analysis, combat counters, score components, per-round/attempt details, comparisons, an all-game retry table and JSON export. It has no custom CSS.

The latest 100 measured Tower campaigns persist locally under `tower:metrics:v1`; QA uses `tower:metrics:v1:qa`. Older measured campaigns are preserved. Export includes derived analysis and the collection attempt history when present. Storage failures do not stop gameplay.

Sources: `gamer-profile-site/game-sources/tower/src/game/TowerMetrics.js`, `TowerAnalysis.js`, and `gamer-profile-site/site/dev/tower-stats.html`.

## 3. Previous shared replay rules: historical five-game baseline

These rules apply to Wire, Tower, Kitchen Chaos, Kart Rush Apex and Pool Deathmatch.

- After completion, players choose replay or Next/View results. There is no automatic countdown on this choice screen.
- Every completed attempt remains saved. `firstOutcome` preserves the original; `outcome` holds the best result; `bestAttemptNumber` identifies the retained attempt.
- Best outcomes rank **Win > Draw > Complete > Loss**. Matching-version/difficulty Tower scores break tied outcomes. Other tied results retain the earlier attempt; no undocumented numeric scores are invented for other games.
- A replay never advances the five-game sequence a second time. Fresh frame/run/attempt identities validate completion messages and reject duplicates or stale messages.
- **Retries after defeat** increments once per explicit replay choice following the latest completed loss. Reported native Tower round/boss retries are also included when that campaign completes. Two such retries count as **2**. This is a count, not bonus performance points.
- Replays after wins remain separate replay observations. Ordinary pauses, loading-error retries, Wire resets without terminal defeat and automatic transitions are not counted as retries after defeat.
- Pending/unfinished replays remain distinct from completed losses. Completed-attempt totals exclude unfinished replays; deliberate replay-choice totals can include them.

Collection history persists locally in the suite run, using `attempts` on results and the shared `replays` list. Legacy Tower-only replay records are supported when loading older saves. The developer table shows first/best results, completed attempts, retries after defeat and the best attempt number. Standalone Tower records its own campaigns and native retries; the collection-wide table is available on the collection origin.

## 4. Historical evidence and interpretation: 30 October 2026

The 30 October update recorded **48 passing regression tests**. This is historical evidence, not a claim that the new target policy has been implemented or tested. Those checks covered scoring, threshold waves, damage attribution, active-time exclusions, checkpoint restoration, old-data retention, authenticated replays, best-attempt comparisons and retry counts. Browser checks included adapter-backed replay flows for the original five games, real Tower mechanics/popup checks and a native Wire fresh-save replay check.

The uploaded old-balance run was a MEDIUM victory with three lives, no retries, 246.0 active seconds and 1,000 points. Its purchases spent 2,237 coins on core upgrades (72%) and 870 on superpowers (28%), supporting a damage/fire-rate-heavy build with mixed superpowers. It cannot establish retry adaptation or historical damage contribution.

Full run analysis and verification artifacts: `gamer-profile-site/game-sources/tower/art/health-stage-boss/`. A boss-only simulation using that entry build and earned-coin upgrades won from four entry directions under the new balance. Automated simulations are not a human win-rate estimate.

## 5. Target shared measurements and result presentation

### Three separate views

| View | Evidence | Interpretation |
|---|---|---|
| Performance | Achievement, progress, execution, survival and transparent score components | How the player performed under this game's conditions |
| Engagement | Voluntary retries/replays, responses to setbacks, exploration, skips and exits | Observed choices; not proof of enjoyment |
| Learning | First/latest/best comparable results, progress changes and approach changes | Improvement or adaptation across matching challenges |

Display all six weighted scores on the hexagon using a 0–1,000 scale. Also show first, latest and best comparable scores, attempts used/remaining, completion/progress, and improvement. Strong performance on one axis or all six is valid. Do not collapse the axes into a genre label or an overall personality/interest score.

An unplayed game is **unmeasured**, not zero ability. Use an explicitly missing axis or incomplete chart; do not connect an invented zero into the polygon. A measured zero is possible when an eligible attempt earns no achievement points. Display the difference. A shared numerical scale does not make genre-specific scores calibrated population percentiles.

### Required record context

Record collection run ID, game ID, campaign ID, previous-campaign link, native attempt ID, replay index/reason, outcome, terminal reason, timestamps, difficulty, map/challenge/recipe configuration, scoring/metrics/balance version, viewport, input/pointer context and relevant technical problems.

Measure active time only while play is visible and focused, excluding loading, pauses, menus, developer inspection and hidden/unfocused windows. Preserve raw counters, timestamps and denominator/opportunity counts. Mark old, partial and missing measurements explicitly. Storage failures must not interrupt play.

Never award performance points for retries, clicks, raw time spent, automatic firing/transitions, repeated easy kills or repeated bounces. No-fault play and no-retry play are not evidence of low engagement. Familiarity may be estimated from several early behaviors, but cannot be established from one score; hardware and control familiarity matter.

## 6. Target replay limits and event definitions

Limits below mean **additional full-game attempts after the initial play**, not total attempts.

| Game | Additional replays | Maximum full-game starts | Eligibility |
|---|---:|---:|---|
| Circuit Link | Up to 3 | 4 | A finished campaign contains skipped/unresolved circuits. Stop offering replay when every circuit has been solved; no replay after a clean fully solved initial campaign. |
| The Tower | 3 | 4 | Player voluntarily chooses Play again after a finalized attempt |
| Kitchen Chaos | 3 | 4 | Same |
| Kart Rush Apex | 3 | 4 | Same |
| Pool Deathmatch | 3 | 4 | Same |
| Cellar Stray | 5 | 6 | Full-run retry after game over or replay after completion; internal and collection replay buttons share one allowance |

Puzzle replay eligibility also stops once all circuits have been solved across the recorded playthroughs. Solved circuits remain inspectable. Native circuit resets are not full replays. Cellar's free level retry is not a full replay. Tower's native round/boss retries are not full replays, but keep their own failure/retry counts and life cost.

| Action | Classification | Treatment |
|---|---|---|
| Reset an unfinished circuit/level | Native retry/reset | Preserve checkpoint context; no campaign replay allowance consumed |
| Choose retry after terminal defeat | Full retry after defeat | New linked campaign; consumes one additional replay |
| Choose Play again after completion/win | Full replay after completion | New linked campaign; consumes one additional replay |
| Skip circuit/challenge | Explicit challenge skip | Record whether meaningfully attempted, progress/time and preceding events |
| Continue past a whole unplayed game | Whole-game skip | Unmeasured performance; record deliberate skip separately |
| Continue after meaningful unfinished play | Explicit early end | Preserve partial achievement when measurable; do not relabel as terminal defeat |
| Close tab/save and exit | Unfinished/interrupted | Preserve record; no invented loss or completion |
| Crash/loading retry | Technical retry | No engagement inference or replay penalty for a documented technical failure |
| Pause/resume or ordinary reload | Pause/recovery | Not a fresh replay; preserve attempt identity and consumed allowances |

Consume replay allowance when playable replay starts, not on completion. Repeatedly abandoning starts must not create unlimited attempts. Recovering the same interrupted attempt must not consume it twice. Disabling a button alone is insufficient: persist and validate the allowance. Show remaining plays before the choice; when exhausted, offer Continue/View results.

Always allow Continue to next game; never require remaining replays. Preserve partial progress. Timers/lives limit individual attempts but do not guarantee a short total session. Keep race exit available and record unfinished distance; do not introduce an arbitrary race timer as part of scoring work.

Cellar begins a full campaign with nine lives across stages **1–10, then 18**. Display stage index `1/11` through `11/11`. A death costs one life. Live-level Retry/R is free and cannot bypass an already-triggered death or game over. Zero lives ends that campaign. Retry game starts at level 1 with nine lives and consumes a full replay allowance. Historical completed campaigns must remain separate when this is implemented.

## 7. Target score components for all six games

Scores are bounded to 0–1,000. Keep unrounded component values for calculation; round only the displayed total. Missing required instrumentation is not a zero. Version formulas and normalization benchmarks; do not silently renormalize missing components to make a partial score look complete.

| Game | Achievement component | Other performance components | Calibration status |
|---|---|---|---|
| Circuit Link | 800 × fraction of nine circuits solved | Sum `(200/9)/(1 + faults + resets)` over measured solved circuits | Phase 1 provisional v1 implemented; empirical calibration pending |
| The Tower | Existing 600 ordinary-wave + 250 best boss-progress points | Existing 150 victory-only survival points | Retain current formula in section 2 |
| Kitchen Chaos | 700 × served base value / full seeded schedule base value | 150 fulfillment-gated accuracy + 150 schedule-normalized remaining patience | Phase 2 provisional kitchen-orders-v1 implemented |
| Kart Rush Apex | 700 to 175 by finishing position among six racers; unfinished: up to 150 by validated checkpoints | Up to 200 provisional engineering time reference + 100 clean control; both finish-only | Phase 3 racing-crossroads-v1 implemented; empirical calibration pending |
| Pool Deathmatch | 100 per won round, 50 per drawn round; 200 for a match win | 300 shared effective-damage contribution + 150 weapon-adjusted aim + 50 contribution-gated damage efficiency | Phase 4 provisional fps-pool-v1 implemented; human calibration pending |
| Cellar Stray | 850 × distinct stages completed ÷ 11 | On full completion only: 150 × remaining lives ÷ 9 | Phase 5 cellar-stages-v1 implemented; replaces legacy time/death heuristic |

Unresolved benchmarks are explicit implementation tasks, not permission to invent live grades. Finalize and version them while implementing each game, retaining the agreed component ceilings. Time, retries and strategy observations remain diagnostics unless explicitly included above. Total score alone is insufficient: keep its components visible.

### Rich per-game metrics

| Game | Achievement and execution | Decisions, retries and learning |
|---|---|---|
| Circuit Link | Original circuit ID; solved/skipped/unobserved; active and initial thinking time; native attempts/resets; meaningful drags; distinct routes; peak powered nodes; faults, recoveries and correction duration; insulation changes | Fault responses/opportunities; reset while faulty versus correction; alternate route versus repeated route; return to skipped circuit; same-circuit first/latest/best; fewer faults/resets or solution after skip |
| The Tower | Rounds/waves; boss fraction/phase; lives; breach timing/family; effective damage, overkill, hits, last-hit kills and shots by source; enemy-seconds slowed; coins and denied purchases | Timestamped purchases, costs, build snapshots, core/superpower allocations, first superpower, unspent coins at breach; separate native wave/boss retries; previous campaign chain; progress/build changes after defeat |
| Kitchen Chaos | Recipe ID/complexity; orders offered, started, correct, late, expired and abandoned; reward value; player/chef score and margin; streaks; ingredient/processing/assembly errors; waste and failed deliveries | First relevant action; stage/preparation/delivery duration; useful overlapping work; station travel and waiting; order switches and unfinished work; urgency recovery; preparation sequence changes; matched-condition replay improvement |
| Kart Rush Apex | Kart class; difficulty/opponents; position; finish/distance/checkpoints; race/lap/segment time; overtakes and losses; excursions; collision count/severity; recovery/stationary time; item pickups/use/hits/defense | Restart/exit lap, position, progress, recent incident and delay; comparable segments/laps; first/latest/best with same kart and difficulty; distinguish contact from identifiable solo crashes |
| Pool Deathmatch | Round/match outcomes and scores; enemy difficulty and loadout; kills/deaths/assists; effective damage capped to remaining health; shots/hits/accuracy by weapon; headshots if supported; reloads, damage received and survival | Encounter IDs/results; first-hit timing only with reliable detection instrumentation; shared contribution rather than final-hit credit alone; exit round/score/alive state; matched-difficulty/loadout improvement; survival cannot reward hiding indefinitely |
| Cellar Stray | Actual map and 1–11 stage index; stage/obstacle progress; lives; death cause; active time; jumps/landings; falls/spikes/saws/contact deaths; successful stomps by normal/reusable/spring/power enemy; powers acquired/used and traversal afterward | Tap/held/double jumps and dashes; obstacle recovery; native free retries with pre-retry progress; deaths separate from retries; full-game retry reasons; matching-stage improvement and eventual completion; reusable bounce farming earns no extra points |

For every explicit skip or early end, record meaningful actions, achieved progress, active time and recent setback. A skip without meaningful actions differs from a skip after substantial effort. Do not add challenge-level skip controls to games solely to generate this metric; record only applicable opportunities.

## 8. Target weighted scores across plays

### Campaign-weighted games

| Game | First eligible campaign weight | Combined weight of later eligible campaigns |
|---|---:|---:|
| Pool Deathmatch | 50% | 50% |
| Kitchen Chaos | 40% | 60% |
| The Tower | 35% | 65% |
| Kart Rush Apex | 40% | 60% |

For comparable scores `s1…sn` and first weight `p`:

- With one eligible score, `weighted = s1`.
- With two or more, `weighted = p × s1 + (1−p) × mean(s2…sn)`.
- Later eligible campaigns share the later pool equally; do not give each replay the full pool.
- Unused opportunities are absent, never zero. Example: FPS scores 800 and 600 produce 700; adding a third score of 1,000 produces 800, not the best score of 1,000.

Eligible scores come from completed or terminally lost campaigns, plus explicitly finalized meaningful partial campaigns whose achievement is measurable under the game's documented partial-score rule. Background closures, pending replays, technical failures and whole-game skips do not create scored zeros. An explicit early end is retained and included when scoreable, so players cannot selectively discard valid poor attempts. Start/consumption counts and score-eligible counts remain separate.

Difficulty, challenge configuration, controls requiring separate benchmarks and scoring/balance version define comparison cohorts. Do not pool incomparable scores. The collection assessment should use a fixed preset per game; voluntary alternative settings remain separate records. Old records lacking the required measurements remain inspectable but unscored under the new version.

### Circuit Link: weight matching circuits, then sum

Use one circuit observation per full campaign, including its final solved/explicitly skipped state and execution measurements. Native resets stay inside that observation rather than multiplying its weight. The first observation of a circuit receives **40%**, and later comparable observations share **60%**; a single observation receives 100%. These are provisional initial weights.

Each circuit contributes at most `800/9` achievement points plus `200/9` calibrated execution points. Explicit circuit skips earn no solved-circuit points and stay in the record. Weight each circuit's point contribution across its observations, then sum the nine contributions. A circuit never presented has missing measurements; do not invent execution evidence. Stop offering full replays once all circuits are solved. Improving later does not erase the first observed skip or failed execution.

### Cellar Stray: weight matching stages, then survival

Use one stage observation per finalized full campaign, with native retries/deaths retained inside it. The first comparable stage observation receives **30%**, and later observations share **70%**; a single observation receives 100%. These are provisional initial weights.

Each stage earns `850/11` achievement points when completed. Weight that stage's earned points across full-campaign observations, then sum all 11 stages. A finalized campaign stopped by defeat or explicit early end earns zero completion credit for unreached stages, marked **not reached**, not as failed obstacle attempts. A game never played is still unmeasured. Preserve stage completion and attempted-obstacle data separately.

For the survival component, apply the same 30%/70% campaign weighting to each eligible campaign's victory-only `150 × lives/9` points. Sum weighted stage achievement and weighted survival. Native free level retries and individual deaths do not receive additional aggregation weights. Full restart after nine-life defeat creates a new campaign record. Do not merge lives or deaths from several campaigns into a fictional single campaign.

### Presentation tradeoff

Weighted performance can decrease after a worse replay. Explain this before Play again: all eligible attempts contribute, and replay is optional. Show first, weighted, latest and best scores together, along with completed/consumed attempts and an improvement indicator. Never quietly replace the weighted hexagon value with the best attempt. Best-score ties retain the earlier attempt. Avoid selecting the best component from different attempts to construct an impossible best run.

## 9. Engagement and learning remain outside the score

Preserve deliberate replay choices after wins/completion separately from full retries after defeat, native retries after setbacks, free exploratory resets, explicit skips and unfinished exits. Record timing and observed opportunities. Native Tower failures should remain inspectable separately even if legacy screens combined them with collection defeat retries.

Learning views compare the same challenge: achievement gain, execution changes, deaths/errors, recovery and altered approach. More retries alone do not prove improvement; changed strategy alone does not prove a better strategy. No retries may indicate a clean successful first attempt, not disinterest. Skips and exits do not establish dislike, and initial skill does not prove prior experience.

Report observations such as **returned after defeat**, **completed on a later attempt**, **repeated voluntary replay**, **changed approach**, **insufficient opportunities** or **not measured**, with counts and context. No numeric enjoyment score, enjoyment questionnaire or definitive genre/personality classification.

## 10. Implementation sequence and acceptance checks

Implement shared attempt identities, persisted replay allowances, cohort/version rules and raw event fields first. Then implement and inspect each game separately: Circuit Link, Tower, Kitchen Chaos, Kart Rush Apex, Pool Deathmatch and Cellar Stray. Finish the six-axis result view only after each score has a documented formula and validated inputs. This order is a work plan, not a claim of implementation.

Required checks include: 0–1,000 bounds; component sums; one attempt retaining 100% weight; correct redistribution with two/three/later attempts; unused opportunities not zero-filled; incomparable cohorts excluded; first/latest/best retained; missing versus measured zero; partial outcomes preserved; native resets not consuming full replay allowance; reload not restoring consumed plays; technical recovery not double-counted; puzzle replay eligibility ending after all solves; Cellar's internal and collection full retries sharing the five-replay cap; no farming of waves/kills/bounces; and active time excluding hidden/unfocused/paused play.

Update this document's status table and evidence section as each game is implemented. Preserve historical records; do not backfill unmeasured behavior or reuse the old 48-test statement as evidence for new functionality.


## 11. Phase 1 implementation record — 12 November 2026

Implemented in the shared collection and Wire/Tower:

- `site/score-policy.mjs` defines replay allowances, comparable cohorts, Wire scoring and weighted summaries. Campaign weights for Tower use 35% first / 65% later; Wire weights matching circuits at 40% first / 60% later. First/latest/best/weighted remain separate.
- `site/session.mjs` persists active attempt IDs and replay reservations. Reload/resume reuses the attempt; simultaneous pending replays are not created. Unplayed technical failures release their reservation. Readiness for Wire/Tower is based on native initialization, not merely document load.
- Shared collection replay controls use the configured caps (three additional plays; five for Cellar). Puzzle coverage closes replay eligibility once all nine circuits have been solved. Native Tower full restarts use the same collection allowance; round/boss retries remain native diagnostics.
- Wire completion/save messages carry native metric snapshots. Tower uses its in-memory metric session before falling back to local storage. Native Tower retries no longer masquerade as full-campaign defeat retries in new records.
- Result screens show first/latest/best/weighted numbers, remaining replays and a notice that a worse replay can lower weighted performance. Missing/unimplemented numeric metrics show **Not measured**. Developer inspection/export is available at `site/dev/collection-stats.html`.
- The header can continue from any game. Wire/Tower preserve scoreable partial progress as **Ended early**; leaving without play is **Skipped**. Other games currently record a skip without a new numeric score; their partial-progress adapters are pending.

Remaining implementation work:

- Kitchen Chaos: Phase 2 below now implements its recorder, formula, native full-restart routing and partial-score adapter. Human calibration and native checkpoint recovery remain pending.
- Kart Rush Apex: Phase 3 below implements metrics, v1 scoring, native restart routing and partial-score adapters; human calibration and playable checkpoint recovery remain pending.
- Pool Deathmatch: Phase 4 below implements metrics, formula, native restart/quit, partial exits and interruption settlement. Human calibration and playable checkpoint recovery remain pending.
- Cellar Stray: Phase 5 below implements native telemetry, stage scoring, stage-weighted aggregation, partial exits and the native five-replay allowance. Human play validation and exact playable checkpoint recovery remain pending. Legacy time/death scores remain inspectable but unscored under the new version.
- Complete cross-game recovery/lifecycle handling. Stable collection attempt identity is implemented; a Tower page reload still starts a new native combat campaign, recorded under the same collection attempt. This is not a saved combat checkpoint.
- Phase 6 below implements the six-axis weighted radar result view. No enjoyment rating or genre/personality label.

Verification: the final full regression suite passed **63 tests**. Browser QA used explicit test-only game hooks, not human skill trials: a fully solved Wire campaign produced 1,000 and hid Play again; Tower campaign scores of 800 then 600 yielded weighted 670, retained best 800, and showed two additional replays remaining. Human calibration has not been performed.

Additional browser QA confirmed that an unfinished Tower replay retained the same attempt ID and replay count after reload, explicit early end was saved as partial, and the native full-restart button could not exceed three additional collection plays. Browser console recorded no errors during these checks.



## 12. Phase 2 — Kitchen Chaos implementation

Version: **kitchen-orders-v1**. Source: `gamer-profile-site/game-sources/kitchen/src/game/KitchenMetrics.ts`, instrumented through `Game.ts`. Raw history persists locally under `kitchen:metrics:v1`; QA uses a separate `:qa` key. Retain the latest 100 campaigns, up to 600 timestamped events each, marking event truncation explicitly. Raw order records and aggregate counters remain separate from capped event history.

### Exact provisional formula

Let **V** be the sum of recipe base values across the full seeded 150-second schedule, **D** the base value of distinct offered orders served correctly, **N** the number of those deliveries, and **M** the sum of failed delivery attempts, non-burnt manual waste incidents, and burnt batches.

- Achievement = `700 × D/V`.
- Accuracy = `150 × (D/V) × N/(N+M)`; zero with no deliveries.
- Timeliness = `150 × sum(served recipe value × remaining patience / original patience) / V`.
- Clamp fractions to 0–1. Sum unrounded components; only display rounding. With no deliveries, every component is zero.

Use the full original seeded schedule even for partial attempts. The live order book can advance or delay ticket release, so normalizing only over tickets seen would let a very short run receive an inflated score. The schedule/version/seed and gameplay tuning form the comparison cohort. Coins, tips, streak bonuses, repeated movement and extra button presses cannot inflate base-value achievement. Reject duplicate or unoffered delivery credit. This is an interpretable initial formula, not a population-calibrated measure of proficiency.

Food that burns and is then discarded is not penalized twice as both burn and manual waste. Discarded-food-unit diagnostics include known held food/plate contents and dumped pot contents; they are not an estimate of every ingredient acquired. Invalid interactions are diagnostics and do not automatically imply poor intent or incur an additional score penalty. Existing gameplay does not accept late orders after expiry: expiration and failed later deliveries are distinct observations, not invented successful late deliveries.

### Recorded detail

- Campaign IDs, collection run/attempt/replay links, prior campaign, seed/configuration, timestamps, outcome, active time and coarse input/viewport context.
- Full planned recipe schedule, each actual ticket offer, base value/patience, served/expired/unfinished status, inferred first relevant action, service time, remaining patience and preparation duration when attributable.
- Successful and rejected delivery events, urgent deliveries, chopping/stirring duration and completions, cooked/burnt batches and warnings, manual waste/discarded units, denied/no-target/wrong-kitchen interactions and station action history.
- Movement distance, moving/stationary/work durations, station-target changes/visits and work durations. Stationary time is not labeled boredom. Candidate recipe attribution is inferred from ingredient/station compatibility and may match more than one live order; it is not exclusive player-intent attribution.
- Final and live player/chef coins, score margin, dishes, tips, expirations and best streak. Finalized campaign stats cannot be overwritten by a later menu/reset.

Active time excludes countdown, pause, screenshot freeze, hidden tabs and lost focus. The game pauses on focus loss during play; it does not silently expire orders in the background. Gameplay tuning changes, automated player runs and screenshot fixtures are explicitly excluded from human weighted performance; graphics exposure/resolution alone do not change the scoring cohort.

### Collection behavior and inspection

Kitchen now participates in the existing **40% first / 60% shared later** weighted summaries. Initial play plus three additional plays are allowed. Native Restart/Rematch routes through the same persisted collection allowance rather than silently replacing the current campaign. Explicit early end records **Ended early** with its measurable score; no-play exits record **Skipped** with no invented score. Failed/incomplete gameplay is distinct from technical loading failure. Readiness waits for native assets, not just document load.

Kitchen's Dev stats opens `site/dev/kitchen-stats.html`, offering campaign selection, score components, order details, counters, event history and JSON export including collection history and derived comparison. The generic collection inspector retains first/latest/best/weighted and comparable/excluded-attempt counts.

**Recovery limit:** Stable collection attempt identity and consumed replay allowance survive reload. This phase records native page interruption but does not restore the entire playable kitchen, station contents, AI planner and match timer after reload. Interrupted raw campaigns remain inspectable; exact playable checkpoint recovery remains pending and must not be described as implemented.

### Verification

The final regression suite passed **80 tests**, and the Kitchen TypeScript check and production build passed. Tests cover real OrderBook integration, score ceilings, duplicate/unoffered order rejection, fixed denominators for early exits, accuracy/timeliness penalties, active-time exclusions, storage failure, excluded automated/tuned runs, campaign history, weighted cohorts, signed score margins, authenticated snapshots and the three-replay cap.

Browser QA used test-only game access to exercise native serving/rejection/trash and pause paths. One correctly delivered salad out of a planned base value of 240, plus one rejected delivery and one discard, yielded about 60 points; later zero-point partial retries yielded a weighted 24 while retaining the original best. Native Restart could not start a fourth additional replay. These are simulated integration checks, not human skill or enjoyment evidence.

## 13. Phase 3 — Kart Rush Apex implementation

Version: **racing-crossroads-v1**. The recorder is `gamer-profile-site/game-sources/racing/src/game/RaceMetrics.ts`; pure formulas live in `RaceAssessment.ts`. Raw campaigns persist under `racing:metrics:v1`; QA uses `:qa`. Keep the last 100 campaigns and at most 600 events and 600 one-second samples per campaign, with truncation marked. Validated checkpoint records, lap times and aggregate counters remain separately available. Storage failure cannot interrupt gameplay. Existing native result consumers retain their legacy result shape and machine ID `turbo-kart-rush`.

### Exact provisional formula

For a legitimate finish, let P be finishing place and N the racer count (currently six):

- Achievement = `700 × (1 − 0.75 × (P−1)/(N−1))`, with place bounded to 1…N. Six-racer achievement values are 700, 595, 490, 385, 280 and 175.
- Let L be full course distance (track length × laps), and B the character's unboosted top speed. Fast reference F = `L/(0.8 × B)`; slow reference S = `L/(0.35 × B)`.
- Time = `200 × clamp((S−finishSeconds)/(S−F), 0, 1)`.
- Control = `100 × clamp(1 − offroadSeconds/F − wrongWaySeconds/F − soloWallImpulse/(3 × B) − 0.15 × respawns, 0, 1)`.
- Total = achievement + time + control, capped at 1,000. Preserve unrounded values; round only for display.

For an explicitly ended unfinished race, total = `150 × validatedProgress`. Progress uses unique, ordered native checkpoint/lap events divided by the full scheduled race. Smooth track position cannot award achievement. An unfinished attempt receives no time or control points; its ceiling is below the worst legitimate six-racer finish. A no-play/grid/countdown exit is Skipped without a score. These engineering time references and penalty coefficients are transparent initial choices, **not human-calibrated percentiles or expert lap records**. They require play testing before proficiency claims.

Control uses fixed references: waiting on the road cannot dilute earlier penalties. Contact and item interference are tracked separately. A wall hit within 1.5 race seconds of kart contact or an item hit is marked associated and excluded from solo-wall impulse; this is a temporal heuristic, not proof of fault. Repeated collision callbacks with the same wall/contact within 0.3 seconds form one incident. Items, boosts, overtakes, defenses and input volume do not directly award extra score.

### Recorded detail and comparisons

- Campaign/run/attempt/replay/previous-campaign IDs; timestamps, native lifecycle, eligibility, configuration and raw recording availability.
- Character, kart class, difficulty, track, laps, full roster, roster seed and versioned physics/item/reference configuration. Opponent selection now uses a fixed seed. Item draws and other gameplay randomness remain stochastic; the system does not promise identical item sequences.
- Final/live place, completion, finish/race time, validated and smooth diagnostic progress, lap times, checkpoint segment times and checkpoint positions; one-second speed/position and approximate distance gaps to neighboring racers.
- Position gains/losses (including start/finish reorderings; these are not claimed as clean on-track overtakes), off-road episodes/duration, wrong-way duration, stationary duration, distance, respawns, wall/contact counts and severity, associated versus solo wall impulse.
- Item pickups/awards/uses by type, remaining item, reported hits dealt/received, observed invincibility defenses, drift starts/boosts and boost pads. Invincibility blocks are instrumented at actual item collision/lightning checks, rather than inferred from missing damage.
- Recovery episodes begin at collision, item hit, off-road entry or respawn. They end upon reaching 60% of base speed on road/boost, facing the correct way and no longer spinning. Unresolved recoveries remain open. This threshold is diagnostic, not a psychological interpretation.
- Explicit early-end status records current lap/place/progress and recent incidents. Event timestamps support inspecting the delay before exit/restart; stationary time does not mean boredom.

Active wall time excludes countdown, pause, hidden tabs, lost focus and post-finish driving. Race, lap and segment times use the native simulation clock, which pauses with gameplay. Automated runs and interrupted raw campaigns are excluded from weighted assessment. Difficulty and exact versioned configuration must match for comparison, including character, laps, roster/physics/items/reference versions; changing kart class or difficulty consumes a replay but does not silently mix scores into the original cohort.

### Collection behavior and inspection

Initial play plus **three additional plays**. First comparable measured score gets **40%**; later comparable scores share **60%** equally; a single measured attempt gets 100%. Keep first/latest/best/weighted distinct. Partial retries participate with their actual low progress score. Native pause Restart and results Rematch use the same persisted host allowance. Native Quit goes through the partial snapshot/continue flow. A fourth additional native restart returns to the between-game screen without starting another race. Native readiness waits for loaded assets.

Racing Dev stats opens `site/dev/racing-stats.html`, with campaign selection, stored score components/references, collection comparison, lap/segment records, action/control/recovery data, sample/event history and JSON export. The generic collection inspector also includes racing weighted values.

**Recovery limit:** Reload preserves the collection attempt ID and consumed replay allowance, but starts a fresh native race; it does not restore kart/checkpoint/item/AI state. The interrupted raw race remains inspectable and ineligible. Exact playable checkpoint recovery remains pending.

### Verification

The Racing TypeScript check and production build passed. The full regression suite passed **98 tests**, including scoring bounds, finish versus partial credit, unique validated progress, time references, collision deduplication/association, off-road incidents, item defenses, active-time exclusions, storage failure, cohort filtering, authenticated snapshots and replay caps.

Browser QA used isolated `:qa` storage and simulated native checkpoint events. A 1,000-point finish followed by a 75-point half-distance partial replay produced weighted 445 while keeping best 1,000. Later zero-point retries produced 415 across all four attempts. Native Restart could not create a fourth additional play. Pause froze active time; reload preserved attempt identity and replay count; the developer inspector displayed stored score components. Existing player records were preserved. These simulated checks do not validate human race difficulty or enjoyment. No application errors were observed; existing iframe-permissions and Three.js shadow-map deprecation warnings remain.

## 14. Phase 4 — Pool Deathmatch implementation

Version: **fps-pool-v1**. Recorder and pure formula: `gamer-profile-site/game-sources/fps/public/js/fps-metrics.js`. Targeted hooks in `game.js` record accepted combat events; `main.js` owns native lifecycle and collection messages. Retain vanilla JavaScript, vendored Three.js and the existing arena, loadout and engine.

### Exact provisional formula

The fixed assessment is 4v4, three 60-second rounds, AK/pistol/knife starting loadout, normal → hard → expert enemies and hard allies, with fixed bot weapon assignments. Graphics quality does not change the cohort. Touch and keyboard/mouse are separate cohorts. Automated runs, interrupted campaigns and runs with unrecognized extra query/tuning parameters are excluded from weighted assessment.

- Achievement: **100 per won completed round**, **50 per drawn completed round**, plus **200 for a completed match win** (100 if a future native match explicitly reports a draw). Maximum 500. The current native match callback reports win/loss; no new draw rule replaces its existing tiebreaker. An unfinished round earns no result credit, and a partial match earns no invented match result.
- For each enemy life, accept at most 100 total health damage shared across all attackers in chronological order. Credit the player's share of that budget as D. Overkill is capped to health immediately before the hit. Healing the same life cannot regenerate its contribution budget. A death or new round starts a new life budget.
- Let C = `clamp(D/1200, 0, 1)`. The reference 1200 is three rounds × four enemies × 100 health: a transparent engineering target equivalent to one enemy-team health pool per round, not an empirical skill percentile.
- Contribution = `300 × C`. Damage contributions count even when an ally lands the final kill. A positive contribution to an enemy life followed by an allied kill also records an assist; it does not award additional score on top of damage credit.
- Weapon aim references per projectile: AK/M4/scoped carbine **0.30**, SMG **0.25**, shotgun pellets **0.20**, sniper **0.50**, pistol **0.35**. For each measured firearm, calculate `clamp(hits/projectiles/reference, 0, 1)`; average these ratios weighted by projectiles fired. Accuracy = `150 × C × weightedAim`. No firearm shots means zero aim credit. Knife damage contributes to D but does not fabricate firearm aim measurements.
- Survival/damage efficiency = `50 × C × D/(D + effectiveDamageReceived)`, or zero if the denominator is zero. This is a combat-gated efficiency component, not an idle-alive-time reward. Waiting without contribution earns zero execution points. Recorded deaths and alive duration remain diagnostics; this formula does not infer enjoyment from either.
- Total = achievement + contribution + accuracy + survival, bounded 0–1,000. Keep unrounded values until display. References and coefficients are **provisional engineering choices requiring human calibration**, not validated proficiency grades.

Explicit partial attempts use the same full-match denominator and earned completed-round results, with no match-win points. Early stopping cannot shrink the denominator to inflate damage or accuracy credit. Whole-game exits before live gameplay record Skipped without inventing a score. Team result points can reflect team success even when individual contribution is low; the components remain separately inspectable.

### Rich recorded detail

- Campaign/run/attempt/replay/prior-campaign IDs, score/configuration/reference versions, timestamps, eligibility, input type, raw-storage availability and lifecycle.
- Per-round enemy difficulty/loadout, team kill scores, outcome, active duration and counter deltas; match outcome and native final result remain separate from the normalized score.
- Player kills, deaths, shared-damage assists, effective damage, capped contribution damage, damage received and friendly damage. Only enemy damage increases contribution. Spawn-protected/dead targets are rejected by the authoritative native damage path before instrumentation.
- Firearm triggers, emitted projectiles, damaging enemy projectile hits, head hits and effective damage by weapon; shotgun pellets and triggers remain distinct. Accepted reloads, ammunition remaining at reload, weapon changes, moving/stationary time and distance are diagnostic. Head hits are available because the native hitbox path supports them; these are not all called headshot kills.
- Damage-exchange encounters group interactions with the same opponent until eight native seconds of silence, player/opponent death or round end. Record opponent/life/round IDs, first exchange direction/time, damage dealt/received and ending reason. This does **not** detect visual acquisition and does **not** claim a reaction-time metric.
- Exit context: current round, remaining time, score, alive/health state, weapon and recent damage/death incident. Timestamped events allow inspecting when exit/retry followed a setback without labeling it frustration or boredom.

Active time excludes countdown, pause, round breaks, hidden/unfocused windows and post-match state. The native loop also freezes while hidden/unfocused so unrecorded combat cannot advance. Header Resume focuses the game before unpausing. Raw history persists under `fps:metrics:v1`, with separate QA `:qa` storage, latest 100 campaigns, up to 800 events and 800 damage-exchange encounters per campaign, and explicit truncation. Aggregates and round summaries remain available after event truncation. Storage failure is nonfatal.

### Replays, exits and interruption handling

Initial play plus **three additional collection plays**. First eligible comparable campaign receives **50%**; later eligible comparable campaigns share **50%** equally. First/latest/best/weighted remain separate. Native Restart, Play again and Quit use authenticated collection commands and the same persisted allowance. Explicit Continue or Save & exit finalizes the measured partial campaign; Save & exit then returns home. A low-scoring explicit exit cannot be silently discarded.

Exact mid-match state recovery is not implemented. On reopening a started FPS attempt, the host settles the prior raw campaign as interrupted/ineligible, then consumes the next allowed replay to launch a fresh match. At the replay cap it shows the between-game results instead of starting a fresh match. An interrupted initial match is retained as an unscored partial outcome. A menu/countdown that never reached live gameplay can reopen without creating another match. If a completed native result missed its host message, settlement preserves that completed result and shows it without automatically charging another play. This handling depends on available local history; it is not tamper-resistant or a server-enforced quota. Standalone FPS remains practice without the collection quota.

FPS Dev stats opens `site/dev/fps-stats.html`: campaign selection, score components, round/opponent data, per-weapon counters, damage exchanges, exit/event history, weighted comparison and JSON export. The generic collection inspector includes FPS.

### Verification

FPS `npm run check`, the production FPS/combined build and the full **116-test** collection suite passed. Independent review found and prompted fixes for discarded Save & exit attempts and Resume without focus; final review found no blocking regressions.

Isolated browser QA exercised native shot/damage/reload and allied final-hit paths: one AK hit dealt 36 effective damage, then an ally kill recorded one assist. Simulated three-round wins yielded 515 (500 result + 9 contribution + 4.5 accuracy + 1.5 survival). An earlier zero-point partial and that replay yielded weighted 257.5, displayed 258. Interruption/reopening consumed another replay; native Restart stopped at three additional plays. Header Pause froze active time, Resume restored focus and recording, and Save & exit retained a partial result and cleared the active attempt. Existing player records were restored after QA. These are simulated integration checks, not human difficulty/enjoyment validation. No application errors were observed; existing iframe and Three.js warnings remain.

## 15. Phase 5 — Cellar Stray implementation

Version: **cellar-stages-v1**. Native instrumentation is in `GO2022-Stomper-main/Cellar/CellarTelemetry.gd`, with small hooks in the existing player/states, hitbox, StatTracker and CellarSkin. `gamer-profile-site/site/cellar-metrics.mjs` computes/persists scores; `stomper-collection-bridge.js` connects native snapshots and authenticated host commands. The Godot 3.5.3 HTML5 export and combined build include these changes. The existing maps, art, collisions, nine lives and free live-level retry remain the gameplay rules.

### Formula and stage-weighted comparison

- The campaign uses original maps **1–10, then 18**, shown as stages 1/11 through 11/11.
- Each distinct native stage completion earns `850/11`. Achievement is their sum, capped at 850. Repeated goal callbacks, reusable bounces, powers, jumps, free retries and elapsed time cannot farm points.
- Only a native campaign victory with **all 11 stages complete** receives survival: `150 × remainingLives/9`. Nine lives produce 150; zero lives and partial campaigns produce zero survival.
- Total is achievement + survival, bounded 0–1,000. Preserve unrounded stage points and components; round for display only.
- Finalized defeat/explicit partial records keep all 11 stage observations. A stage entered but unfinished remains playing; an unreached stage is explicitly **not_reached**, with zero achievement and no invented failed obstacle attempts. An entirely unplayed game remains unmeasured.
- For each map independently, use **30% of its first comparable campaign observation + 70% of the mean of later comparable observations**. With one observation, use 100%. Sum the 11 weighted stage values, then add victory-only survival weighted by the same 30/70 campaign policy. Show first/latest/best/weighted separately. No best-component merge across campaigns.
- Match version, fixed map sequence, physics/life/retry configuration and difficulty. Automated runs, interrupted campaigns and legacy `cellar-stray-v3` time/death scores do not enter the new weighted assessment. Legacy records remain inspectable.

### Native detail recorded

- Campaign/run/attempt/replay/prior-campaign links, native campaign identity, timestamps, status, active duration, score version, configuration, life count and storage availability.
- Per original map: stage index, observed/entered state, scene visits/attempts, active duration, deaths, free retries, distinct completion and obstacle inventory. Stable node paths identify hazards and enemies within their map; map and scene-attempt context disambiguate resets.
- Accepted native jumps and extra air jumps, landings and dashes. Tap/held diagnostics use the observed hold interval split at 150 ms; this is an input-duration label, not a claim about exact jump height. If a jump hold ends at scene change, death or campaign end, the event records that reason rather than claiming a physical key release.
- Stomps by bat, reusable helmet bee, spring flea, moth and dragonfly; reusable/spring behavior and power type are independent fields. Repeated reusable stomps remain visible but never add achievement.
- Power acquisitions and actual double-jump/dash uses, linked to acquisition source when known, with active delay and straight-line displacement since acquisition. This is descriptive traversal context, not proof that a power caused successful progress.
- Death events at the accepted native death trigger, including position and hazard path. Hitboxes distinguish spikes, saws and enemy contact. Unclassified/direct deaths remain **unknown**; no fall cause is invented when the engine did not detect one. The closed maps generally express pit danger through spike hitboxes.
- Free retry position and recent setback context, movement distance, moving/stationary durations and final exit map/lives/position. Native stage visits after death/retry allow inspection of subsequent progress; no arbitrary geometric percentage is invented for rooms with winding routes.

Active native time excludes tree pause, focus/visibility pause, hit-stop freezes, dead-player/respawn periods, transitions where input is disabled, terminal outcomes and menu scenes. Header Resume refocuses the iframe. Native hit-stop completion preserves an externally requested pause rather than silently unpausing it. Spawn placement is not counted as movement distance, and initial scene creation is not treated as an actual landing.

Raw history: `cellar:metrics:v1`, isolated QA `:qa`, latest 100 campaigns. Each native campaign retains up to 700 timestamped events with truncation marked; stage summaries, counters and current obstacle inventories remain independent of that cap. Snapshots publish every half second and at important native transitions. Storage failure is nonfatal. Free retry attempts remain inside one campaign and do not receive their own assessment weights.

### Collection lifecycle and replay cap

Initial campaign plus **five additional full plays**. Native Retry game requests the same host allowance; it cannot secretly reset lives inside a counted collection attempt. Defeat finalizes when the ninth life is used; victory finalizes on the final map's native goal. The host displays between-game results, from which a capped replay can start. Standalone practice retains its native Retry game behavior with fresh native campaign counters.

Continue and Save & exit request a fresh native snapshot, pause the game and retain partial stage achievement. Save & exit then returns home. Explicit poor partial results cannot be discarded without affecting the weighted assessment. Native readiness waits for the Godot game to publish valid stage telemetry, not merely the HTML document loading.

Exact playable checkpoint recovery remains pending. Reopening a started interrupted collection attempt settles it as an unscored partial observation and consumes the next allowed replay to start fresh; at the cap, it shows results instead. A completed native result that missed the host message is preserved. Local history underpins this handling; it is not a tamper-resistant server quota.

Dev stats opens `site/dev/cellar-stats.html`: campaign selection, score/stage breakdown, stage attempts and obstacle inventory, actions, powers, exit context, raw events, collection weighting and JSON export. The collection inspector and numeric result table support all six score versions. Phase 6 adds the radar/hexagon visualization.

### Verification

The full regression suite passed **129 tests**, including pure stage/survival formulas, not-reached observations, legacy exclusion, stage-wise weighting, snapshot bridge behavior, replay caps, interrupted records, and storage failure. Godot project/script checks and HTML5/combined builds passed.

Native Godot checks exercised free retry without life loss, tap/held/double jumps and dash telemetry, stable paused time, duplicate completion protection, nine real death cycles and terminal defeat, fresh campaign reset, and simulated native goals through maps 1–10 then 18. All eleven distinct stages and the terminal victory were retained. These goal simulations validate integration, not human completion difficulty.

Browser QA used isolated records and real keyboard controls to jump, move, retry and complete stage 1, then end in stage 2. It retained **77.2727** achievement points, zero survival, one free retry and explicit unreached-stage rows. Pause froze native active time. Reload settled an interrupted replay and charged the next allowance. Authenticated native restart-request messages stopped at five additional plays; later zero-progress partial replays reduced weighted stage achievement to **23.1818**, displayed 23, while retaining best 77.2727. The inspector rendered the recorded data. Existing player data was restored after QA. No application errors were observed; existing iframe-permissions and Godot audio deprecation warnings remain.

## 16. Phase 6 — Weighted hexagon results chart

The final results page renders **Performance across six games** above the existing detailed table. `site/results-chart.mjs` reads the same `scoreSummary()` output as the table; it does not create a second scoring/normalization policy or substitute best attempts. Axis order is Circuit Link, The Tower, Kitchen Chaos, Kart Rush Apex, Pool Deathmatch and Cellar Stray, clockwise from the top. Each axis spans 0–1,000 with shared radial spacing.

A responsive SVG shows the weighted shape and numbered axes, paired with a readable game/genre/weighted-score list. Selecting or keyboard-focusing a game highlights its marker and shows first/latest/best scores plus comparable/excluded attempt counts. The existing score table and metric exports remain available. The SVG has a text description of all six values, and the score list provides keyboard interaction and a live detail readout. No animation, chart dependency, preferred-genre verdict or enjoyment rating is added.

All six measured scores close and fill the polygon. Missing/unmeasured scores are null, never numeric zero: their markers are absent, their axes are dashed and their connecting edges stay open. Only adjacent measured axes connect, and no area is filled when any score is missing. The caption reports measured coverage. A legitimate measured zero has a marker at the center and a numeric 0 in the list. All-zero and single-specialty profiles remain valid. Coordinates use unrounded weighted values; only displayed numbers are rounded.

Verification: the full suite passed **134 tests**, including weighted versus best selection, six-axis ordering, measured zero, missing/legacy/ineligible scores, single-specialty/all-zero profiles and shared geometry. The shared-shell production build passed. Browser QA at 1440px desktop and 390px mobile confirmed the populated chart, selection/focus details, no horizontal page overflow, missing-axis gaps and accessible descriptions. FPS attempts 730 and 930 displayed weighted 830, with first 730/latest 930/best 930 in the detail. No console errors or warnings were observed. Isolated QA records were restored after testing; no player history was replaced.

## 17. Phase 7 — Readable end-of-run metrics report

The final results page now links to **View detailed metrics** (`site/metrics.html`). This is a styled, long report for the saved collection run, with six anchor-linked game sections, readable score summaries and expandable attempt recordings. The latest attempt per game opens by default; previous attempts and additional interrupted/reloaded recordings remain independently inspectable.

Each game shows first/latest/best/weighted values, change since the first comparable attempt, weighting inclusion/exclusion, finalized attempt count and full replay allowance. The report reuses `scoreSummary()` and the existing saved performances; it does not introduce another scoring formula. It links raw campaigns by the attempt's explicit metrics ID and validates recorded collection ownership. Other recordings must belong to the selected run. Wire recordings load by exact session ID. The report never silently substitutes unrelated historical/standalone data.

The readable detail views include:

- Circuit Link: per-circuit outcomes, active/initial thinking time, faults, corrections, resets, meaningful drags and distinct paths.
- The Tower: rounds/waves, lives and retries, combat damage/overkill/shots, upgrade purchases and costs, and boss attempts.
- Kitchen Chaos: preparation/action/waste counters, offered/served/expired orders, service/preparation/patience timing, station visits/work and final player/chef records.
- Kart Rush Apex: race/place/progress and control counters, lap/checkpoint timing, recovery episodes, items and position samples.
- Pool Deathmatch: combat contribution, kills/deaths/assists, weapon triggers/projectiles/hits and projectile accuracy, round results and damage exchanges.
- Cellar Stray: deaths/free retries/jumps/stomps/powers, lives, each actual map's attempts and completion state, obstacle inventory and relevant native events.

Retained event histories and all nested stored fields can be expanded without relying on a JSON dump as the main interface. These larger sections render on demand. Missing raw recordings are marked unavailable while saved score summaries remain visible. Missing and unobserved values are not fabricated as zero. Truncated event histories retain their recorded warning. Additional recordings are kept distinct from finalized scored attempts.

The report has responsive layouts, horizontally scrollable wide tables, keyboard-operable disclosures, a skip link, readable time/number formatting, a Back to results route, JSON export of this run and its linked recordings, and a print action that opens finalized attempts before invoking printing. Existing developer inspectors remain available through game Dev stats. The report reads local data without changing player history; QA uses separate keys. A link targeting a run that has been replaced shows a stale-run notice rather than a different report.

Verification: the full suite passed **140 tests**, including exact-record linking, cross-run exclusion, QA isolation, stale links, corrupt/missing/blocked storage, score inclusion labels and duration formatting. The shared-shell build passed. Browser checks with isolated synthetic six-game recordings verified results → report → results, all six detailed views, event/field disclosures, JSON download, the print action's attempt expansion, mobile layout without page overflow, missing raw-history notices and stale-run handling. No console errors or warnings were observed. Only isolated QA keys were changed; production player-history keys were not modified. The old automated browser connection became unavailable before its QA-key restoration could be verified. Printing was checked through the browser action and print stylesheet, not a full PDF pagination audit.



## 18. Cellar input focus correction

Fixed an automatic pause that could remain active after the combined game's loading/focus transition. Previously the canvas could be focused while Godot stayed externally paused, so movement and jump keys appeared unresponsive. The collection bridge now focuses the canvas on readiness and distinguishes automatic focus/visibility pauses from deliberate header pauses. Returning focus, clicking the canvas or pressing a gameplay key can clear an automatic pause; these actions cannot override a manual pause or finalized snapshot. Header Resume explicitly restores canvas focus. No physics, map, life or score formula changed.

Verification: all **143 tests** passed and the combined Cellar build passed. Browser reproduction confirmed the original stuck state (paused, x=48 before and after movement). After the fix, a fresh combined session started unpaused with canvas focus; ArrowRight moved the cat from x=48 to x=81.6 and Space recorded a jump. Clicking the canvas and pressing movement while manually paused kept the cat at x=81.6; header Resume restored movement to x=105.6. Regression tests cover readiness focus, automatic resume, hidden state, deliberate pauses and finalized exits. Existing local QA backups are restored where available; production storage keys are untouched.
