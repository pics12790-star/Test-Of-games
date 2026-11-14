import { reducedMotion } from './Art.js';
import { Entity } from './Entity.js';

export class Projectile extends Entity {
  constructor(x, y, target, damage, speed, tower) {
    super(x, y);
    this.target = target;
    this.damage = damage;
    this.speed = speed;
    this.tower = tower;
    this.radius = 4;
    this.trail = [];
    
    let dx = target.x - x;
    let dy = target.y - y;
    let dist = Math.hypot(dx, dy);
    this.vx = dist > 0 ? (dx / dist) * this.speed : 0;
    this.vy = dist > 0 ? (dy / dist) * this.speed : 0;
  }
  
  update(dt, game) {
    this.trail.unshift({x:this.x,y:this.y});
    if (this.trail.length > 6) this.trail.pop();
    if (!this.target.markedForDeletion) {
      let dx = this.target.x - this.x;
      let dy = this.target.y - this.y;
      let dist = Math.hypot(dx, dy);
      if (dist - this.target.radius < this.speed * dt) {
        this.applyDamageAndEffects(this.target, game);
        this.markedForDeletion = true;
        return;
      }
      this.vx = (dx / dist) * this.speed;
      this.vy = (dy / dist) * this.speed;
    } else {
      // Target died before projectile reached it, just fly straight
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      
      // Check collision with other enemies (optimized with squared distance)
      for (let i = 0; i < game.enemies.length; i++) {
        let e = game.enemies[i];
        if (!e.markedForDeletion) {
          let dx = e.x - this.x;
          let dy = e.y - this.y;
          let rSum = this.radius + e.radius;
          if (dx * dx + dy * dy < rSum * rSum) {
            this.applyDamageAndEffects(e, game);
            this.markedForDeletion = true;
            return;
          }
        }
      }

      if (this.x < 0 || this.x > game.width || this.y < 0 || this.y > game.height) {
        this.markedForDeletion = true;
      }
      return;
    }
    
    this.x += this.vx * dt;
    this.y += this.vy * dt;
  }
  
  applyDamageAndEffects(target, game) {
    let currentDamage = this.damage;
    game.metrics?.damage('arrow', target, currentDamage);
    target.health -= currentDamage;
    target.onHit?.();
    game.audioManager.playSound('arrowImpact');
    target.hitTimer = .12;
    game.spawnImpact(target.x, target.y, this.tower?.slowIntensity > 0 ? 'frost' : 'hit', currentDamage);
    
    // Splash Damage
    if (this.tower && this.tower.splashRadius > 0) {
      let baseSplashDamage = currentDamage;
      
      for (let e of game.enemies) {
        if (e !== target && !e.markedForDeletion) {
          let dist = Math.hypot(e.x - target.x, e.y - target.y);
          let edgeDist = dist - e.radius;
          if (edgeDist <= this.tower.splashRadius) {
            // Splash falloff: 50% at the edge
            let falloff = 1 - 0.5 * (Math.max(0, edgeDist) / this.tower.splashRadius);
            game.metrics?.damage('blast', e, baseSplashDamage * falloff);
            e.health -= baseSplashDamage * falloff;
            e.onHit?.();
            e.hitTimer = .1;
            game.spawnImpact(e.x, e.y, this.tower.slowIntensity > 0 ? 'frost' : 'hit', currentDamage * .5);
          }
        }
      }
      if (game.spawnSplashEffect) {
        const splashFeature = game.upgrades.find(u => u.id === 'splash');
        const color = splashFeature ? splashFeature.color : '#f80';
        game.spawnSplashEffect(target.x, target.y, color, this.tower.splashRadius, 1.0, 1.0);
      }
    }

    // Poison
    if (this.tower && this.tower.poisonDamage > 0) {
      target.poisonDamage = this.tower.poisonDamage;
      target.poisonDuration = this.tower.poisonDuration;
    }

    // Slow
    if (this.tower && this.tower.slowIntensity > 0) {
      // Apply slow to main target
      target.slowIntensity = this.tower.slowIntensity;
      target.slowDuration = this.tower.slowDuration;

      // Apply slow to splash targets if splash is active
      if (this.tower.splashRadius > 0) {
        for (let e of game.enemies) {
          if (e !== target && !e.markedForDeletion) {
            let dist = Math.hypot(e.x - target.x, e.y - target.y);
            let edgeDist = dist - e.radius;
            if (edgeDist <= this.tower.splashRadius) {
              e.slowIntensity = this.tower.slowIntensity;
              e.slowDuration = this.tower.slowDuration;
            }
          }
        }
      }
    }

    // Spawn Chain Lightning if applicable
    if (this.tower && this.tower.lightningCount > 0 && game.spawnChainLightning) {
      game.spawnChainLightning(target.x, target.y, this.damage, this.tower, [target]);
    }
  }

  draw(ctx) {
    ctx.save();
    if (!reducedMotion()) {
      this.trail.forEach((p,i) => {
        const next = this.trail[i+1]; if (!next) return;
        ctx.globalAlpha = (1-i/6)*.55; ctx.strokeStyle = '#b79153'; ctx.lineWidth = Math.max(.6,2-i*.25);
        ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(next.x,next.y);ctx.stroke();
      });
    }
    ctx.globalAlpha = 1;ctx.translate(this.x,this.y);ctx.rotate(Math.atan2(this.vy,this.vx));
    const weight = Math.min(1.7,1 + this.damage/100);ctx.scale(weight,weight);
    ctx.strokeStyle = '#463b2b';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(-7,0);ctx.lineTo(3,0);ctx.stroke();
    ctx.strokeStyle = '#f3e7cd';ctx.lineWidth=1.5;ctx.stroke();
    ctx.fillStyle = '#39392f';ctx.beginPath();ctx.moveTo(7,0);ctx.lineTo(1,-2.5);ctx.lineTo(1,2.5);ctx.closePath();ctx.fill();
    ctx.strokeStyle = '#c0a276';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(-7,-3);ctx.lineTo(-4,0);ctx.lineTo(-7,3);ctx.stroke();
    ctx.restore();
  }
}
