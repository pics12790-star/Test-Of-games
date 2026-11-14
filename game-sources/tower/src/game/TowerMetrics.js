import { upgradeAnalysis, campaignComparison } from './TowerAnalysis.js';
export const METRICS_VERSION = 'tower-health-waves-2026-10-v2';
export function campaignScore(session) {
  const waves = session.rounds.reduce((sum, round) => sum + 100 * round.clearedWaves.length / Math.max(1, round.totalWaves), 0);
  const boss = 250 * session.bestBossDamage;
  const survival = session.outcome === 'win' ? 50 * Math.max(0, session.livesRemaining) : 0;
  return {waves: Math.round(waves), boss: Math.round(boss), survival, total: Math.round(waves + boss + survival), maximum: 1000};
}
export class TowerMetrics {
  constructor(game) {
    this.game = game;
    this.params = new URLSearchParams(location.search);
    this.key = 'tower:metrics:v1' + (this.params.get('qa') === '1' ? ':qa' : '');
    try { this.sessions = JSON.parse(localStorage.getItem(this.key))?.sessions || []; } catch { this.sessions = []; }
    if (!Array.isArray(this.sessions)) this.sessions = [];
    this.sessions = this.sessions.filter(row => typeof row?.version === 'string' && Array.isArray(row.rounds));
    this.lastClock = performance.now(); this.lastSave = 0;
    for (const type of ['focus', 'blur', 'visibilitychange', 'pagehide']) addEventListener(type, () => { this.clock(); this.persist(); });
    this.start();
    addEventListener('keydown', event => { if (event.code === 'F8') { event.preventDefault(); this.open(); } });
  }
  start() {
    this.breached = false;
    const previous = this.session;
    if (previous && !previous.outcome) { previous.outcome = 'restarted'; previous.endedAt = Date.now(); }
    const groupId = this.params.get('suiteRun') || 'standalone';
    const prior = previous || this.sessions.findLast(row => row.groupId === groupId);
    const replay = previous ? ['win','loss'].includes(previous.outcome) : this.params.has('towerReplay');
    this.session = {combat: {shotsFired:0, effectiveDamage:{}, overkillDamage:{}, hits:{}, killsBySource:{}, frostEnemySeconds:0}, retryAfterDefeatCount:0, version: METRICS_VERSION, id: crypto.randomUUID(), groupId,
      collectionAttemptId: this.params.get('suiteAttempt'), replayId: this.params.get('towerReplay'),
      previousCampaignId: prior?.id || null, choiceDelayMs: replay && prior?.endedAt ? Math.max(0, Date.now() - prior.endedAt) : null, reason: replay ? 'replay-after-' + (prior?.outcome || 'completion') : previous ? 'restart' : 'initial-or-reload',
      startedAt: Date.now(), endedAt: null, outcome: null, difficulty: this.game.difficulty,
      viewport: {width: innerWidth, height: innerHeight, dpr: devicePixelRatio}, input: {pointer: matchMedia('(pointer: coarse)').matches ? 'coarse' : 'fine'},
      activeMs: 0, livesLost: 0, livesRemaining: 3, roundReached: 1, retries: 0,
      killsByFamily: {}, bestBossDamage: 0, bossAttempts: [], purchases: [], deniedPurchases: 0,
      rounds: [], events: [], captureState: 'Waiting', storageAvailable: true};
    this.sessions.push(this.session);
    this.sessions = this.sessions.slice(-100);
    this.lastClock = performance.now();
    this.round(this.game.level || 1); this.persist();
  }
  round(level = this.game.level) {
    let row = this.session.rounds.find(row => row.round === level);
    if (!row) { row = {round: level, outcome: 'in-progress', totalWaves: 3, clearedWaves: [], activeMs: 0, livesLost: 0, retries: 0, killsByFamily: {}, purchases: [], deniedPurchases: 0, attempts:[this.attemptRecord('initial')]}; this.session.rounds.push(row); }
    this.session.roundReached = Math.max(this.session.roundReached, level);
    return row;
  }
  clock(now = performance.now()) {
    const delta = Math.max(0, now - this.lastClock); this.lastClock = now;
    const s = this.session;
    let inspecting = false;
    try { inspecting = Date.now() - Number(localStorage.getItem(this.key + ':dev-open')) < 2200; } catch {}
    const reason = s.outcome ? 'Campaign ended' : this.game.state !== 'PLAYING' ? 'Paused / menu' : document.hidden ? 'Hidden tab' : !document.hasFocus() ? 'Other window' : inspecting ? 'Developer stats inspection' : 'Tracking';
    s.captureState = reason;
    if (reason === 'Tracking') { s.activeMs += delta; this.round().activeMs += delta; const boss = s.bossAttempts.at(-1); if (boss && !boss.outcome) boss.activeMs += delta; }
    if (now - this.lastSave >= 1000) { this.lastSave = now; this.persist(); }
  }
  event(type, detail = {}) { this.session.events.push({type, at: Date.now(), round: this.game.level, activeMs: Math.round(this.session.activeMs), ...detail}); }
  roundStarted(retry) {
    this.breached = false;
    if (!retry && this.game.level > 1) { this.closeAttempt('cleared',this.game.level-1); this.clearRound(this.game.level - 1); }
    if (retry) this.round().attempts.push(this.attemptRecord('round-retry'));
    this.round().outcome = 'in-progress';
    this.round().totalWaves = (this.game.totalWaves || 3) - (this.game.finalBoss ? 1 : 0); this.persist();
  }
  clearRound(level) { const row = this.round(level); row.outcome = 'ordinary-waves-cleared'; row.clearedWaves = Array.from({length: row.totalWaves}, (_, i) => i + 1); }
  poll() {
    const game = this.game, row = this.round();
    for (let wave = 1; !this.breached && wave <= row.totalWaves; wave++) {
      const allSpawned = !game.levelEvents.slice(game.currentEventIndex).some(event => event.wave === wave);
      const exists = game.levelEvents.some(event => event.wave === wave);
      if (exists && allSpawned && !game.enemies.some(enemy => !enemy.markedForDeletion && enemy.metricsWave === wave)) {
        if(!row.clearedWaves.includes(wave))row.clearedWaves.push(wave);
        const attempt=row.attempts.at(-1);if(attempt&&!attempt.outcome&&!attempt.clearedWaves.includes(wave))attempt.clearedWaves.push(wave);
      }
    }
    const boss = game.enemies.find(enemy => enemy.isBoss);
    if (boss) this.bossDamage(boss);
    this.session.livesRemaining = game.lives;
  }
  bossDamage(boss) {
    const fraction = Math.min(1, Math.max(0, 1 - boss.health / boss.maxHealth));
    this.session.bestBossDamage = Math.max(this.session.bestBossDamage, fraction);
    const attempt = this.session.bossAttempts.at(-1);
    if (attempt) { attempt.bestDamage = Math.max(attempt.bestDamage, fraction); attempt.phaseReached = Math.max(attempt.phaseReached, boss.phase || 1); attempt.reinforcementWaves = boss.summonCount || 0; }
  }
  bossStarted() {
    this.breached = false;
    if (this.pendingBossRetry) { this.round().attempts.push(this.attemptRecord('boss-retry')); this.pendingBossRetry=false; }
    else { this.closeAttempt('ordinary-waves-cleared');this.round().attempts.push(this.attemptRecord('boss-initial')); }
    this.clearRound(this.game.level);
    this.session.bossAttempts.push({startedAt: Date.now(), activeMs: 0, bestDamage: 0, phaseReached: 1, reinforcementWaves: 0, outcome: null, upgrades: this.upgrades()});
    this.event('boss-started'); this.persist();
  }
  kill(enemy) {
    const family = enemy.artRole || 'unknown';
    const source=enemy.lastDamageSource||'unattributed'; this.session.combat.killsBySource[source]=(this.session.combat.killsBySource[source]||0)+1;
    for (const counter of [this.session.killsByFamily, this.round().killsByFamily]) counter[family] = (counter[family] || 0) + 1;
    if (enemy.isBoss) { this.bossDamage(enemy); const attempt = this.session.bossAttempts.at(-1); if (attempt) attempt.outcome = 'defeated'; }
  }
  lifeLost() {
    this.breached = true;
    this.lastLifeLostAt = Date.now();
    this.clock(); this.poll(); this.session.livesLost++; this.round().livesLost++;
    this.round().outcome = 'breached';
    this.closeAttempt('breached');
    const boss = this.session.bossAttempts.at(-1); if (boss && !boss.outcome) boss.outcome = 'breached';
    this.event('life-lost', {upgrades: this.upgrades()}); this.persist();
  }
  retry() { this.session.retryAfterDefeatCount++; this.pendingBossRetry=!!this.game.bossCheckpoint; this.session.retries++; this.round().retries++; this.event('retry', {boss: !!this.game.bossCheckpoint, decisionDelayMs: this.lastLifeLostAt ? Math.max(0, Date.now() - this.lastLifeLostAt) : null, upgrades: this.upgrades()}); this.persist(); }
  purchase(id, cost, success) {
    if (success) { const row = {group:['splash','lightning','slow'].includes(id)?'superpowers':'core', id, cost, level: this.game.upgrades.find(item => item.id === id)?.level, round: this.game.level, at: Date.now(), activeMs: Math.round(this.session.activeMs)}; this.session.purchases.push(row); this.round().purchases.push(row); }
    else { this.session.deniedPurchases++; this.round().deniedPurchases++; }
    this.persist();
  }
  damage(source,target,amount) {
    const effective=Math.min(Math.max(0,target.health),Math.max(0,amount)), combat=this.session.combat;
    combat.effectiveDamage[source]=(combat.effectiveDamage[source]||0)+effective;
    combat.overkillDamage[source]=(combat.overkillDamage[source]||0)+Math.max(0,amount-effective);
    if(effective>0){combat.hits[source]=(combat.hits[source]||0)+1;target.lastDamageSource=source;}
  }
  attemptRecord(reason) { return {reason,kind:reason.startsWith('boss')?'boss':'ordinary',clearedWaves:[],startedAt:Date.now(),activeStartMs:this.session.activeMs,outcome:null,upgradesAtStart:this.upgrades()}; }
  closeAttempt(outcome,level=this.game.level) {
    const row=this.round(level), attempt=row.attempts.at(-1);if(!attempt||attempt.outcome)return;
    Object.assign(attempt,{outcome,endedAt:Date.now(),activeMs:this.session.activeMs-attempt.activeStartMs,wavesCleared:attempt.clearedWaves.length,bossDamage:attempt.kind==='boss'?this.session.bossAttempts.at(-1)?.bestDamage||0:0,upgradesAtEnd:this.upgrades()});
    const comparable=row.attempts.filter(item=>item.outcome&&item.kind===attempt.kind), best=comparable.reduce((a,b)=>!a||b.wavesCleared>a.wavesCleared||(b.wavesCleared===a.wavesCleared&&b.bossDamage>a.bossDamage)?b:a,null);
    row.bestAttemptByKind={...row.bestAttemptByKind,[attempt.kind]:best?row.attempts.indexOf(best)+1:null};
  }
  upgrades() { return Object.fromEntries(this.game.upgrades.map(item => [item.id, item.level])); }
  state(next) {
    this.clock();
    if (!this.session.outcome && ['VICTORY','GAME_OVER'].includes(next)) {
      this.poll(); this.session.outcome = next === 'VICTORY' ? 'win' : 'loss'; this.session.endedAt = Date.now();
      if (next === 'VICTORY') { this.clearRound(6); this.session.bestBossDamage = 1; }
      this.closeAttempt(this.session.outcome);
      this.session.finalUpgrades = this.upgrades(); this.session.coinsRemaining = this.game.currency; this.session.rawKillScore = this.game.score;
      this.event('campaign-ended', {outcome: this.session.outcome});
    }
    this.persist();
  }
  persist() {
    this.session.score = campaignScore(this.session);
    this.session.currentUpgrades = this.upgrades();
    this.session.analysis = upgradeAnalysis(this.session);
    this.session.comparison = campaignComparison(this.session,this.sessions);
    try { localStorage.setItem(this.key, JSON.stringify({version: 1, sessions: this.sessions})); this.session.storageAvailable = true; } catch { this.session.storageAvailable = false; }
  }
  open() { const url = new URL(document.documentElement.dataset.collectionGame ? '../../dev/tower-stats.html' : './tower-stats.html', location.href); if (this.params.get('qa') === '1') url.searchParams.set('qa','1'); window.open(url.href,'tower-developer-stats','popup,width=1100,height=740'); }
}
