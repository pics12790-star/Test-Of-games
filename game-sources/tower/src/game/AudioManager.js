export class AudioManager {
  constructor() {
    this.audioCtx = null;
    this.soundEnabled = true;
    this.buffers = new Map();
    this.activeSamples = new Set();
    this.lastSampleTime = new Map();
    this.musicPlaying = false;
    this.ambientSource = null;
    this.ambientGain = null;
    this.masterGain = null;
    this.noiseBuffer = null;

  }

  init() {
    if (this.audioCtx) {
      if (this.audioCtx.state === 'suspended') this.audioCtx.resume().catch(() => {});
      return;
    }
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (AudioContext) {
      this.audioCtx = new AudioContext();
      this.masterGain = this.audioCtx.createGain();
      this.masterGain.gain.value = 0.5;
      this.masterGain.connect(this.audioCtx.destination);
      this._precomputeNoise();
      this._loadSamples();
    }
  }

  _precomputeNoise() {
    const size = this.audioCtx.sampleRate * 0.1;
    this.noiseBuffer = this.audioCtx.createBuffer(1, size, this.audioCtx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < size; i++) data[i] = Math.random() * 2 - 1;
  }

  toggleSound() {
    this.soundEnabled = !this.soundEnabled;
    if (this.audioCtx) {
      this.audioCtx.resume().catch(() => {});
      this.masterGain.gain.cancelScheduledValues(this.audioCtx.currentTime);
      this.masterGain.gain.value = this.soundEnabled ? 0.5 : 0;
    }
    if (!this.soundEnabled) {
      for (const source of this.activeSamples) source.stop();
    }
    this._syncAmbient();
    return this.soundEnabled;
  }

  _loadSamples() {
    const base = import.meta.env.BASE_URL + 'audio/';
    this.samplesReady = Promise.all(Object.entries({
      arrow: 'arrow-impact.wav', upgrade: 'powerup-click.wav',
      denied: 'powerup-denied.wav', ambient: 'ambient-medieval.mp3'
    }).map(async ([name, file]) => {
      try {
        const response = await fetch(base + file);
        if (!response.ok) throw new Error('Audio HTTP ' + response.status);
        const buffer = await this.audioCtx.decodeAudioData(await response.arrayBuffer());
        if (name === 'ambient') {
          // Fade both edges so the repeated recording has no abrupt seam.
          const fade = Math.min(buffer.sampleRate, Math.floor(buffer.length / 2));
          for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
            const data = buffer.getChannelData(channel);
            for (let i = 0; i < fade; i++) {
              data[i] *= i / fade;
              data[data.length - 1 - i] *= i / fade;
            }
          }
        }
        this.buffers.set(name, buffer);
        if (name === 'ambient') this._syncAmbient();
      } catch (error) { console.warn('Could not load ' + file, error); }
    }));
  }

  playSample(name, volume, interval = 0) {
    if (!this.soundEnabled || !this.audioCtx || this.audioCtx.state !== 'running') return;
    const buffer = this.buffers.get(name);
    if (!buffer) return; // Never queue a delayed impact or purchase sound.
    const now = this.audioCtx.currentTime;
    if (now - (this.lastSampleTime.get(name) ?? -Infinity) < interval) return;
    if (this.activeSamples.size >= 12) return;
    this.lastSampleTime.set(name, now);
    const source = this.audioCtx.createBufferSource();
    const gain = this.audioCtx.createGain();
    source.buffer = buffer;
    gain.gain.value = volume;
    source.connect(gain); gain.connect(this.masterGain);
    this.activeSamples.add(source);
    source.onended = () => {
      this.activeSamples.delete(source); source.disconnect(); gain.disconnect();
    };
    source.start(now, name === 'arrow' ? 0.08 : 0);
  }

  setMusicPlaying(playing) {
    this.musicPlaying = playing;
    this._syncAmbient();
  }

  _syncAmbient() {
    if (!this.audioCtx) return;
    const enabled = this.soundEnabled && this.musicPlaying && !document.hidden;
    if (!enabled) {
      if (this.ambientSource) {
        this.ambientSource.stop(); this.ambientSource.disconnect();
        this.ambientGain.disconnect();
        this.ambientSource = this.ambientGain = null;
      }
      return;
    }
    const buffer = this.buffers.get('ambient');
    if (!buffer || this.ambientSource) return;
    const source = this.audioCtx.createBufferSource();
    const gain = this.audioCtx.createGain();
    source.buffer = buffer; source.loop = true;
    gain.gain.setValueAtTime(0, this.audioCtx.currentTime);
    gain.gain.linearRampToValueAtTime(0.16, this.audioCtx.currentTime + 2);
    source.connect(gain); gain.connect(this.masterGain);
    this.ambientSource = source; this.ambientGain = gain;
    source.start();
  }

  _createSimplePath(type, freq, duration, vol = 0.1) {
    const now = this.audioCtx.currentTime;
    const osc = this.audioCtx.createOscillator();
    const gain = this.audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration);
    osc.onended = () => {
      gain.disconnect();
      osc.disconnect();
    };
  }

  playExplosion() {
    if (!this.soundEnabled || !this.audioCtx) return;
    const now = this.audioCtx.currentTime;
    const source = this.audioCtx.createBufferSource();
    source.buffer = this.noiseBuffer;

    const filter = this.audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1000, now);
    filter.frequency.exponentialRampToValueAtTime(100, now + 0.1);

    const gain = this.audioCtx.createGain();
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    source.start();
    source.onended = () => {
      gain.disconnect();
      filter.disconnect();
      source.disconnect();
    };
  }

  playLevelUp() {
    if (!this.soundEnabled || !this.audioCtx) return;
    this._createSimplePath('square', 440, 0.15);
    setTimeout(() => this._createSimplePath('square', 523.25, 0.3), 150);
  }

  playGameOverMusic() {
    if (!this.soundEnabled || !this.audioCtx) return;
    const notes = [
      { f: 659.25, d: 0.2 }, { f: 523.25, d: 0.2 },
      { f: 440.00, d: 0.2 }, { f: 329.63, d: 0.6 }
    ];
    let offset = 0;
    notes.forEach(n => {
      setTimeout(() => this._createSimplePath('square', n.f, n.d), offset);
      offset += n.d * 1000;
    });
  }

  playMenuMusic() { this.setMusicPlaying(true); }
  stopMenuMusic() { this.setMusicPlaying(false); }

  playSound(type) {
    if (!this.soundEnabled || !this.audioCtx) return;
    
    switch (type) {
      case 'shoot':
        // Arrow recording plays on impact rather than launch.
        if (navigator.vibrate) navigator.vibrate(10);
        break;
      case 'arrowImpact':
        this.playSample('arrow', 0.25, 0.06);
        break;
      case 'upgrade':
        this.playSample('upgrade', 4, 0.05);
        break;
      case 'denied':
        this.playSample('denied', 0.4, 0.18);
        break;
      case 'hit':
        this._createSimplePath('sawtooth', 150, 0.1, 0.05);
        if (navigator.vibrate) navigator.vibrate(15);
        break;
      case 'bossDeath':
        this._createSimplePath('sawtooth', 100, 1, 0.1);
        if (navigator.vibrate) navigator.vibrate(200);
        break;
      case 'gameover':
        this._createSimplePath('sawtooth', 100, 1, 0.1);
        if (navigator.vibrate) navigator.vibrate(500);
        setTimeout(() => this.playGameOverMusic(), 1000);
        break;
      case 'lifeLost':
        this._createSimplePath('sawtooth', 80, 1.5, 0.15);
        if (navigator.vibrate) navigator.vibrate(800);
        break;
    }
  }
}
