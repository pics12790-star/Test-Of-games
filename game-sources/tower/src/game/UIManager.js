import { EnemyCatalogue } from './EnemyCatalogue.js';
import { GAME_STATES } from './Game.js';
import { CAMPAIGN_ROUNDS } from './Levels.js';

const DETAILS = {
  damage: ['Power', 'Stronger shots. Deal more damage with each hit.'],
  cooldown: ['Fire rate', 'Less time between shots.'],
  speed: ['Shot speed', 'Faster projectiles reach enemies sooner.'],
  range: ['Reach', 'Widen the moat and attack reach by 20.'],
  splash: ['Blast', 'Explosive shots damage nearby enemies.'],
  lightning: ['Chain', 'Lightning jumps between nearby enemies.'],
  slow: ['Frost', 'Slow approaching enemies.']
};
const ICONS = {
  damage: '<path d="m15 3 6-1-1 6-9 9-4-4Z M5 12l7 7 M3 21l5-5 M3 17l4 4"/>',
  cooldown: '<path d="M6 2h12M6 22h12M7 2v4c0 3 10 9 10 12v4M17 2v4c0 3-10 9-10 12v4M9 19h6"/>',
  speed: '<path d="M3 6h9M1 12h8M3 18h9m2-14 7 8-7 8M10 4l7 8-7 8"/>',
  range: '<circle cx="12" cy="12" r="4"/><path d="M3 8V3h5M16 3h5v5M21 16v5h-5M8 21H3v-5"/>',
  splash: '<path d="m12 2 2 6 6-3-3 6 5 3-7 1 1 7-5-5-5 4 1-7-6-2 7-3-1-6Z"/>',
  lightning: '<path d="m14 2-9 12h7l-2 8 9-12h-7Z"/>',
  slow: '<path d="M12 2v20M3 7l18 10M3 17 21 7M8 4l4 4 4-4M8 20l4-4 4 4M3 11l5-1-1-5M21 13l-5 1 1 5M7 19l1-5-5-1M17 5l-1 5 5 1"/>'
};
const coin = '<svg class="coin-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M12 7v10M9 9h4a2 2 0 0 1 0 4h-2a2 2 0 0 0 0 4h4"/></svg>';
const $ = id => document.getElementById(id);

export class UIManager {
  constructor(game) {
    this.game = game;
    this.formatter = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });
    this.buttons = new Map();
  }
  setup() {
    const unlockAudio = () => this.game.audioManager.init();
    document.addEventListener('pointerdown', unlockAudio, { once: true, capture: true });
    document.addEventListener('keydown', unlockAudio, { once: true, capture: true });
    this.catalogue = new EnemyCatalogue(this.game);
    $('open-catalogue').addEventListener('click', () => this.catalogue.open());
    $('briefing-catalogue').addEventListener('click', () => this.catalogue.open());
    this.createUpgrades();
    $('playback-controls').append($('sound-game'));
    $('pause-game').addEventListener('click', () => this.togglePause());
    $('resume-game').addEventListener('click', () => this.togglePause());
    $('retry-level').addEventListener('click', () => {
      if (this.game.state === GAME_STATES.LIFE_LOST) this.game.retryLevel();
    });
    $('restart-game').addEventListener('click', () => this.restart());
    $('fallen-restart').addEventListener('click', () => this.restart());
    $('sound-game').addEventListener('click', () => {
      this.game.audioManager.init(); this.game.audioManager.toggleSound(); this.updateHUD();
    });
    document.addEventListener('keydown', event => {
      if ($('enemy-catalogue').open || $('briefing').open || event.repeat || /INPUT|TEXTAREA|SELECT/.test(event.target.tagName)) return;
      if (event.code === 'KeyC') { event.preventDefault(); this.catalogue.open(); return; }
      if (event.code === 'KeyP' || event.code === 'Escape') { event.preventDefault(); this.togglePause(); }
      // Campaign replays live in the Games folder; retain only native level retries here.
    });
    $('begin-game').addEventListener('click', () => {
      $('briefing').close();
      try { sessionStorage.setItem('keep-briefed', '1'); } catch {}
      this.game.audioManager.init(); this.game.updateState(GAME_STATES.PLAYING);
      this.game.canvas.focus({ preventScroll: true });
    });
    $('briefing').addEventListener('cancel', event => event.preventDefault());
    let briefed = false;
    try { briefed = sessionStorage.getItem('keep-briefed') === '1'; } catch {}
    if (!briefed) { this.game.updateState(GAME_STATES.PAUSED); $('briefing').showModal(); }
    this.renderState(); this.updateHUD();
  }
  createUpgrades() {
    const list = $('upgrade-list'); list.replaceChildren(); this.buttons.clear();
    this.game.upgrades.forEach(upgrade => {
      const [name, description] = DETAILS[upgrade.id];
      const button = document.createElement('button');
      button.type = 'button'; button.className = 'upgrade'; button.dataset.upgrade = upgrade.id;
      button.title = description;
      button.innerHTML = '<svg class="upgrade-icon" viewBox="0 0 24 24" aria-hidden="true">' + ICONS[upgrade.id] + '</svg><span class="upgrade-name"></span><span class="upgrade-price">' + coin + '<span class="cost"></span><span class="upgrade-level"></span></span>';
      button.querySelector('.upgrade-name').textContent = name;
      button.addEventListener('click', () => this.purchase(upgrade.id));
      const describe = () => { if (upgrade.id === 'range') this.game.tower.highlightRangeTimer = 1200; };
      button.addEventListener('mouseenter', describe); button.addEventListener('focus', describe);
      list.append(button); this.buttons.set(upgrade.id, button);
    });
  }
  purchase(id) {
    if (this.game.state !== GAME_STATES.PLAYING) return;
    const upgrade = this.game.upgrades.find(item => item.id === id);
    if (!upgrade) return;
    const name = DETAILS[id][0]; this.game.audioManager.init();
    const cost = upgrade.cost;
    const purchased = upgrade.purchase(this.game.tower, this.game);
    this.game.metrics?.purchase(id, cost, purchased);
    if (purchased) {
      this.game.audioManager.playSound('upgrade');
      const button = this.buttons.get(id); button.classList.add('bought');
      clearTimeout(button.feedbackTimer);
      button.feedbackTimer = setTimeout(() => button.classList.remove('bought'), 450);
      this.feedback(name + ' · Lv ' + upgrade.level);
      if (id === 'range') this.game.tower.highlightRangeTimer = 1800;
      this.updateHUD();
    } else { this.game.audioManager.playSound('denied'); this.feedback('Need ' + this.formatNumber(upgrade.cost - this.game.currency) + ' more coins'); }
  }
  feedback(text) {
    $('purchase-feedback').textContent = text; clearTimeout(this.feedbackTimer);
    this.feedbackTimer = setTimeout(() => { $('purchase-feedback').textContent = ''; }, 2200);
  }
  togglePause() {
    if ($('briefing').open || $('enemy-catalogue').open) return;
    this.game.audioManager.init();
    if (this.game.state === GAME_STATES.PLAYING) this.game.updateState(GAME_STATES.PAUSED);
    else if (this.game.state === GAME_STATES.PAUSED) this.game.updateState(GAME_STATES.PLAYING);
  }
  restart() {
    if(document.documentElement.dataset.collectionGame==='tower'){
      window.dispatchEvent(new CustomEvent('collection:restart-request'));return;
    }
    this.game.audioManager.init();
    this.game.reset(); this.game.updateState(GAME_STATES.PLAYING, { force: true });
    this.buttons.forEach(button => button.classList.remove('bought'));
    clearTimeout(this.feedbackTimer); $('purchase-feedback').textContent = ''; this.updateHUD();
  }
  renderState() {
    const state = this.game.state, opening = $('briefing').open;
    this.game.audioManager.setMusicPlaying(state === GAME_STATES.PLAYING && !opening);
    $('game-status').textContent = state === GAME_STATES.LIFE_LOST
      ? 'Breached. ' + this.game.lives + ' lives remain.'
      : state === GAME_STATES.GAME_OVER ? 'The keep has fallen.'
      : state === GAME_STATES.GAME_OVER_TRANSITION ? 'The keep has fallen.'
      : state === GAME_STATES.VICTORY ? 'The Warden has fallen. The keep stands.'
      : state === GAME_STATES.PAUSED ? 'Paused' : '';
    $('playback-controls').hidden = state === GAME_STATES.PLAYING || opening;
    $('retry-level').hidden = state !== GAME_STATES.LIFE_LOST;
    $('retry-level').textContent = this.game.bossCheckpoint ? 'Retry the Warden' : 'Retry siege';
    $('open-catalogue').hidden = opening;
    $('resume-game').hidden = state !== GAME_STATES.PAUSED;
    $('restart-game').hidden = true;
    $('fallen-restart').hidden = state !== GAME_STATES.GAME_OVER && state !== GAME_STATES.VICTORY;
    $('fallen-restart').textContent = state === GAME_STATES.VICTORY ? 'Play again' : 'Begin again';
    $('pause-game').textContent = state === GAME_STATES.PAUSED ? 'Resume' : 'Menu';
    $('pause-game').disabled = state !== GAME_STATES.PLAYING && state !== GAME_STATES.PAUSED;
    this.updateHUD();
  }
  updateHUD() {
    const game = this.game;
    const boss = game.enemies.find(enemy => enemy.isBoss && !enemy.markedForDeletion);
    $('boss-hud').hidden = !boss;
    if (boss) {
      const percent = Math.max(0, Math.min(100, boss.health / boss.maxHealth * 100));
      $('boss-health-fill').style.width = percent.toFixed(1) + '%';
      $('boss-health').setAttribute('aria-valuenow', String(Math.round(percent)));
      $('boss-phase').textContent = boss.charging ? 'Final advance · Hits cannot stop it' : boss.hitSlowed ? 'Slowed by hits · Half speed' : 'Advancing · Keep firing';
      const intent = boss.summonWarning ? `${boss.pendingStage?.count || ''} ${boss.pendingStage?.name || 'reinforcements'} approaching from the flanks` : boss.charging ? 'Below 35% health: the Warden keeps moving under fire.' : !boss.hitSlowed ? 'Your hits halve its pace until the final advance.' : boss.stageIndex >= 6 && !boss.stageQueue.length ? 'Its reinforcements are spent. Finish the siege.' : 'Reinforcements arrive at each health threshold.';
      if ($('boss-intent').textContent !== intent) $('boss-intent').textContent = intent;
      $('boss-hud').classList.toggle('is-warning', !!boss.summonWarning);
    }
    const set = (id, text) => { const node = $(id); if (node.textContent !== text) node.textContent = text; };
    set('hud-lives', String(Math.max(0, game.lives))); set('hud-coins', this.formatNumber(game.currency));
    $('hud-lives').parentElement.setAttribute('aria-label', game.lives + ' lives');
    $('hud-coins').parentElement.setAttribute('aria-label', game.currency + ' coins');
    set('hud-level', 'Round ' + game.level + ' / ' + CAMPAIGN_ROUNDS);
    set('hud-wave', game.bossSpawned ? 'Final boss' : 'Wave ' + game.currentWave + ' / 3');
    set('sound-game', game.audioManager.soundEnabled ? 'Sound on' : 'Sound off');
    $('sound-game').setAttribute('aria-pressed', String(game.audioManager.soundEnabled));
    const progress = Math.max(0, Math.min(1, game.currentWave / (game.totalWaves || 1)));
    $('wave-fill').style.width = progress * 100 + '%';
    const track = $('wave-fill').parentElement;
    track.setAttribute('aria-valuenow', game.currentWave); track.setAttribute('aria-valuemax', game.totalWaves || 1);
    this.buttons.forEach((button, id) => {
      const upgrade = game.upgrades.find(item => item.id === id);
      const price = this.formatNumber(upgrade.cost), level = 'Lv ' + upgrade.level;
      const label = DETAILS[id][0] + ', ' + upgrade.cost + ' coins, ' + level + '. ' + DETAILS[id][1];
      const costNode = button.querySelector('.cost'), levelNode = button.querySelector('.upgrade-level');
      if (costNode.textContent !== price) costNode.textContent = price;
      if (levelNode.textContent !== level) levelNode.textContent = level;
      if (button.getAttribute('aria-label') !== label) button.setAttribute('aria-label', label);
      button.setAttribute('aria-disabled', String(game.currency < upgrade.cost));
      button.disabled = game.state !== GAME_STATES.PLAYING;
    });
  }
  formatNumber(number) { return this.formatter.format(number); }
}
