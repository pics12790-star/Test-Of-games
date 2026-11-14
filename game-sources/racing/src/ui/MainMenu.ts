import type { CharacterDef, Difficulty, InputState, RaceSettings, TrackDefinition } from '../core/types';
import { events } from '../core/events';
import { GAME_TITLE } from '../core/constants';
import { button, cssHex, el } from './dom';

// Keep the existing Game state API; all menu entry points share this one screen.
export type MenuPanel = 'title' | 'characterSelect' | 'trackSelect';
const CLASSES = [
  { id: 'zippy', name: 'Agile', text: 'Quick starts. Nimble corners.' },
  { id: 'max', name: 'Balanced', text: 'Steady speed. All-round control.' },
  { id: 'bram', name: 'Heavy', text: 'Higher top speed. Stronger bumps.' },
];
const DIFFICULTIES: Difficulty[] = ['easy', 'normal', 'hard'];
const DIFFICULTY_TEXT = ['Relaxed opponents. Room to learn.', 'A balanced race against five rivals.', 'Faster rivals. Less room for mistakes.'];

export class MainMenu {
  onStart: ((settings: RaceSettings) => void) | null = null;
  onHighlight: ((id: string) => void) | null = null;
  onPanelChange: ((panel: MenuPanel) => void) | null = null;
  private rootNode: HTMLElement;
  private visible = false;
  private classIndex = 1;
  private difficultyIndex = 1;
  private row = 0;
  private classButtons: HTMLButtonElement[] = [];
  private difficultyButtons: HTMLButtonElement[] = [];
  private description: HTMLElement;
  private startButton: HTMLButtonElement;

  constructor(root: HTMLElement, private characters: readonly CharacterDef[], private tracks: readonly TrackDefinition[]) {
    this.rootNode = el('div', 'screen menu hidden', undefined, root);
    const panel = el('section', 'race-setup active', undefined, this.rootNode);
    const content = el('div', 'setup-content', undefined, panel);
    el('h1', 'setup-title', GAME_TITLE, content);
    const track = tracks[0];
    el('p', 'setup-meta', '6 karts · ' + track.laps + ' laps', content);
    const classGroup = el('fieldset', 'setup-field', undefined, content);
    el('legend', '', 'Kart class', classGroup);
    const classRow = el('div', 'setup-classes', undefined, classGroup);
    CLASSES.forEach((choice, i) => {
      const c = characters.find(c => c.id === choice.id)!;
      const b = el('button', 'class-choice', undefined, classRow); b.type = 'button';
      b.dataset.class = choice.name.toLowerCase(); b.style.setProperty('--kart-color', cssHex(c.color));
      el('span', 'class-color', '', b); el('strong', '', choice.name, b); el('span', 'class-description', choice.text, b);
      b.addEventListener('click', () => { this.row = 0; this.setClass(i, true); });
      this.classButtons.push(b);
    });
    const diffGroup = el('fieldset', 'setup-field', undefined, content);
    el('legend', '', 'Difficulty', diffGroup);
    const diffRow = el('div', 'setup-difficulties', undefined, diffGroup);
    ['Easy', 'Medium', 'Hard'].forEach((label,i) => {
      const b = el('button', 'difficulty-choice', label, diffRow); b.type = 'button'; b.dataset.difficulty = DIFFICULTIES[i];
      b.addEventListener('click', () => { this.row = 1; this.setDifficulty(i, true); }); this.difficultyButtons.push(b);
    });
    this.description = el('p', 'setup-difficulty-description', '', diffGroup);
    this.startButton = button('START RACE →', 'primary setup-start', () => this.start()); content.appendChild(this.startButton);
    this.refresh();
  }
  get currentPanel(): MenuPanel { return 'title'; }
  get highlightedCharacter(): CharacterDef { return this.characters.find(c => c.id === CLASSES[this.classIndex].id)!; }
  show(_panel: MenuPanel = 'title'): void {
    this.visible = true; this.rootNode.classList.remove('hidden'); this.row = 0;
    this.onHighlight?.(this.highlightedCharacter.id); this.refresh();
  }
  hide(): void { this.visible = false; this.rootNode.classList.add('hidden'); }
  dispose(): void { this.rootNode.remove(); }
  handleInput(input: InputState): void {
    if (!this.visible) return;
    if (input.menuDown || input.menuUp) { this.row = (this.row + (input.menuDown ? 1 : 2)) % 3; this.refresh(); }
    if (input.menuLeft || input.menuRight) {
      const dir = input.menuRight ? 1 : -1;
      if (this.row === 0) this.setClass((this.classIndex + dir + 3) % 3, true);
      if (this.row === 1) this.setDifficulty((this.difficultyIndex + dir + 3) % 3, true);
    }
    if (input.confirm) this.start();
  }
  private setClass(index: number, sound = false): void {
    this.classIndex = index; this.onHighlight?.(this.highlightedCharacter.id); this.refresh();
    if (sound) events.emit('ui:move', {});
  }
  private setDifficulty(index: number, sound = false): void {
    this.difficultyIndex = index; this.refresh(); if (sound) events.emit('ui:move', {});
  }
  private refresh(): void {
    this.classButtons.forEach((b,i) => { b.classList.toggle('selected', i === this.classIndex); b.classList.toggle('focused', this.row === 0 && i === this.classIndex); b.setAttribute('aria-pressed', String(i === this.classIndex)); });
    this.difficultyButtons.forEach((b,i) => { b.classList.toggle('selected', i === this.difficultyIndex); b.classList.toggle('focused', this.row === 1 && i === this.difficultyIndex); b.setAttribute('aria-pressed', String(i === this.difficultyIndex)); });
    this.description.textContent = DIFFICULTY_TEXT[this.difficultyIndex]; this.startButton.classList.toggle('focused', this.row === 2);
  }
  private start(): void {
    if (!this.visible) return;
    events.emit('ui:select', {});
    this.onStart?.({ characterId: this.highlightedCharacter.id, trackId: this.tracks[0].id, difficulty: DIFFICULTIES[this.difficultyIndex], laps: this.tracks[0].laps });
  }
}
