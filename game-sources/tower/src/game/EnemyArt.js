// Seven Ashen Host families. Stable role IDs survive production minification.
const sources = {
  skitter: new URL('../assets/ashen-skitter-walk-v1.webp', import.meta.url).href,
  soldier: new URL('../assets/ashen-soldier-walk-v1.webp', import.meta.url).href,
  hound: new URL('../assets/ashen-hound-walk-v1.webp', import.meta.url).href,
  carrier: new URL('../assets/ashen-carrier-walk-v1.webp', import.meta.url).href,
  berserker: new URL('../assets/ashen-berserker-walk-v1.webp', import.meta.url).href,
  shieldbearer: new URL('../assets/ashen-shieldbearer-walk-v1.webp', import.meta.url).href,
  warden: new URL('../assets/ashen-warden-walk-v1.webp', import.meta.url).href
};
export const ENEMY_ART_ROLES = Object.freeze(Object.keys(sources));
const frames = new Map();
const cadence = { skitter: 10, soldier: 7, hound: 10, carrier: 5, berserker: 8, shieldbearer: 5, warden: 4 };
const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
let loading;

export function resolveEnemyArtRole(entity) {
  if (entity.isBoss) return 'warden';
  if (Object.hasOwn(sources, entity.artRole)) return entity.artRole;
  // Older numeric variants inherit a family without relying on class names.
  if (entity.shape === 'hexagon' || entity.radius >= 24) return 'shieldbearer';
  if (entity.speed >= 80) return 'hound';
  if (entity.shape === 'star') return 'berserker';
  if (entity.shape === 'diamond') return 'carrier';
  if (entity.radius <= 10) return 'skitter';
  return 'soldier';
}

export function enemyArtSize(entity) {
  // Previous collection scale (1.1) plus the requested additional five percent.
  const base = entity.isBoss ? 164 : Math.max(54, Math.min(112, entity.radius * 4.5));
  return base * 1.1 * 1.05;
}

function prepareFrames(sheet) {
  const cellWidth = Math.floor(sheet.naturalWidth / 4);
  const cellHeight = Math.floor(sheet.naturalHeight / 2);
  const scratch = document.createElement('canvas');
  scratch.width = sheet.naturalWidth; scratch.height = sheet.naturalHeight;
  const context = scratch.getContext('2d', { willReadFrequently: true });
  context.drawImage(sheet, 0, 0);
  const pixels = context.getImageData(0, 0, scratch.width, scratch.height).data;
  let left = cellWidth, top = cellHeight, right = 0, bottom = 0;
  const bounds = Array.from({ length: 8 }, () => ({ top: cellHeight, bottom: 0 }));
  for (let index = 0; index < 8; index++) {
    const sx = (index % 4) * cellWidth, sy = Math.floor(index / 4) * cellHeight;
    for (let y = 0; y < cellHeight; y++) for (let x = 0; x < cellWidth; x++) {
      if (pixels[((sy + y) * scratch.width + sx + x) * 4 + 3] < 24) continue;
      bounds[index].top = Math.min(bounds[index].top, y);
      bounds[index].bottom = Math.max(bounds[index].bottom, y);
      left = Math.min(left, x); right = Math.max(right, x);
      top = Math.min(top, y); bottom = Math.max(bottom, y);
    }
    if (bounds[index].bottom <= bounds[index].top) throw Error('Empty enemy animation cell ' + index);
  }
  left = Math.max(0, left - 2); top = Math.max(0, top - 2);
  const width = Math.min(cellWidth - left, right - left + 3);
  const height = Math.min(cellHeight - top, bottom - top + 3);
  const scale = 256 / Math.max(width, height);
  return bounds.map((bound, index) => {
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * scale); canvas.height = Math.round(height * scale);
    const ctx = canvas.getContext('2d'); ctx.imageSmoothingQuality = 'high';
    // Every pose retains the same scale and meets the same ground baseline.
    ctx.drawImage(sheet, (index % 4) * cellWidth + left, Math.floor(index / 4) * cellHeight + top,
      width, height, 0, (bottom - bound.bottom) * scale, canvas.width, canvas.height);
    return { canvas, contentHeight: (bound.bottom - bound.top + 1) * scale };
  });
}

export function loadEnemyArt() {
  if (!loading) loading = Promise.all(Object.entries(sources).map(async ([role, url]) => {
    const sheet = new Image(); sheet.src = url;
    try { await sheet.decode(); frames.set(role, prepareFrames(sheet)); }
    catch (error) { console.warn('Enemy art could not load: ' + role, error); }
  }));
  return loading;
}

function currentFrame(entity) {
  const role = resolveEnemyArtRole(entity), animation = frames.get(role);
  if (!animation) return null;
  const frame = motionPreference.matches ? 0 : Math.floor((entity.animationTime || 0) * cadence[role] * (entity.hitSlowed ? .5 : 1)) % 4;
  return animation[((entity.vy || entity.facingY || 0) < 0 ? 4 : 0) + frame];
}

export function enemyHealthBarY(entity) {
  const frame = currentFrame(entity);
  if (!frame) return entity.y - enemyArtSize(entity) / 2 - 8;
  const scale = enemyArtSize(entity) / Math.max(frame.canvas.width, frame.canvas.height);
  return entity.y + (frame.canvas.height / 2 - frame.contentHeight) * scale - 8;
}

export function drawRosterEnemy(ctx, entity) {
  const frame = currentFrame(entity);
  if (!frame) return false;
  const image = frame.canvas;
  const scale = enemyArtSize(entity) / Math.max(image.width, image.height);
  const width = image.width * scale, height = image.height * scale;
  ctx.save(); ctx.translate(entity.x, entity.y);
  ctx.fillStyle = '#211f2390';
  ctx.beginPath(); ctx.ellipse(0, height * .43, width * .31, Math.max(1.5, height * .065), 0, 0, Math.PI * 2); ctx.fill();
  if (entity.summonWarning) {
    ctx.strokeStyle = '#b74838'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, height * .43, width * .43, Math.max(4, height * .1), 0, 0, Math.PI * 2); ctx.stroke();
  }
  if ((entity.vx || entity.facingX || 0) < 0) ctx.scale(-1, 1);
  if (entity.hitTimer > 0) ctx.filter = 'brightness(1.65)';
  else if (entity.enraged) ctx.filter = 'saturate(1.35) brightness(1.1)';
  ctx.drawImage(image, -width / 2, -height / 2, width, height);
  if (entity.isBoss && entity.phase === 2) {
    ctx.strokeStyle = '#ddcbb2'; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(-width * .1, -height * .2); ctx.lineTo(-width * .02, -height * .1);
    ctx.lineTo(-width * .07, -height * .02); ctx.lineTo(width * .02, height * .05); ctx.stroke();
  }
  ctx.restore();
  return true;
}

export function drawEnemyPortrait(ctx, role) {
  const frame = frames.get(role)?.[0];
  if (!frame) return false;
  const image = frame.canvas, padding = 8;
  const scale = Math.min((ctx.canvas.width - padding * 2) / image.width, (ctx.canvas.height - padding * 2) / image.height);
  const width = image.width * scale, height = image.height * scale;
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.drawImage(image, (ctx.canvas.width - width) / 2, (ctx.canvas.height - height) / 2, width, height);
  return true;
}
