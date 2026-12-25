import type { WeatherMode } from '../types';

/**
 * Pure Web Audio API procedural soundscape:
 * - Soft rain noise bed + occasional water drop plinks
 * - Gentle sunlit breeze + occasional pentatonic glass wind chimes
 * - Warm interactive SFX for dew harvest, watering, cat purring, and repotting
 * Muted by default until the user toggles audio on.
 */
export class GardenSoundscape {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private breezeGain: GainNode | null = null;
  private enabled = false;
  private weather: WeatherMode = 'sunny';
  private chimeTimer: number | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.0001;
      this.masterGain.connect(this.ctx.destination);
      this.setupAmbientBeds();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private setupAmbientBeds(): void {
    if (!this.ctx || !this.masterGain) return;
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * 3;
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);

    // Pink-ish noise for warm rain & breeze beds
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.018) * 0.55;
    }

    // Rain bed (soft bandpass)
    const rainSrc = this.ctx.createBufferSource();
    rainSrc.buffer = buffer;
    rainSrc.loop = true;
    const rainFilter = this.ctx.createBiquadFilter();
    rainFilter.type = 'bandpass';
    rainFilter.frequency.value = 1150;
    rainFilter.Q.value = 0.65;
    this.rainGain = this.ctx.createGain();
    this.rainGain.gain.value = 0.0001;
    rainSrc.connect(rainFilter);
    rainFilter.connect(this.rainGain);
    this.rainGain.connect(this.masterGain);
    rainSrc.start();

    // Breeze bed (warm lowpass)
    const breezeSrc = this.ctx.createBufferSource();
    breezeSrc.buffer = buffer;
    breezeSrc.loop = true;
    const breezeFilter = this.ctx.createBiquadFilter();
    breezeFilter.type = 'lowpass';
    breezeFilter.frequency.value = 420;
    this.breezeGain = this.ctx.createGain();
    this.breezeGain.gain.value = 0.0001;
    breezeSrc.connect(breezeFilter);
    breezeFilter.connect(this.breezeGain);
    this.breezeGain.connect(this.masterGain);
    breezeSrc.start();
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (enabled) {
      const ctx = this.ensureContext();
      if (!ctx || !this.masterGain) return;
      const now = ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0.32, now, 0.35);
      this.applyWeatherLevels();
      this.startChimeScheduler();
    } else {
      if (this.ctx && this.masterGain) {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(0.0001, now, 0.25);
      }
      if (this.chimeTimer !== null) {
        window.clearInterval(this.chimeTimer);
        this.chimeTimer = null;
      }
    }
  }

  setWeather(weather: WeatherMode): void {
    this.weather = weather;
    if (this.enabled) this.applyWeatherLevels();
  }

  private applyWeatherLevels(): void {
    if (!this.ctx || !this.rainGain || !this.breezeGain) return;
    const now = this.ctx.currentTime;
    const rainTarget = this.weather === 'rain' ? 0.28 : 0.0001;
    const breezeTarget =
      this.weather === 'breeze' ? 0.24 : this.weather === 'sunny' ? 0.1 : 0.08;
    this.rainGain.gain.setTargetAtTime(rainTarget, now, 0.6);
    this.breezeGain.gain.setTargetAtTime(breezeTarget, now, 0.6);
  }

  private startChimeScheduler(): void {
    if (this.chimeTimer !== null) window.clearInterval(this.chimeTimer);
    this.chimeTimer = window.setInterval(() => {
      if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
      const chance = this.weather === 'breeze' ? 0.6 : this.weather === 'rain' ? 0.35 : 0.3;
      if (Math.random() < chance) {
        this.playWindChime();
      }
    }, 4500);
  }

  private playWindChime(): void {
    if (!this.ctx || !this.masterGain) return;
    const pentatonic = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
    const freq = pentatonic[Math.floor(Math.random() * pentatonic.length)];
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const overtone = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.value = freq;
    overtone.type = 'sine';
    overtone.frequency.value = freq * 2.005;

    const overtoneGain = this.ctx.createGain();
    overtoneGain.gain.value = 0.16;

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.075, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.4);

    osc.connect(gain);
    overtone.connect(overtoneGain);
    overtoneGain.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    overtone.start(now);
    osc.stop(now + 2.5);
    overtone.stop(now + 2.5);
  }

  playDewPickup(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const notes = [659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const t = now + idx * 0.045;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.09, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 0.48);
    });
  }

  playWater(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    for (let i = 0; i < 4; i++) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = now + i * 0.065;
      const base = 420 + Math.random() * 240;
      osc.frequency.setValueAtTime(base, t);
      osc.frequency.exponentialRampToValueAtTime(base * 1.45, t + 0.08);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.06, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.16);
    }
  }

  playCatPurr(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(490, now + 0.14);
    osc.frequency.exponentialRampToValueAtTime(390, now + 0.32);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.08, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  playPlacePot(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.12);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.16);
  }
}
