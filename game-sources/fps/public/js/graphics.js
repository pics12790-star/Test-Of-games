// Presentation budgets only: no bot, combat, movement or match-timer changes.
export const GRAPHICS_MODES = ['auto', 'low', 'med', 'high'];
export const GRAPHICS_STORAGE_KEY = 'fps-graphics-mode:v1';
export function normalizeGraphicsMode(value) {
  return GRAPHICS_MODES.includes(value) ? value : 'auto';
}
export function graphicsProfile(mode, devicePixelRatio = 1) {
  mode = normalizeGraphicsMode(mode);
  return {
    quality: mode === 'auto' ? 'med' : mode,
    pixelRatio: mode === 'low' ? 0.75 : mode === 'high' ? Math.min(Math.max(1, devicePixelRatio || 1), 2) : 1,
    shadows: mode !== 'low',
    antialias: mode !== 'low',
  };
}
export class AdaptiveGraphics {
  constructor(mode, devicePixelRatio = 1) {
    this.mode = normalizeGraphicsMode(mode);
    this.profile = graphicsProfile(this.mode, devicePixelRatio);
    this.step = 0;
    this.warmup = 4;
    this.resetWindow();
  }
  resetWindow() { this.frames = []; this.elapsed = 0; }
  observe(seconds, active) {
    // Ignore tab suspension, pauses, loading and single long stalls.
    if (!active || !Number.isFinite(seconds) || seconds <= 0) {
      this.resetWindow(); return null;
    }
    // A run of very slow active frames must still adapt. Cap their contribution;
    // the window median prevents a single long stall from forcing a downgrade.
    seconds = Math.min(seconds, 1);
    if (this.mode !== 'auto' || this.step >= 3) return null;
    if (this.warmup > 0) { this.warmup -= seconds; return null; }
    this.frames.push(seconds); this.elapsed += seconds;
    if (this.elapsed < 3 || this.frames.length < 10) return null;
    const sorted = this.frames.slice().sort((a,b) => a-b);
    const median = sorted[Math.floor(sorted.length / 2)];
    this.resetWindow();
    if (median < 1 / 42) return null;
    this.step++;
    this.profile = { ...this.profile, pixelRatio: [1, 0.85, 0.7, 0.6][this.step], shadows: this.step < 2 };
    this.warmup = 2;
    return { ...this.profile };
  }
}
