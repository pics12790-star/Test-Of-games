import { Tower } from './Tower.js';
import { getLevelConfig, DIFFICULTY_LEVELS, CAMPAIGN_ROUNDS } from './Levels.js';
import { Shockwave } from './Shockwave.js';
import { TextEffect } from './TextEffect.js';
import { LightningEffect } from './LightningEffect.js';
import { ChainLightning } from './ChainLightning.js';
import { SplashEffect } from './SplashEffect.js';
import { DamageFeature } from './features/DamageFeature.js';
import { RangeFeature } from './features/RangeFeature.js';
import { CooldownFeature } from './features/CooldownFeature.js';
import { SpeedFeature } from './features/SpeedFeature.js';
import { SplashFeature } from './features/SplashFeature.js';
import { LightningFeature } from './features/LightningFeature.js';
import { SlowFeature } from './features/SlowFeature.js';
import { AudioManager } from './AudioManager.js';
import { UIManager } from './UIManager.js';
import { Renderer } from './Renderer.js';
import { Simulator } from './Simulator.js';
import { IconRenderer } from './IconRenderer.js';
import { keepSize } from './Art.js';
import { ImpactEffect, DeathEffect } from './CombatEffects.js';

export const BATTLEFIELD = Object.freeze({ width: 1600, height: 900, spawnMargin: 50 });

export const GAME_STATES = {
  PLAYING: 'PLAYING',
  VICTORY: 'VICTORY',
  PAUSED: 'PAUSED',
  GAME_OVER: 'GAME_OVER',
  LIFE_LOST: 'LIFE_LOST',
  GAME_OVER_TRANSITION: 'GAME_OVER_TRANSITION'
};

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.state = GAME_STATES.PLAYING;
    this.score = 0;
    this.difficulty = 'MEDIUM';
    
    this.audioManager = new AudioManager();
    this.uiManager = new UIManager(this);
    this.renderer = new Renderer(this, this.ctx);
    
    this.resize();
    window.addEventListener('resize', () => this.resize());
    this.canvas.addEventListener('click', (e) => this.handleClick(e));
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible' && this.state === GAME_STATES.PLAYING) {
        this.updateState(GAME_STATES.PAUSED);
      } else if (document.visibilityState === 'visible') {
        IconRenderer.clearCache();
      }
    });
    
    this.reset();
    this.uiManager.setup();
    this.resize();
    this.lastTime = performance.now();
    this.loop = this.loop.bind(this);
    
    window.runSimulation = (targetLevel) => Simulator.run(this, targetLevel);
    
    requestAnimationFrame(this.loop);
  }

  updateState(newState, options = {}) {
    if (this.state === newState && !options.force) return;
    this.metrics?.state(newState);
    this.state = newState;

    if (newState === GAME_STATES.PLAYING) this.lastTime = performance.now();
    this.uiManager.renderState();
    if(newState===GAME_STATES.VICTORY || newState===GAME_STATES.GAME_OVER) {
      window.dispatchEvent(new CustomEvent('collection:complete',{detail:{outcome:newState===GAME_STATES.VICTORY?'win':'loss'}}));
    }
  }

  
  resize() {
    // Simulation coordinates never change. Resize only updates the camera.
    this.width = BATTLEFIELD.width;
    this.height = BATTLEFIELD.height;
    this.centerX = this.width / 2;
    this.centerY = this.height / 2;
    const rect = this.canvas.getBoundingClientRect();
    const width = rect.width, height = rect.height;
    const footer = document.querySelector('.armory').getBoundingClientRect();
    const top = 12;
    const bottom = Math.min(height - 12, footer.top - rect.top - 12);
    const availableHeight = Math.max(1, bottom - top);
    const scale = Math.min(Math.max(1, width - 32) / this.width, availableHeight / this.height);
    const dpr = window.devicePixelRatio || 1;
    this.view = { width, height, dpr, scale,
      x: (width - this.width * scale) / 2,
      y: top + (availableHeight - this.height * scale) / 2 };
    this.canvas.width = Math.max(1, Math.round(width * dpr));
    this.canvas.height = Math.max(1, Math.round(height * dpr));
  }

  reset() {
    this.metrics?.clock(); this.metricsResetting = true;
    if (this.gameOverTimer) clearTimeout(this.gameOverTimer);
    this.gameOverTimer = null;
    this.canvas.style.filter = 'none';
    this.tower = new Tower(this.centerX, this.centerY);
    this.selectedTower = false;
    this.bossDefeated = false;
    this.spawnAngle = 0;
    this.enemies = [];
    this.projectiles = [];
    this.shockwaves = [];
    this.textEffects = [];
    this.lightningEffects = [];
    this.chainLightnings = [];
    this.splashEffects = [];
    this.flashes = [];
    this.impactEffects = [];
    this.deathEffects = [];
    this.currency = 0;
    this.score = 0;
    this.level = 1;
    this.currentWave = 0;
    this.totalWaves = 0;
    this.lives = 3;
    this.time = 0;
    this.lastSpawnTime = 0;
    this.spawnInterval = 2000;
    this.levelStartCurrency = 0;
    this.levelStartScore = 0;
    this.levelSnapshot = null;
    this.bossCheckpoint = null;
    this.history = []; // For control stats
    
    this.upgrades = [
      new DamageFeature(),
      new CooldownFeature(),
      new SpeedFeature(),
      new RangeFeature(),
      new SplashFeature(),
      new LightningFeature(),
      new SlowFeature()
    ];
    
    this.upgrades.forEach(upgrade => { upgrade.color = '#984336'; });
    this.startLevel();
    this.resize();
    this.metricsResetting = false; this.metrics?.start();
  }

  startLevel(isRetry = false) {
    IconRenderer.clearCache();
    const config = getLevelConfig(this.level, this.difficulty);
    this.roundSpeedMult = config.enemySpeedMult;
    this.bossCheckpoint = null;
    
    if (!isRetry) {
      // Calculate interest (e.g., 5% of current currency)
      // We only apply interest if level > 1 to avoid giving interest on starting money before playing
      let interestEarned = 0;
      if (this.level > 1) {
        const interestRate = 0.05; // 5%
        interestEarned = Math.floor(this.currency * interestRate);
        this.currency += interestEarned;
      }

      this.currency += config.bonusCurrency || 0;
      this.levelStartCurrency = this.currency;
      this.levelStartScore = this.score;
      this.levelSnapshot = this.getSnapshot();
      this.history.push({ level: this.level, snapshot: this.levelSnapshot });
      
      // Display interest if earned
      if (interestEarned > 0) {
        // Display slightly below the level text
        this.spawnTextEffect(this.width / 2, this.height / 2 - 40, `+${this.uiManager.formatNumber(interestEarned)} Interest (5%)`, '#4f593b', 18, 2.0);
      }
    }
    this.finalBoss = config.finalBoss;
    this.bossSpawned = false;
    this.bossDefeated = false;
    this.levelEvents = config.events;
    this.totalWaves = config.totalWaves || 0;
    this.currentWave = 0;
    this.levelStartTime = this.time;
    this.currentEventIndex = 0;
    
    this.spawnTextEffect(this.tower.x, this.tower.y - 120, isRetry ? `RETRY LEVEL ${this.level}` : `LEVEL ${this.level}`, '#493728', 24, 2.0);
    if (this.level > 1 && !isRetry) {
      this.audioManager.playLevelUp();
    }
    if (config.bonusCurrency > 0 && !isRetry) {
      // Adjust position if interest was also displayed
      const yPos = (this.level > 1 && Math.floor((this.currency - config.bonusCurrency) * 0.05) > 0) ? this.height / 2 + 20 : this.height / 2 - 40;
      this.spawnTextEffect(this.width / 2, yPos, `+${this.uiManager.formatNumber(config.bonusCurrency)} Bonus!`, '#725428', 18, 2.0);
    }
    if (!this.metricsResetting) this.metrics?.roundStarted(isRetry);
  }

  loseLife() {
    if (this.state !== GAME_STATES.PLAYING) return;
    
    this.metrics?.lifeLost();
    this.lives--;
    this.audioManager.playSound('lifeLost');
    this.spawnFlash('#f00', 0.3);
    this.spawnShockwave(this.width / 2, this.height / 2, '#f00', 100, 0.5, null, 20);
    
    if (this.lives <= 0) {
      this.audioManager.playSound('gameover');
      this.updateState(GAME_STATES.GAME_OVER_TRANSITION);
      this.canvas.style.filter = 'blur(2px)';
      this.gameOverTimer = setTimeout(() => {
        this.gameOverTimer = null;
        this.canvas.style.filter = 'none';
        this.updateState(GAME_STATES.GAME_OVER);
      }, 3000);
    } else {
      this.updateState(GAME_STATES.LIFE_LOST);
    }
  }

  retryLevel() {
    this.metrics?.retry();
    const retryBoss = this.bossSpawned && this.bossCheckpoint;
    const checkpoint = retryBoss ? this.bossCheckpoint : this.levelSnapshot;
    if (checkpoint) this.restoreSnapshot(checkpoint);
    
    // Reset current level state
    this.enemies = [];
    this.projectiles = [];
    this.shockwaves = [];
    this.textEffects = [];
    this.lightningEffects = [];
    this.chainLightnings = [];
    this.splashEffects = [];
    this.flashes = [];
    this.impactEffects = [];
    this.deathEffects = [];
    
    this.updateState(GAME_STATES.PLAYING);
    if (retryBoss) this.startBossEncounter();
    else this.startLevel(true);
  }

  startBossEncounter() {
    if (!this.bossCheckpoint) this.bossCheckpoint = this.getSnapshot();
    this.bossSpawned = true;
    this.bossDefeated = false;
    this.currentWave = this.totalWaves;
    this.currentEventIndex = this.levelEvents.length;
    this.projectiles = [];
    this.spawnEnemy(this.finalBoss, true);
    const boss = this.enemies.at(-1);
    const dx = boss.x - this.tower.x, dy = boss.y - this.tower.y;
    const distance = Math.hypot(dx, dy), stop = this.tower.range + boss.radius - 8;
    const entry = stop + (distance - stop) / 2;
    boss.x = this.tower.x + dx / distance * entry; boss.y = this.tower.y + dy / distance * entry; boss.updateVelocity();
    this.metrics?.bossStarted();
    this.uiManager.updateHUD();
  }

  getSnapshot() {
    return {
      currency: this.currency,
      score: this.score,
      lives: this.lives,
      level: this.level,
      tower: {
        damage: this.tower.damage,
        range: this.tower.range,
        cooldown: this.tower.cooldown,
        projectileSpeed: this.tower.projectileSpeed,
        splashRadius: this.tower.splashRadius || 0,
        lightningCount: this.tower.lightningCount || 0,
        lightningRange: this.tower.lightningRange || 0,
        poisonDamage: this.tower.poisonDamage || 0,
        poisonDuration: this.tower.poisonDuration || 0,
        slowIntensity: this.tower.slowIntensity || 0,
        slowDuration: this.tower.slowDuration || 0
      },
      upgrades: this.upgrades.map(upg => ({
        id: upg.id,
        level: upg.level,
        cost: upg.cost,
        intensity: upg.intensity
      }))
    };
  }

  restoreSnapshot(snapshot) {
    this.currency = snapshot.currency;
    this.score = snapshot.score;
    // We don't restore lives because losing a life is what triggered the retry
    // this.lives = snapshot.lives; 
    this.level = snapshot.level;
    
    // Restore tower
    this.tower.damage = snapshot.tower.damage;
    this.tower.range = snapshot.tower.range;
    this.tower.moatRadius = this.tower.range;
    this.tower.cooldown = snapshot.tower.cooldown;
    this.tower.projectileSpeed = snapshot.tower.projectileSpeed;
    this.tower.splashRadius = snapshot.tower.splashRadius;
    this.tower.lightningCount = snapshot.tower.lightningCount;
    this.tower.lightningRange = snapshot.tower.lightningRange;
    this.tower.poisonDamage = snapshot.tower.poisonDamage;
    this.tower.poisonDuration = snapshot.tower.poisonDuration;
    this.tower.slowIntensity = snapshot.tower.slowIntensity;
    this.tower.slowDuration = snapshot.tower.slowDuration;
    
    // Restore upgrades
    snapshot.upgrades.forEach(upgSnap => {
      const upg = this.upgrades.find(u => u.id === upgSnap.id);
      if (upg) {
        upg.level = upgSnap.level;
        upg.cost = upgSnap.cost;
        upg.intensity = upgSnap.intensity;
      }
    });
  }

  spawnImpact(x, y, kind = 'hit', power = 1) {
    this.impactEffects.push(new ImpactEffect(x, y, kind, power));
  }

  spawnDeath(enemy) { this.deathEffects.push(new DeathEffect(enemy)); }

  spawnShockwave(x, y, color, maxRadius = 30, duration = 0.3, target = null, maxAmplitude = 5, isPersistent = false) {
    this.shockwaves.push(new Shockwave(x, y, color, maxRadius, duration, target, maxAmplitude, isPersistent));
  }

  spawnFlash(color, duration) {
    this.flashes.push({ color, life: duration, maxLife: duration });
  }

  spawnTextEffect(x, y, text, color, size, duration) {
    this.textEffects.push(new TextEffect(x, y, text, color, size, duration));
  }

  spawnLightningEffect(x1, y1, x2, y2, color = '#0ff', duration = 0.2) {
    this.lightningEffects.push(new LightningEffect(x1, y1, x2, y2, color, duration));
  }

  spawnChainLightning(x, y, damage, tower, hitEnemies) {
    const cl = new ChainLightning(x, y, damage, tower, hitEnemies, tower.lightningCount, 1);
    cl.nextTarget = cl.findTarget(this);
    if (cl.nextTarget) {
      cl.chainDelay = .12;
      this.chainLightnings.push(cl);
    }
  }

  spawnSplashEffect(x, y, color, radius, duration, intensity = 1.0) {
    this.splashEffects.push(new SplashEffect(x, y, color, radius, duration, intensity));
  }

  handleClick(e) {
    if (this.state !== GAME_STATES.PLAYING && this.state !== GAME_STATES.PAUSED) return;
    const rect = this.canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left - this.view.x) / this.view.scale;
    const y = (e.clientY - rect.top - this.view.y) / this.view.scale;
    const size = keepSize();
    this.selectedTower = Math.abs(x - this.tower.x) <= size / 2 &&
      Math.abs(y - this.tower.y) <= size / 2;
  }

  spawnEnemy(EnemyClass, isBoss = false) {
    if (!EnemyClass) return;
    
    this.spawnAngle = (this.spawnAngle || 0) + Math.PI * 0.37;
    
    const cos = Math.cos(this.spawnAngle);
    const sin = Math.sin(this.spawnAngle);
    
    // One fixed world boundary preserves approach timing from every direction.
    // It does not depend on CSS pixels, browser zoom, or the display aspect ratio.
    const distX = (this.width / 2 + BATTLEFIELD.spawnMargin) / Math.max(.0001, Math.abs(cos));
    const distY = (this.height / 2 + BATTLEFIELD.spawnMargin) / Math.max(.0001, Math.abs(sin));
    const dist = Math.min(distX, distY);

    let ex = this.tower.x + cos * dist;
    let ey = this.tower.y + sin * dist;
    let tx = this.tower.x;
    let ty = this.tower.y;
    
    const enemy = new EnemyClass({ x: ex, y: ey, targetX: tx, targetY: ty, isBoss });
    enemy.isBoss = isBoss || enemy.isBoss;
    enemy.color = '#984336';
    enemy.applyDifficulty(DIFFICULTY_LEVELS[this.difficulty], this.level);
    enemy.speed *= this.roundSpeedMult || 1;
    enemy.originalSpeed = enemy.speed;
    enemy.updateVelocity();
    enemy.metricsWave = isBoss || this.bossSpawned ? null : this.currentWave;
    this.enemies.push(enemy);
  }

  update(dt) {
    if (this.state !== GAME_STATES.PLAYING) return;
    this.time += dt * 1000;
    
    let levelTime = this.time - this.levelStartTime;
    
    while (this.currentEventIndex < this.levelEvents.length && 
           levelTime >= this.levelEvents[this.currentEventIndex].time) {
      const event = this.levelEvents[this.currentEventIndex];
      this.currentWave = event.wave;
      this.spawnEnemy(event.type, event.isBoss);
      this.currentEventIndex++;
    }
    
    if (this.currentEventIndex >= this.levelEvents.length && this.enemies.length === 0 && this.deathEffects.length === 0) {
      if (this.finalBoss && !this.bossSpawned) {
        this.startBossEncounter();
      } else if (this.level === CAMPAIGN_ROUNDS) {
        if (this.bossDefeated) this.updateState(GAME_STATES.VICTORY);
        return;
      } else {
        this.level++;
        this.startLevel();
      }
    }
    
    this.tower.update(dt, this);
    this.enemies.forEach(e => e.update(dt, this));
    this.projectiles.forEach(p => p.update(dt, this));
    this.shockwaves.forEach(s => s.update(dt));
    this.textEffects.forEach(t => t.update(dt));
    this.lightningEffects.forEach(c => c.update(dt));
    this.chainLightnings.forEach(cl => cl.update(dt, this));
    this.splashEffects.forEach(s => s.update(dt));
    this.flashes.forEach(f => f.life -= dt);
    this.impactEffects.forEach(e => e.update(dt));
    this.deathEffects.forEach(e => e.update(dt));
    this.impactEffects = this.impactEffects.filter(e => !e.markedForDeletion);
    this.deathEffects = this.deathEffects.filter(e => !e.markedForDeletion);
    
    this.enemies = this.enemies.filter(e => !e.markedForDeletion);
    this.projectiles = this.projectiles.filter(p => !p.markedForDeletion);
    this.shockwaves = this.shockwaves.filter(s => !s.markedForDeletion);
    this.textEffects = this.textEffects.filter(t => !t.markedForDeletion);
    this.lightningEffects = this.lightningEffects.filter(c => !c.markedForDeletion);
    this.chainLightnings = this.chainLightnings.filter(cl => !cl.markedForDeletion);
    this.splashEffects = this.splashEffects.filter(s => !s.markedForDeletion);
    this.flashes = this.flashes.filter(f => f.life > 0);
    this.metrics?.poll();
  }

  loop(timestamp) {
    this.metrics?.clock(timestamp);
    if (this.isHeadless) return;

    let dt = Math.min(0.05, Math.max(0, (timestamp - this.lastTime) / 1000));
    this.lastTime = timestamp;
    
    if (this.state === GAME_STATES.PLAYING) {
      this.update(dt);
    }
    
    this.renderer.draw();
    
    requestAnimationFrame(this.loop);
  }
}
