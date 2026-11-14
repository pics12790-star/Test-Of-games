import './index.css';
import { TowerMetrics } from './game/TowerMetrics.js';
import { Game } from './game/Game.js';
import { loadArt } from './game/Art.js';

async function boot() {
  await loadArt();
  const game = new Game(document.getElementById('gameCanvas'));
  game.metrics = new TowerMetrics(game);
  if(new URLSearchParams(location.search).get('qa')==='1')window.__collectionTower=game;
  // Future menus can use the game instance without loading auth or leaderboard services.
  document.dispatchEvent(new CustomEvent('tower:ready', { detail: game }));
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
else boot();

