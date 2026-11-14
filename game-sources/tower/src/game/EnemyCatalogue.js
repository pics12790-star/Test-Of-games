import { drawEnemyPortrait } from './EnemyArt.js';

export const ENEMY_CATALOGUE = Object.freeze([
  { role: 'skitter', name: 'Bone skitter', kind: 'Swarm',
    habit: 'A small crawler that approaches in groups.', tip: 'Fire rate and Chain help thin the swarm.' },
  { role: 'soldier', name: 'Ashen soldier', kind: 'Infantry',
    habit: 'A steady marcher with a bone mask and short sword.', tip: 'Power helps finish each soldier in fewer shots.' },
  { role: 'hound', name: 'War hound', kind: 'Runner',
    habit: 'A fast attacker that gives you little time once it reaches the moat.', tip: 'Reach buys time. Fire rate and Frost help hold it back.' },
  { role: 'carrier', name: 'Reliquary carrier', kind: 'Splitter',
    habit: 'Defeating its coffin-laden body releases two soldiers.', tip: 'Chain and extra Reach help catch the pair before they reach the keep.' },
  { role: 'berserker', name: 'Ashen berserker', kind: 'Enrager',
    habit: 'Speeds up when its health falls below half.', tip: 'Power shortens its final rush; Frost slows the approach.' },
  { role: 'shieldbearer', name: 'Shield bearer', kind: 'Heavy family',
    habit: 'Large armoured variants reinforce the Warden from the flanks.', tip: 'Use Power for sustained damage and Reach for more firing time.' },
  { role: 'warden', name: 'The Iron Warden', kind: 'Final boss',
    habit: 'Can be attacked from entry. Hits briefly halve its pace. At 35% health, impacts no longer slow its advance. Its armour cracks at half health.',
    tip: 'Watch the 1.5-second flank warnings. Power and Fire rate handle separated escorts; Chain helps when enemies bunch up. Retries restart at the boss checkpoint.' }
]);

export class EnemyCatalogue {
  constructor(game) {
    this.game = game;
    this.dialog = document.getElementById('enemy-catalogue');
    this.resumeOnClose = false;
    const list = document.getElementById('enemy-index');
    for (const entry of ENEMY_CATALOGUE) {
      const item = document.createElement('li');
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 144; canvas.setAttribute('aria-hidden', 'true');
      drawEnemyPortrait(canvas.getContext('2d'), entry.role);
      const copy = document.createElement('div');
      const heading = document.createElement('h3'); heading.textContent = entry.name;
      const kind = document.createElement('span'); kind.className = 'enemy-kind'; kind.textContent = entry.kind;
      const habit = document.createElement('p'); habit.textContent = entry.habit;
      const tip = document.createElement('p'); tip.className = 'enemy-tip'; tip.textContent = entry.tip;
      heading.append(kind); copy.append(heading, habit, tip); item.append(canvas, copy); list.append(item);
    }
    document.getElementById('catalogue-close').addEventListener('click', () => this.dialog.close());
    this.dialog.addEventListener('close', () => {
      if (this.resumeOnClose && this.game.state === 'PAUSED' && !document.getElementById('briefing').open) {
        this.game.updateState('PLAYING');
      } else this.game.updateState(this.game.state, { force: true });
      this.resumeOnClose = false;
    });
  }
  open() {
    if (this.dialog.open) return;
    this.resumeOnClose = this.game.state === 'PLAYING';
    this.dialog.showModal();
    this.game.updateState(this.resumeOnClose ? 'PAUSED' : this.game.state, { force: true });
  }
}
