import * as THREE from 'three';

export function roundBotDifficulty(round, allied) {
  return allied ? 'hard' : ['normal', 'hard', 'expert'][Math.min(2, Math.max(0, (round | 0) - 1))];
}

// Small, infrequent decisions on the existing navigation mesh; perception stays in Game.
export function botTuning(difficulty) {
  if (difficulty === 'expert') return { aim: .42, focus: .55, pause: .50, dodge: .95, attackers: 4 };
  if (difficulty === 'hard' || difficulty === 'insane') return { aim: .62, focus: .72, pause: .72, dodge: .85, attackers: 3 };
  if (difficulty === 'easy') return { aim: 1, focus: 1, pause: 1, dodge: .3, attackers: 2 };
  return { aim: .84, focus: .9, pause: .9, dodge: .6, attackers: 2 };
}

export function combatTactic(game, bot, target, distance) {
  const now = game.time;
  const reloading = now < (bot.reloadUntil || 0);
  const threatened = bot.hp < 50 && now - (bot._hurtAt ?? -99) < 4;
  const sniper = bot.weapon === 'awp';
  const needsCover = reloading || threatened;
  if (bot._tacticTarget !== target || bot._takingCover !== needsCover) {
    bot._tacticTarget = target; bot._takingCover = needsCover;
    bot._tacticGoal = null; bot._tacticAt = 0;
  }
  if (now >= (bot._tacticAt || 0)) {
    bot._tacticAt = now + 1.6 + Math.random() * .6;
    bot._tacticGoal = null;
    // Hidden targets retain only the existing short memory; never hunt through walls.
    if (needsCover || (sniper && !bot._losLost && (distance < 20 || distance > 38))) {
      const eye = target.isPlayer ? game.camera.position : game._botEye(target);
      const candidates = game.world.waypoints.nodes
        .map(n => ({ n, d: Math.hypot(n.x - bot.pos.x, n.z - bot.pos.z) }))
        .filter(c => c.d > .8 && c.d < 6.8 && game.world.groundHeightAt(c.n.x, c.n.z) >= -.1)
        .sort((a, b) => a.d - b.d).slice(0, 14);
      let best = Infinity;
      for (const { n, d } of candidates) {
        if (!game._walkReach(bot, n, .65)) continue;
        const pos = new THREE.Vector3(n.x, game.world.groundHeightAt(n.x, n.z), n.z);
        const visible = game._losClear(pos.clone().add(new THREE.Vector3(0, 1.5, 0)), eye);
        const range = Math.hypot(pos.x - target.pos.x, pos.z - target.pos.z);
        if (needsCover ? visible : (!visible || range < 20)) continue;
        // Avoid teammates and prefer a nearby sheltered spot / useful long firing lane.
        const crowded = game.bots.some(b => b !== bot && b.alive && b.team === bot.team && b.pos.distanceTo(pos) < 1.4);
        const score = d + (crowded ? 6 : 0) + (needsCover ? 0 : Math.abs(range - 28) * .7);
        if (score < best) { best = score; bot._tacticGoal = pos; }
      }
    }
  }
  bot._tactic = needsCover ? 'cover' : sniper ? 'sniper' : 'combat';
  return bot._tacticGoal;
}
