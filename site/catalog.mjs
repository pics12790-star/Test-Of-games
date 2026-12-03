export const GAMES = Object.freeze([
  { id:'racing', name:'Kart Rush Apex', genre:'Racing', path:'games/racing/index.html' },
  { id:'tower', name:'The Tower', genre:'Strategy', path:'games/tower/index.html' },
  { id:'stomper', name:'Cellar Stray', genre:'Platformer', path:'games/stomper/index.html' },
  { id:'kitchen', name:'Kitchen Chaos', genre:'Cooking', path:'games/kitchen/index.html' },
  { id:'fps', name:'Pool Deathmatch', genre:'FPS', path:'games/fps/index.html' },
  { id:'puzzle', name:'Circuit Link', genre:'Puzzle', path:'games/puzzle/index.html' },
].map(Object.freeze));
export const OUTCOME_LABELS = Object.freeze({ win:'Win', loss:'Loss', draw:'Draw', completed:'Complete', skipped:'Skipped', partial:'Ended early' });
export const STORAGE_KEY = 'gamer-profile:five-game-run:v1';
