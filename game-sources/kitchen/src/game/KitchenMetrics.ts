import { RECIPES, type RecipeId } from './Items';
import type { Order, ScheduledOrder, ServeResult, Stats } from './Orders';

export const KITCHEN_METRICS_VERSION = 'kitchen-orders-v1';
type Outcome = 'win' | 'loss' | 'draw' | 'partial' | 'interrupted';
type OrderMetric = {
  id: number; recipe: RecipeId; value: number; patience: number; offeredAt: number; offeredActiveMs: number;
  outcome: 'open' | 'served' | 'expired' | 'unfinished'; firstRelevantActionMs: number | null;
  servedAt: number | null; timeLeft: number | null; preparationMs: number | null;
};
export type KitchenSession = {
  version: string; id: string; collectionRunId: string | null; collectionAttemptId: string | null;
  replayId: string | null; previousCampaignId: string | null; configuration: string;
  startedAt: number; endedAt: number | null; outcome: Outcome | null; activeMs: number;
  seed: number; automated: boolean; fixture: boolean; tuningChanged: boolean;
  viewport: { width: number; height: number; dpr: number; pointer: string };
  planned: { recipe: RecipeId; at: number; value: number }[]; orders: OrderMetric[];
  counters: Record<string, number>; stationVisits: Record<string, number>; stationWorkMs: Record<string, number>;
  events: { type: string; activeMs: number; matchTime: number; [key: string]: unknown }[];
  eventsTruncated: boolean; storageAvailable: boolean; playerStats: Stats | null; chefStats: Stats | null;
};
type Options = {
  now?: () => number; wallNow?: () => number; id?: () => string;
  storage?: Pick<Storage, 'getItem' | 'setItem'> | null; search?: string;
};
const clamp = (x: number) => Math.max(0, Math.min(1, x));

/** Fixed-schedule denominators prevent early exits and delayed order release from inflating scores. */
export function kitchenScore(session: KitchenSession) {
  const possibleValue = session.planned.reduce((n, o) => n + o.value, 0);
  const served = session.orders.filter(o => o.outcome === 'served');
  const servedValue = served.reduce((n, o) => n + o.value, 0);
  const fulfillment = possibleValue ? clamp(servedValue / possibleValue) : 0;
  const mistakes = (session.counters.failedServes || 0) + (session.counters.wasteIncidents || 0) + (session.counters.burntBatches || 0);
  const accuracyRate = served.length ? served.length / (served.length + mistakes) : 0;
  const patientValue = served.reduce((n, o) => n + o.value * clamp((o.timeLeft || 0) / o.patience), 0);
  const achievement = 700 * fulfillment;
  const accuracy = 150 * fulfillment * accuracyRate;
  const timeliness = possibleValue ? 150 * clamp(patientValue / possibleValue) : 0;
  return { achievement, accuracy, timeliness, total: Math.min(1000, achievement + accuracy + timeliness), possibleValue, servedValue, fulfillment, accuracyRate };
}

export class KitchenMetrics {
  session: KitchenSession | null = null;
  private sessions: KitchenSession[] = [];
  private readonly now: () => number;
  private readonly wallNow: () => number;
  private readonly id: () => string;
  private readonly storage: Options['storage'];
  private readonly params: URLSearchParams;
  readonly key: string;
  private lastClock = 0;
  private lastPersist = 0;
  private playing = false;
  private visible = true;
  private focused = true;
  private lastPosition: { x: number; z: number } | null = null;
  private lastStation = '';
  private lastWork = '';
  private matchTime = 0;

  constructor(options: Options = {}) {
    this.now = options.now || (() => performance.now());
    this.wallNow = options.wallNow || (() => Date.now());
    this.id = options.id || (() => crypto.randomUUID());
    this.params = new URLSearchParams(options.search ?? (typeof location === 'undefined' ? '' : location.search));
    let storage = options.storage;
    if (storage === undefined) { try { storage = localStorage; } catch { storage = null; } }
    this.storage = storage;
    this.key = 'kitchen:metrics:v1' + (this.params.get('qa') === '1' ? ':qa' : '');
    try {
      const saved = JSON.parse(this.storage?.getItem(this.key) || 'null');
      if (Array.isArray(saved?.sessions)) this.sessions = saved.sessions.filter((s: KitchenSession) => s && typeof s.id === 'string' && Array.isArray(s.orders)).slice(-100);
    } catch { /* Metrics must never stop the game. */ }
    this.lastClock = this.now();
  }

  start(schedule: ScheduledOrder[], seed: number, tuning: string, automated = false, fixture = false): void {
    if (this.session && !this.session.outcome) this.finish('interrupted');
    const prior = [...this.sessions].reverse().find(s => s.collectionRunId === this.params.get('suiteRun'));
    this.session = {
      version: KITCHEN_METRICS_VERSION, id: this.id(), collectionRunId: this.params.get('suiteRun'),
      collectionAttemptId: this.params.get('suiteAttempt'), replayId: this.params.get('replay'),
      previousCampaignId: prior?.id || null, configuration: `seed=${seed};match=150;${tuning}`,
      startedAt: this.wallNow(), endedAt: null, outcome: null, activeMs: 0, seed, automated, fixture, tuningChanged: false,
      viewport: { width: typeof innerWidth === 'number' ? innerWidth : 0, height: typeof innerHeight === 'number' ? innerHeight : 0,
        dpr: typeof devicePixelRatio === 'number' ? devicePixelRatio : 1, pointer: typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches ? 'coarse' : 'fine' },
      planned: schedule.map(o => ({ ...o, value: RECIPES[o.recipe].value })), orders: [], counters: {}, stationVisits: {}, stationWorkMs: {},
      events: [], eventsTruncated: false, storageAvailable: !!this.storage, playerStats: null, chefStats: null,
    };
    this.sessions.push(this.session); this.sessions = this.sessions.slice(-100);
    this.lastClock = this.now(); this.lastPosition = null; this.lastStation = this.lastWork = ''; this.playing = false; this.matchTime = 0;
    this.event('campaign-started', { reason: prior ? 'replay-or-recovery' : 'initial', replayId: this.session.replayId }); this.persist();
  }

  private charge(): number {
    const now = this.now(), delta = Math.max(0, now - this.lastClock); this.lastClock = now;
    const s = this.session;
    if (!s || s.outcome || !this.playing || !this.visible || !this.focused) return 0;
    s.activeMs += delta; return delta;
  }
  setPlaying(playing: boolean): void { this.charge(); this.playing = playing; }
  presence(kind: 'visible' | 'focused', value: boolean): void {
    this.charge(); if (kind === 'visible') this.visible = value; else this.focused = value;
    this.event(value ? 'presence-restored' : 'presence-lost', { kind }); this.persist();
  }
  sample(matchTime: number, x: number, z: number, station: string, working: boolean): void {
    this.matchTime = matchTime; const delta = this.charge(); const s = this.session;
    if (!s || s.outcome || !this.playing || !this.visible || !this.focused) { this.lastPosition = null; return; }
    if (this.lastPosition) {
      const distance = Math.hypot(x - this.lastPosition.x, z - this.lastPosition.z);
      this.increment('distanceWorldUnits', distance);
      this.increment(distance > .001 ? 'movingMs' : working ? 'workingStationaryMs' : 'stationaryMs', delta);
    }
    this.lastPosition = { x, z };
    if (station && station !== this.lastStation) { s.stationVisits[station] = (s.stationVisits[station] || 0) + 1; this.event('station-target-changed', { from: this.lastStation, station }); }
    this.lastStation = station;
    const work = working ? station : '';
    if (work !== this.lastWork) { this.event(work ? 'work-started' : 'work-stopped', { station: work || this.lastWork }); this.lastWork = work; }
    if (work) s.stationWorkMs[work] = (s.stationWorkMs[work] || 0) + delta;
    if (this.now() - this.lastPersist > 2000) this.persist();
  }
  increment(key: string, value = 1): void { if (this.session && !this.session.outcome) this.session.counters[key] = (this.session.counters[key] || 0) + value; }
  event(type: string, data: Record<string, unknown> = {}): void {
    const s = this.session; if (!s) return;
    if (s.events.length < 600) s.events.push({ type, activeMs: s.activeMs, matchTime: this.matchTime, ...data });
    else s.eventsTruncated = true;
  }
  offered(order: Order, matchTime: number): void {
    const s = this.session; if (!s || s.outcome || s.orders.some(o => o.id === order.id)) return;
    s.orders.push({ id: order.id, recipe: order.recipe.id, value: order.recipe.value, patience: order.patience, offeredAt: matchTime, offeredActiveMs: s.activeMs,
      outcome: 'open', firstRelevantActionMs: null, servedAt: null, timeLeft: null, preparationMs: null });
    this.event('order-offered', { orderId: order.id, recipe: order.recipe.id, value: order.recipe.value });
  }
  expired(order: Order): void {
    const row = this.session?.orders.find(o => o.id === order.id); if (!row || row.outcome !== 'open') return;
    row.outcome = 'expired'; this.increment('expiredOrders'); this.event('order-expired', { orderId: order.id });
  }
  relevantAction(candidates: RecipeId[]): void {
    const s = this.session; if (!s || s.outcome) return;
    for (const row of s.orders) if (row.outcome === 'open' && row.firstRelevantActionMs === null && candidates.includes(row.recipe)) row.firstRelevantActionMs = s.activeMs;
  }
  served(result: ServeResult | null, matchTime: number, parts: string[]): void {
    const s = this.session; if (!s || s.outcome) return;
    if (!result) { this.increment('failedServes'); this.event('serve-rejected', { parts: [...parts] }); return; }
    const row = s.orders.find(o => o.id === result.order.id);
    if (!row || row.outcome !== 'open') return; // No duplicate credit or synthetic unoffered deliveries.
    row.outcome = 'served'; row.servedAt = matchTime; row.timeLeft = Math.max(0, result.order.timeLeft);
    row.preparationMs = row.firstRelevantActionMs === null ? null : s.activeMs - row.firstRelevantActionMs;
    this.increment('servedOrders'); if (row.timeLeft <= 10) this.increment('urgentOrdersRescued');
    this.event('order-served', { orderId: row.id, recipe: row.recipe, timeLeft: row.timeLeft, coins: result.coins, tip: result.tip, streakBonus: result.bonus }); this.persist();
  }
  stats(player: Stats, chef: Stats): void { if (this.session && !this.session.outcome) { this.session.playerStats = { ...player }; this.session.chefStats = { ...chef }; } }
  tuningChanged(): void { if (this.session && !this.session.outcome) { this.session.tuningChanged = true; this.event('tuning-changed'); } }
  finish(outcome: Outcome): void {
    this.charge(); const s = this.session; if (!s || s.outcome) return;
    s.outcome = outcome; s.endedAt = this.wallNow(); this.playing = false;
    for (const order of s.orders) if (order.outcome === 'open') order.outcome = 'unfinished';
    this.event('campaign-ended', { outcome }); this.persist();
  }
  performance() {
    this.charge(); const s = this.session; if (!s) return null;
    const score = kitchenScore(s);
    return { version: KITCHEN_METRICS_VERSION, difficulty: 'standard', configuration: s.configuration,
      score: score.total, components: { achievement: score.achievement, accuracy: score.accuracy, timeliness: score.timeliness },
      eligible: !s.automated && !s.fixture && !s.tuningChanged && s.outcome !== 'interrupted',
      measurementStatus: s.automated || s.fixture ? 'automated-or-fixture' : s.tuningChanged ? 'modified-tuning' : 'measured',
      activeMs: s.activeMs, metricsId: s.id, retriesAfterDefeat: 0,
      kitchen: { plannedOrders: s.planned.length, offeredOrders: s.orders.length, startedOrders: s.orders.filter(o => o.firstRelevantActionMs !== null).length, servedOrders: s.orders.filter(o => o.outcome === 'served').length,
        expiredOrders: s.orders.filter(o => o.outcome === 'expired').length, unfinishedOrders: s.orders.filter(o => o.outcome === 'unfinished').length,
        possibleValue: score.possibleValue, servedValue: score.servedValue, ...s.counters,
        playerCoins: s.playerStats?.coins || 0, chefCoins: s.chefStats?.coins || 0, scoreMargin: (s.playerStats?.coins || 0) - (s.chefStats?.coins || 0), bestStreak: s.playerStats?.bestStreak || 0 } };
  }
  persist(): void {
    this.lastPersist = this.now(); if (!this.session) return;
    try { this.storage?.setItem(this.key, JSON.stringify({ version: 1, sessions: this.sessions })); } catch { this.session.storageAvailable = false; }
  }
}
