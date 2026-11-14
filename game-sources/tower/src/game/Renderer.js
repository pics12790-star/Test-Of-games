import { GAME_STATES } from './Game.js';
import { drawMapArt } from './Art.js';

export class Renderer {
  constructor(game, ctx) { this.game = game; this.ctx = ctx; }
  draw() {
    const game = this.game, ctx = this.ctx;
    const view = game.view;
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.clearRect(0, 0, view.width, view.height);
    // The full-window map is decorative; only the fitted battlefield simulates.
    drawMapArt(ctx, view);
    this.drawFlashes();
    ctx.save();
    ctx.translate(view.x, view.y);
    ctx.scale(view.scale, view.scale);
    ctx.beginPath();
    ctx.rect(0, 0, game.width, game.height);
    ctx.clip();
    game.tower.drawBackground(ctx, game);
    for (const enemy of game.enemies) if (enemy.isBoss) enemy.drawReinforcementWarnings?.(ctx, game);
    [...game.deathEffects, ...game.enemies, game.tower].sort((a, b) => a.y - b.y).forEach(entity => {
      if (entity === game.tower) entity.drawForeground(ctx, game);
      else entity.draw(ctx);
    });
    game.projectiles.forEach(p => p.draw(ctx));
    game.lightningEffects.forEach(effect => effect.draw(ctx));
    game.splashEffects.forEach(effect => effect.draw(ctx));
    game.impactEffects.forEach(effect => effect.draw(ctx));
    game.shockwaves.forEach(effect => effect.draw(ctx));
    game.textEffects.forEach(effect => effect.draw(ctx));
    ctx.restore();
    if (game.state === GAME_STATES.LIFE_LOST) {
      ctx.fillStyle = 'rgba(110, 32, 26, 0.12)';
      ctx.fillRect(0, 0, view.width, view.height);
    }
    game.uiManager.updateHUD();
  }
  drawFlashes() {
    this.game.flashes.forEach(flash => {
      this.ctx.globalAlpha = (flash.life / flash.maxLife) * 0.07;
      this.ctx.fillStyle = flash.color;
      this.ctx.fillRect(0, 0, this.game.view.width, this.game.view.height);
    });
    this.ctx.globalAlpha = 1;
  }
}

