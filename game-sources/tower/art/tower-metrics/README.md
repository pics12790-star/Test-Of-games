# Tower metrics verification


## Tower scoring and developer metrics — implemented

Tower performance is a separate 1,000-point campaign score:

- Ordinary waves: 600 total, 100 per round divided across that round's three ordinary waves. A wave earns credit only once all scheduled enemies and their surviving splitter children are cleared. A breached attempt does not earn credit for its failed wave. Retries retain previous distinct wave credit.
- Warden: 250 multiplied by the highest proportion of boss health removed in any boss attempt. Boss retries never add damage fractions together. Reinforcement and splitter kills cannot farm campaign score.
- Survival: victory only, 50 per remaining life, maximum 150. Losses have no survival bonus.

Internal kill points remain separate diagnostics. Difficulty and balance/scoring version are stored for comparison. These weights are provisional and require playtesting; no validated ability or interest score is claimed.

After Tower victory or defeat the collection offers **Play Tower again** and **Next game** without an automatic countdown. The first Tower outcome remains the collection result. Replay choices and subsequent outcomes are stored separately and never advance the five-game sequence twice. Other games retain the existing countdown. Standalone Tower also supports replay after either outcome.

Each measured campaign records its ID, collection/previous-campaign links, replay reason, choice delay when available, outcome, difficulty, viewport/input context, active time, round reached, lives lost/remaining, round retries, kills by visual family, successful upgrade purchases with costs/levels/times, denied purchase counts, and boss attempts with damage, phase, reinforcements and starting upgrades. Each round retains its progress and diagnostic totals. Retry events include decision delay and the upgrade snapshot. Purchases remain a timeline so changes following a breach can be inspected without assuming they were better decisions.

Active time requires focused, visible play and excludes pauses, menus, hidden tabs, other-window focus and developer-popup inspection. Replays, retries and changed purchases are behavioural observations. Automatic firing, enemy deaths, passage of time and automatic transitions are not engagement evidence. An unfinished record is not classified as a loss or rejection. Existing unmeasured games remain unmeasured; reloading starts a new Tower campaign rather than resuming combat.

Use **Dev stats** in the combined Tower header or result screen. Standalone provides Dev stats in the paused panel and F8. The plain HTML popup shows campaign selection, score components, per-round totals, complete event/purchase/boss data and **Export all JSON**. No custom CSS was added. The most recent 100 measured campaigns persist locally; QA uses separate storage. Data remains local and storage failures do not stop gameplay.

Storage: `tower:metrics:v1` (QA: `tower:metrics:v1:qa`). Collection replay choices also persist in `towerReplays` within the suite run. Source: `game-sources/tower/src/game/TowerMetrics.js`; popup: `site/dev/tower-stats.html`. All 38 regression tests pass, including scoring, time exclusions, replay authentication and storage-failure checks.

Browser records use synthetic QA victories/defeats to verify plumbing, replay choices and metrics. They do not measure human performance or win rates.
