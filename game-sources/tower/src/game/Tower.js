import { drawTowerArt, drawMoat, keepSize, reducedMotion } from './Art.js';
import { Entity } from './Entity.js';
import { Projectile } from './Projectile.js';

export class Tower extends Entity {
  constructor(x, y) {
    super(x, y);
    this.radius = 36;
    this.damage = 2;
    this.range = 150;
    this.moatRadius = this.range;
    this.cooldown = 400;
    this.projectileSpeed = 400;
    this.lastFireTime = 0;
    this.highlightRangeTimer = 0;
  }
  update(dt, game) {
    let safeDt = !isFinite(dt) || dt < 0 ? 0 : dt;
    this.pulseTimer = (this.pulseTimer || 0) + safeDt;
    if (this.pulseTimer > 2) this.pulseTimer %= 2;

    if (this.highlightRangeTimer > 0) {
      this.highlightRangeTimer -= dt * 1000;
    }
    
    this.moatRadius = reducedMotion() ? this.range : this.moatRadius + (this.range - this.moatRadius) * Math.min(1, safeDt * 7);

    this.cooldownProgress = Math.min(1, Math.max(0, (game.time - this.lastFireTime) / this.cooldown));

    if (this.cooldownProgress >= 1) {
      let target = null;
      let minDst = Infinity;
      for (let e of game.enemies) {
        let dx = e.x - this.x;
        let dy = e.y - this.y;
        let dst = Math.hypot(dx, dy);
        let edgeDist = dst - e.radius;
        if (!e.markedForDeletion && e.health > 0 && (edgeDist <= this.range || e.attackableFromSpawn === true) && edgeDist < minDst) {
          minDst = edgeDist;
          target = e;
        }
      }
      if (target) {
        game.projectiles.push(new Projectile(this.x, this.y, target, this.damage, this.projectileSpeed, this));
        if (game.metrics) game.metrics.session.combat.shotsFired++;
        this.lastFireTime = game.time;
        this.cooldownProgress = 0;
        game.audioManager.playSound('shoot');
      }
    }
  }
  drawBackground(ctx, game) {
    drawMoat(ctx, this, game);
  }

  drawForeground(ctx, game) {
    if (!drawTowerArt(ctx, this)) {
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
      ctx.fillStyle = '#443b2d';
      ctx.fill();
    }
    ctx.save();
    ctx.font = 'italic 13px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#503c2c';
    ctx.fillText('The Last Keep', this.x, this.y + keepSize() / 2 + 14);
    ctx.restore();
  }
}
