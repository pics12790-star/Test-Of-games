import { loadEnemyArt, drawRosterEnemy } from './EnemyArt.js';
export { ENEMY_ART_ROLES, enemyArtSize, enemyHealthBarY, resolveEnemyArtRole } from './EnemyArt.js';
const tower = new Image();
const map = new Image();
const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
export function reducedMotion() { return motionPreference.matches; }
tower.src = new URL('../assets/keep-map.webp', import.meta.url).href;
map.src = new URL('../assets/conquest-map.webp', import.meta.url).href;
export async function loadArt() {
  await Promise.all([
    ...[tower, map].map(image => image.decode().catch(error => console.warn('Game art could not load', error))),
    loadEnemyArt()
  ]);
}

export function drawMapArt(ctx, game) {
  ctx.fillStyle = '#d6bc90';
  ctx.fillRect(0, 0, game.width, game.height);
  if (!map.complete || !map.naturalWidth) return;
  const scale = Math.max(game.width / map.naturalWidth, game.height / map.naturalHeight);
  const width = map.naturalWidth * scale, height = map.naturalHeight * scale;
  const x = (game.width - width) / 2, y = (game.height - height) / 2;
  ctx.drawImage(map, x, y, width, height);
  // Typeset region names stay crisp and separate from the illustrated map.
  if (game.width > 700) {
    ctx.save();
    ctx.fillStyle = '#51402f';
    ctx.textAlign = 'center';
    ctx.font = 'italic 13px Georgia, serif';
    for (const [text, px, py] of [['The Ashenwood', .18, .25], ['Greyfang Peaks', .79, .18], ['River Vey', .24, .65], ['Eastwatch', .88, .49]]) {
      const ly = y + height * py;
      if (ly > 110 && ly < game.height - 160) ctx.fillText(text, x + width * px, ly);
    }
    ctx.restore();
  }
}

export function keepSize() { return 154 * 1.1; }

export function drawTowerArt(ctx, entity) {
  if (!tower.complete || !tower.naturalWidth) return false;
  const size = keepSize();
  ctx.drawImage(tower, entity.x - size / 2, entity.y - size / 2, size, size);
  return true;
}

export function drawEnemyArt(ctx, entity) { return drawRosterEnemy(ctx, entity); }

export function drawMoat(ctx, entity, game) {
  const r = entity.moatRadius ?? entity.range;
  const width = Math.min(24, r * .15);
  const selected = game.selectedTower || entity.highlightRangeTimer > 0;
  ctx.save();
  ctx.translate(entity.x, entity.y);
  const ring = (radius, thickness, color) => {
    ctx.beginPath(); ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.lineWidth = thickness; ctx.strokeStyle = color; ctx.stroke();
  };
  // Earth cut, stone lining, then deep water. The outer water edge is Reach.
  ring(r - width / 2, width + 12, '#79684b');
  ring(r - width / 2, width + 7, '#b4a581');
  ring(r - width / 2, width + 2, '#414f49');
  const water = ctx.createLinearGradient(0, -r, 0, r);
  water.addColorStop(0, '#536e69'); water.addColorStop(.5, '#6e8980'); water.addColorStop(1, '#425f5c');
  ring(r - width / 2, width - 3, water);
  ring(r - width + 2, 2, '#314e4c');
  ring(r - 1, 1.4, '#afbc9a');
  // Small stone joints keep both banks tactile at every radius.
  const stones = Math.round(r / 3);
  ctx.lineWidth = 1; ctx.strokeStyle = '#6c624b';
  for (let i = 0; i < stones; i++) {
    const a = i * Math.PI * 2 / stones;
    for (const edge of [r + 2, r - width - 4]) {
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * edge, Math.sin(a) * edge);
      ctx.lineTo(Math.cos(a + .006) * (edge + 4), Math.sin(a + .006) * (edge + 4)); ctx.stroke();
    }
  }
  // Uneven dirt and reeds soften the cut bank into the engraved landscape.
  for (let i = 0; i < 32; i++) {
    const a = i * 2.399, distance = r + 6 + Math.sin(i * 7) * 3;
    const x = Math.cos(a) * distance, y = Math.sin(a) * distance;
    ctx.fillStyle = i % 3 ? '#7b765057' : '#c5b28a';
    ctx.beginPath(); ctx.ellipse(x, y, 2.4 + (i % 3), 1.3, a, 0, Math.PI * 2); ctx.fill();
    if (i % 3 === 0) {
      ctx.strokeStyle = '#6a7049'; ctx.lineWidth = .8;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 2, y - 5);
      ctx.moveTo(x, y); ctx.lineTo(x + 1, y - 7); ctx.stroke();
    }
  }
  // Broken highlights read as water without obscuring the parchment.
  const phase = reducedMotion() ? 0 : Math.floor(game.time / 500) * .015;
  ctx.lineWidth = 1; ctx.strokeStyle = '#c0c9aa88';
  for (let i = 0; i < 24; i++) {
    const a = i * 2.399 + phase;
    const ripple = r - 5 - ((i * 7) % Math.max(6, width - 8));
    ctx.beginPath(); ctx.arc(0, 0, ripple, a, a + .045 + (i % 3) * .015); ctx.stroke();
  }
  // A short timber crossing into the keep's island.
  ctx.fillStyle = '#574632'; ctx.fillRect(-10, r - width - 9, 20, width + 18);
  ctx.fillStyle = '#b39566'; ctx.fillRect(-8, r - width - 9, 16, width + 18);
  ctx.strokeStyle = '#695237'; ctx.lineWidth = 1;
  for (let y = r - width - 7; y < r + 8; y += 4) {
    ctx.beginPath(); ctx.moveTo(-8, y); ctx.lineTo(8, y); ctx.stroke();
  }
  if (selected) {
    ring(r + 8, 1, '#76513299');
    ctx.fillStyle = '#493b2b'; ctx.font = '11px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText('Reach · ' + Math.round(entity.range), 0, r + 26);
  }
  ctx.restore();
}
