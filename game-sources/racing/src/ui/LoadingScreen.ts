import type { TrackDefinition } from '../core/types';
import { clamp01 } from '../core/math';
import { el } from './dom';

export class LoadingScreen {
  private readonly rootNode: HTMLElement;
  private readonly bar: HTMLElement;
  private readonly track: HTMLElement;
  constructor(root: HTMLElement) {
    this.rootNode = el('div', 'screen loading loading-minimal hidden', undefined, root);
    const panel = el('div', 'loading-panel', undefined, this.rootNode);
    el('p', 'loading-label', 'Loading race…', panel);
    this.track = el('div', 'loading-track', undefined, panel);
    this.track.setAttribute('role', 'progressbar');
    this.track.setAttribute('aria-label', 'Race loading');
    this.track.setAttribute('aria-valuemin', '0'); this.track.setAttribute('aria-valuemax', '100');
    this.bar = el('div', 'loading-bar', undefined, this.track);
    this.setProgress(0);
  }
  show(_def: TrackDefinition): void { this.setProgress(0); this.rootNode.classList.remove('hidden'); }
  hide(): void { this.rootNode.classList.add('hidden'); }
  setProgress(value: number): void {
    const p = clamp01(value); this.bar.style.transform = `scaleX(${p.toFixed(3)})`;
    this.track.setAttribute('aria-valuenow', String(Math.round(p * 100)));
  }
  update(_dt: number): void {}
  dispose(): void { this.rootNode.remove(); }
}
