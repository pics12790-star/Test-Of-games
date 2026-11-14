import { drawEnemyArt, enemyArtSize, reducedMotion } from './Art.js';

export class ImpactEffect {
  constructor(x, y, kind = 'hit', power = 1) {
    Object.assign(this, { x, y, kind, power, age: 0, duration: kind === 'frost' ? .48 : .22 });
  }
  update(dt) { this.age += dt; this.markedForDeletion = this.age >= this.duration; }
  draw(ctx) {
    const t = this.age / this.duration, frost = this.kind === 'frost';
    ctx.save(); ctx.translate(this.x, this.y); ctx.globalAlpha = 1 - t;
    const radius = reducedMotion() ? 6 : (frost ? 7 + t * 24 : 3 + t * 12);
    ctx.fillStyle = frost ? '#e1ece0' : '#f5e6c4';
    ctx.beginPath(); ctx.arc(0, 0, Math.max(.1, 4 * (1 - t)), 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < (frost ? 9 : 6); i++) {
      const a = i * 2.399; ctx.save(); ctx.rotate(a); ctx.translate(radius, 0);
      ctx.fillStyle = frost ? (i % 2 ? '#acc5bd' : '#e1ece0') : (i % 2 ? '#473e30' : '#ba9257');
      if (frost) { ctx.beginPath(); ctx.moveTo(5,0); ctx.lineTo(-2,-2); ctx.lineTo(-5,0); ctx.lineTo(-2,2); ctx.closePath(); ctx.fill(); }
      else ctx.fillRect(-2, -1, 4 + Math.min(3, this.power / 20), 1.5);
      ctx.restore();
    }
    ctx.restore();
  }
}

export function drawFrost(ctx, enemy) {
  const size = enemyArtSize(enemy), fade = Math.min(1, enemy.slowDuration);
  ctx.save(); ctx.translate(enemy.x, enemy.y + size * .28); ctx.globalAlpha = fade * .8;
  ctx.strokeStyle = '#e1e8d6'; ctx.lineWidth = 1.2;
  // Cracked ice underfoot and a faint wake of cold mist.
  for (let i = 0; i < 5; i++) {
    const a = i * 2.399, x = Math.cos(a) * size * .24, y = Math.sin(a) * size * .07;
    ctx.beginPath(); ctx.moveTo(x-4,y+2); ctx.lineTo(x,y-5-i%3); ctx.lineTo(x+3,y+2); ctx.stroke();
  }
  ctx.fillStyle = '#b9d0c477';
  for (let i = 0; i < 3; i++) {
    ctx.beginPath(); ctx.ellipse(-enemy.vx * .07 * i + Math.sin(enemy.animationTime * 2 + i) * 2,
      -enemy.vy * .07 * i, size * (.2 + i * .05), 3 + i, 0, 0, Math.PI*2); ctx.fill();
  }
  ctx.restore();
}

export class DeathEffect {
  constructor(enemy) {
    this.enemy = Object.assign(Object.create(Object.getPrototypeOf(enemy)), enemy);
    this.x = enemy.x; this.y = enemy.y; this.age = 0;
    this.duration = enemy.isBoss ? 1.65 : .68;
    this.fragments = Array.from({length:enemy.isBoss ? 22 : 9}, (_,i) => ({a:i*2.399, v:12+(i*17)%35}));
  }
  update(dt) { this.age += dt; this.markedForDeletion = this.age >= this.duration; }
  draw(ctx) {
    const t = Math.min(1, this.age / this.duration), boss = this.enemy.isBoss;
    const size = enemyArtSize(this.enemy), still = reducedMotion();
    ctx.save(); ctx.translate(this.x, this.y);
    // Three deliberate poses: recoil, buckle, collapse. Dust continues afterward.
    if (t < .73) {
      const pose = t < .12 ? 0 : t < .32 ? 1 : 2;
      ctx.save(); ctx.globalAlpha = Math.max(0, 1 - Math.max(0,t-.32)/.41);
      if (!still) { ctx.translate(0, [0,size*.12,size*.29][pose]); ctx.rotate([-.10,.17,.38][pose] * (this.enemy.vx > 0 ? -1 : 1)); ctx.scale(1 + pose*.04, [1,.82,.48][pose]); }
      this.enemy.x = this.enemy.y = 0; this.enemy.hitTimer = t < .1 ? .1 : 0;
      drawEnemyArt(ctx, this.enemy);
      if (boss) {
        ctx.strokeStyle = '#e8d7ae'; ctx.lineWidth = 1.4; ctx.beginPath();
        ctx.moveTo(-12,-25);ctx.lineTo(2,-10);ctx.lineTo(-4,1);ctx.lineTo(15,20);ctx.stroke();
        ctx.globalAlpha *= 1-t/.73; ctx.fillStyle = '#9d3c2c'; ctx.beginPath(); ctx.ellipse(0,12,8,12,0,0,Math.PI*2);ctx.fill();
      }
      ctx.restore();
    }
    ctx.globalAlpha = Math.sin(Math.PI*t) * .45; ctx.fillStyle = '#4c463a';
    for (const [i,p] of this.fragments.entries()) {
      const travel = still ? 8 : p.v * t * (boss ? 1.8 : 1);
      const x = Math.cos(p.a)*travel, y = size*.3 + Math.sin(p.a)*travel*.35 - Math.sin(t*Math.PI)*8;
      ctx.beginPath();ctx.ellipse(x,y,3+t*(boss?13:6),2+t*3,0,0,Math.PI*2);ctx.fill();
      ctx.save(); ctx.translate(x,y - Math.sin(Math.PI*t)*p.v*.3); ctx.rotate(still?0:p.a+t*3);
      ctx.fillStyle = i%3 ? '#484133' : '#c5b48f'; ctx.fillRect(-2,-1,boss?6:3,2);ctx.restore();
    }
    ctx.restore();
  }
}
