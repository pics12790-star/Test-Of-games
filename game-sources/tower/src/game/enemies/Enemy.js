import { drawEnemyArt, enemyHealthBarY, resolveEnemyArtRole } from '../Art.js';
import { drawFrost } from '../CombatEffects.js';
import { Entity } from '../Entity.js';

export class Enemy extends Entity {
  constructor({ x, y, targetX, targetY, radius, maxHealth, speed, color, shape = 'circle', style = 'fill', isBoss = false }) {
    super(x, y);
    this.targetX = targetX;
    this.targetY = targetY;
    this.radius = radius;
    this.maxHealth = maxHealth;
    this.health = this.maxHealth;
    this.speed = speed;
    this.color = color;
    this.shape = shape;
    this.style = style;
    this.isBoss = isBoss;
    this.artRole = resolveEnemyArtRole(this);
    this.animationTime = Math.random();
    this.poisonDamage = 0;
    this.poisonDuration = 0;
    this.poisonTimer = 0;
    this.slowDuration = 0;
    this.slowIntensity = 0;
    this.originalSpeed = speed;
    this.updateVelocity();
  }
  applyDifficulty(settings, level = 1) {
    if (!settings) return;
    
    // Infinite scaling: +15% health per level, +2% speed per level (capped at 2.5x)
    const infiniteHealthMult = Math.pow(1.15, Math.max(0, level - 1));
    const infiniteSpeedMult = Math.min(2.5, Math.pow(1.02, Math.max(0, level - 1)));

    if (settings.enemyHealthMult) {
      this.maxHealth = Math.ceil(this.maxHealth * settings.enemyHealthMult * infiniteHealthMult);
      this.health = this.maxHealth;
    }
    if (settings.enemySpeedMult) {
      this.speed = this.speed * settings.enemySpeedMult * infiniteSpeedMult;
      this.originalSpeed = this.speed;
      this.updateVelocity();
    }
    
    this.currencyMult = settings.currencyBonusMult || 1;
    this.scoreMult = settings.scoreMult || 1;
  }
  updateVelocity() {
    let dx = this.targetX - this.x;
    let dy = this.targetY - this.y;
    let dist = Math.hypot(dx, dy);
    this.vx = (dx / dist) * this.speed;
    this.vy = (dy / dist) * this.speed;
  }
  update(dt, game) {
    if (this.markedForDeletion) return;
    if (this.health <= 0) { this.die(game); return; }
    this.hitTimer = Math.max(0, (this.hitTimer || 0) - dt);
    this.animationTime += dt * (this.slowDuration > 0 ? .65 : 1);
    if (this.slowDuration > 0) {
      if (game.metrics) game.metrics.session.combat.frostEnemySeconds += Math.min(dt, this.slowDuration);
      this.slowDuration -= dt;
      this.speed = this.originalSpeed * (1 - this.slowIntensity);
      if (this.slowDuration <= 0) {
        this.speed = this.originalSpeed;
        this.slowIntensity = 0;
      }
      this.updateVelocity();
    }

    if (this.poisonDuration > 0) {
      this.poisonDuration -= dt;
      this.poisonTimer += dt;
      if (this.poisonTimer >= 1) { // Apply poison damage every 1 second
        game.metrics?.damage('poison', this, this.poisonDamage);
        this.health -= this.poisonDamage;
        this.poisonTimer = 0;
        
        // Visual effect for poison tick
        if (game.spawnShockwave) {
          game.spawnShockwave(this.x, this.y, '#536844', this.radius + 5, 0.2, null, 2);
        }
      }
    }

    this.x += this.vx * dt;
    this.y += this.vy * dt;
    let dx = game.tower.x - this.x;
    let dy = game.tower.y - this.y;
    let dist = Math.hypot(dx, dy);
    if (dist < this.radius + game.tower.radius) {
      let overlap = (this.radius + game.tower.radius) - dist;
      let angle = Math.atan2(dy, dx);
      this.x -= Math.cos(angle) * overlap;
      this.y -= Math.sin(angle) * overlap;
      
      this.markedForDeletion = true;
      game.loseLife();
      return;
    }
    if (this.health <= 0) {
      this.die(game);
    }
  }
  die(game) {
    if (this.markedForDeletion) return;
    game.metrics?.kill(this);
    if (this.isBoss) game.bossDefeated = true;
    this.markedForDeletion = true;
    if (this.isBoss) {
      game.audioManager.playSound('bossDeath');
    } else {
      game.audioManager.playExplosion();
    }
    game.currency += Math.ceil(this.getCurrencyValue() * (this.currencyMult || 1) * 1.5);
    game.score += Math.ceil(this.getScoreValue() * (this.scoreMult || 1));
    game.spawnDeath(this);
  }

  getCurrencyValue() { return 1; }
  getScoreValue() { return 10; }
  draw(ctx) {
    if (!drawEnemyArt(ctx, this)) {
    ctx.beginPath();
    
    let angleOffset = Math.atan2(this.vy, this.vx);

    if (this.shape === 'circle') {
      ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    } else if (this.shape === 'square') {
      ctx.rect(this.x - this.radius, this.y - this.radius, this.radius * 2, this.radius * 2);
    } else if (this.shape === 'triangle') {
      for (let i = 0; i < 3; i++) {
        let a = angleOffset + i * (Math.PI * 2 / 3);
        let px = this.x + Math.cos(a) * this.radius;
        let py = this.y + Math.sin(a) * this.radius;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    } else if (this.shape === 'hexagon') {
      for (let i = 0; i < 6; i++) {
        let a = angleOffset + i * (Math.PI * 2 / 6);
        let px = this.x + Math.cos(a) * this.radius;
        let py = this.y + Math.sin(a) * this.radius;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    } else if (this.shape === 'diamond') {
      for (let i = 0; i < 4; i++) {
        let a = angleOffset + i * (Math.PI * 2 / 4);
        let px = this.x + Math.cos(a) * this.radius;
        let py = this.y + Math.sin(a) * this.radius;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    } else if (this.shape === 'star') {
      for (let i = 0; i < 10; i++) {
        let a = angleOffset + i * (Math.PI * 2 / 10);
        let r = i % 2 === 0 ? this.radius : this.radius * 0.5;
        let px = this.x + Math.cos(a) * r;
        let py = this.y + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    }

    if (this.style === 'fill') {
      ctx.fillStyle = this.color;
      ctx.fill();
    } else {
      ctx.strokeStyle = this.color;
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    }

    if (this.poisonDuration > 0) {
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.radius + 4 + Math.sin(Date.now() / 150) * 2, 0, Math.PI * 2);
      ctx.strokeStyle = '#536844';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
      
      ctx.fillStyle = '#536844';
      for (let i = 0; i < 3; i++) {
        let bx = this.x + Math.cos(Date.now() / 200 + i * 2) * (this.radius + 6);
        let by = this.y + Math.sin(Date.now() / 200 + i * 2) * (this.radius + 6);
        ctx.beginPath();
        ctx.arc(bx, by, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (this.slowDuration > 0) drawFrost(ctx, this);

    if (this.isBoss) return; // The boss has one dedicated encounter health bar.
    ctx.globalAlpha = 0.8;
    let bw = this.isBoss ? 110 : 20;
    let bh = this.isBoss ? 6 : 4;
    let bx = this.x - bw / 2;
    let by = enemyHealthBarY(this);
    
    ctx.fillStyle = '#4e3227';
    ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
    
    ctx.fillStyle = '#963d32';
    ctx.fillRect(bx, by, bw * Math.max(0, this.health / this.maxHealth), bh);
    ctx.globalAlpha = 1.0;
    if (this.isBoss) {
      ctx.fillStyle = '#493426'; ctx.textAlign = 'center'; ctx.font = '12px Georgia, serif';
      ctx.fillText('The Iron Warden', this.x, by - 9);
    }
  }
}

