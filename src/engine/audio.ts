import type { DimensionId, GameSettings } from './types';

export type MusicMode = 'off' | 'title' | 'explore' | 'combat' | 'boss' | 'shop' | 'pact' | 'allianz';

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private seqTimer: number | null = null;
  private nextNoteTime = 0;
  private musicStep = 0;

  private mode: MusicMode = 'off';
  private dimension: DimensionId = 1;
  private bossPhase2 = false;
  private overdrive = false;
  private isAndreBoss = false;
  private settings: GameSettings;
  private lastPlayedAt = new Map<string, number>();

  constructor(settings: GameSettings) {
    this.settings = settings;
  }

  updateSettings(settings: GameSettings): void {
    this.settings = settings;
    this.syncGains();
    if (!settings.musicEnabled || this.mode === 'off') {
      this.stopScheduler();
    } else if (this.ctx && this.seqTimer === null) {
      this.startScheduler();
    }
  }

  unlock(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        this.buildBusGraph();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.mode !== 'off' && this.settings.musicEnabled && this.seqTimer === null && this.ctx) {
      this.startScheduler();
    }
  }

  private buildBusGraph(): void {
    if (!this.ctx) return;
    // Gentle sub-rumble highpass protects small mobile speakers from inaudible sub-35Hz clipping
    const subCut = this.ctx.createBiquadFilter();
    subCut.type = 'highpass';
    subCut.frequency.value = 36;
    subCut.Q.value = 0.7;

    // Smooth bus glue compressor keeps dense combat huge and tight
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 14;
    comp.ratio.value = 4.5;
    comp.attack.value = 0.004;
    comp.release.value = 0.14;

    // Fast safety limiter prevents mobile speaker distortion on stacked transients
    const limiter = this.ctx.createDynamicsCompressor();
    limiter.threshold.value = -3.5;
    limiter.knee.value = 3;
    limiter.ratio.value = 18;
    limiter.attack.value = 0.001;
    limiter.release.value = 0.08;

    this.masterGain = this.ctx.createGain();
    this.sfxGain = this.ctx.createGain();
    this.musicGain = this.ctx.createGain();

    this.sfxGain.connect(subCut);
    this.musicGain.connect(subCut);
    subCut.connect(comp);
    comp.connect(limiter);
    limiter.connect(this.masterGain);
    this.masterGain.connect(this.ctx.destination);

    // Pre-allocate reusable 2-second white noise buffer (zero GC pressure!)
    const len = this.ctx.sampleRate * 2;
    this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    this.syncGains();
  }

  private syncGains(): void {
    if (!this.ctx || !this.sfxGain || !this.musicGain || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(0.92, now, 0.02);
    this.sfxGain.gain.setTargetAtTime(this.settings.sfxEnabled ? this.settings.sfxVolume : 0, now, 0.02);
    this.musicGain.gain.setTargetAtTime(this.settings.musicEnabled ? this.settings.musicVolume : 0, now, 0.04);
  }

  vibrate(pattern: number | number[]): void {
    if (!this.settings.hapticsEnabled) return;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(pattern);
      } catch {
        // Ignore unsupported devices
      }
    }
  }

  setMusicContext(
    mode: MusicMode,
    dimension: DimensionId = 1,
    bossPhase2 = false,
    overdrive = false,
    isAndreBoss = false
  ): void {
    this.mode = mode;
    this.dimension = dimension;
    this.bossPhase2 = bossPhase2;
    this.overdrive = overdrive;
    this.isAndreBoss = isAndreBoss;
    if (mode === 'off' || !this.settings.musicEnabled) {
      this.stopScheduler();
    } else if (this.ctx && this.seqTimer === null) {
      this.startScheduler();
    }
  }

  private stopScheduler(): void {
    if (this.seqTimer !== null) {
      window.clearInterval(this.seqTimer);
      this.seqTimer = null;
    }
  }

  /**
   * Sample-accurate Web-Audio Lookahead Sequencer (zero setInterval jitter!).
   */
  private startScheduler(): void {
    if (!this.ctx) return;
    this.stopScheduler();
    this.nextNoteTime = this.ctx.currentTime + 0.05;
    this.seqTimer = window.setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running' || document.hidden || !this.settings.musicEnabled || this.mode === 'off') {
        return;
      }
      if (this.nextNoteTime < this.ctx.currentTime - 0.25) {
        this.nextNoteTime = this.ctx.currentTime + 0.04;
      }
      while (this.nextNoteTime < this.ctx.currentTime + 0.14) {
        this.scheduleMusicStep(this.musicStep, this.nextNoteTime);
        this.nextNoteTime += this.stepDurationSec();
        this.musicStep = (this.musicStep + 1) % 32;
      }
    }, 24);
  }

  private stepDurationSec(): number {
    if (this.mode === 'boss' && this.isAndreBoss) return this.bossPhase2 ? 0.088 : 0.098;
    if (this.mode === 'boss') return this.bossPhase2 ? 0.096 : 0.106;
    if (this.overdrive && this.mode === 'combat') return 0.094;
    if (this.mode === 'shop') return 0.15;
    if (this.mode === 'pact' || this.mode === 'allianz') return 0.18;
    if (this.mode === 'title') return 0.145;
    if (this.dimension === 2) return 0.128;
    if (this.dimension === 3) return 0.108;
    return 0.118; // Punchy fast ADHS Lab Acid-Punk!
  }

  private scheduleMusicStep(step: number, t: number): void {
    if (!this.ctx || !this.musicGain) return;
    const isCombat = this.mode === 'combat' || this.mode === 'boss';

    // 32-step distinct themes per context & dimension!
    if (this.mode === 'shop') {
      const bass = [146.83, 0, 0, 220, 164.81, 0, 196, 0, 130.81, 0, 0, 196, 146.83, 0, 164.81, 0];
      const lead = [587.33, 0, 659.25, 0, 523.25, 440, 0, 587.33, 0, 493.88, 523.25, 0, 440, 0, 392, 0];
      const b = bass[step % 16];
      const l = lead[(step + (step >= 16 ? 2 : 0)) % 16];
      if (b) this.mTone(t, b, b, 0.14, 'triangle', 0.08, 650);
      if (l) this.mTone(t, l, l * 1.005, 0.12, 'sine', 0.045, 2200);
      if (step % 2 === 1) this.mNoise(t, 0.025, 0.014, 4200);
      return;
    }

    if (this.mode === 'pact') {
      if (step % 8 === 0) this.mTone(t, 65.41, 61.74, 1.2, 'sawtooth', 0.065, 280);
      if (step % 16 === 4) this.mTone(t, 311.13, 305, 0.55, 'sine', 0.04, 1200);
      if (step % 16 === 12) this.mTone(t, 277.18, 272, 0.55, 'triangle', 0.034, 950);
      return;
    }

    if (this.mode === 'allianz') {
      const arp = [261.63, 329.63, 392, 523.25, 659.25, 523.25, 392, 329.63];
      const n = arp[step % 8];
      if (step % 2 === 0) this.mTone(t, n, n, 0.34, 'sine', 0.055, 2400);
      if (step % 8 === 0) this.mTone(t, 130.81, 130.81, 0.9, 'triangle', 0.05, 600);
      return;
    }

    if (this.mode === 'title') {
      const notes = [220, 261.63, 329.63, 440, 392, 329.63, 293.66, 261.63, 220, 277.18, 329.63, 493.88, 440, 329.63, 293.66, 246.94];
      const n = notes[step % 16];
      if (step % 2 === 0) this.mTone(t, n, n, 0.2, 'triangle', 0.05, 1300);
      if (step % 4 === 0) this.mTone(t, n * 0.5, n * 0.5, 0.22, 'sawtooth', 0.04, 480);
      return;
    }

    // Dimension / Boss / ANDRE Final Boss themes with hyper ADHS-Overdrive layer!
    let bassPattern: number[];
    let leadPattern: number[];
    if (this.mode === 'boss' && this.isAndreBoss) {
      // ANDRE FINAL BOSS: Relentless 16th-note Electro-Metal Shred!
      bassPattern = [110, 110, 220, 110, 164.81, 155.56, 146.83, 130.81, 110, 110, 220, 196, 174.61, 164.81, 146.83, 123.47];
      leadPattern = [659.25, 880, 783.99, 659.25, 987.77, 880, 783.99, 659.25, 1046.5, 987.77, 880, 783.99, 659.25, 783.99, 880, 1174.66];
    } else if (this.mode === 'boss') {
      bassPattern = [110, 110, 146.83, 110, 155.56, 146.83, 130.81, 98, 110, 110, 164.81, 155.56, 146.83, 130.81, 123.47, 98];
      leadPattern = [523.25, 0, 622.25, 587.33, 659.25, 0, 783.99, 622.25, 587.33, 523.25, 493.88, 0, 587.33, 659.25, 880, 0];
    } else if (this.dimension === 2) {
      bassPattern = [92.5, 92.5, 110, 98, 87.31, 0, 110, 98, 92.5, 92.5, 123.47, 110, 98, 0, 82.41, 87.31];
      leadPattern = [369.99, 0, 392, 440, 349.23, 0, 440, 415.3, 0, 369.99, 440, 329.63, 349.23, 0, 293.66, 369.99];
    } else if (this.dimension === 3) {
      bassPattern = [164.81, 164.81, 196, 164.81, 146.83, 0, 164.81, 130.81, 164.81, 164.81, 220, 196, 146.83, 130.81, 123.47, 146.83];
      leadPattern = [659.25, 0, 783.99, 659.25, 587.33, 659.25, 783.99, 493.88, 659.25, 0, 880, 783.99, 659.25, 587.33, 783.99, 880];
    } else {
      bassPattern = [110, 110, 130.81, 110, 98, 0, 146.83, 130.81, 110, 110, 164.81, 146.83, 130.81, 110, 98, 123.47];
      leadPattern = [440, 0, 523.25, 587.33, 659.25, 523.25, 0, 392, 440, 523.25, 659.25, 0, 587.33, 659.25, 783.99, 659.25];
    }

    const idx = step % 16;
    const isBSection = step >= 16;
    const bass = bassPattern[idx];
    const lead = leadPattern[idx];
    const hyper = this.overdrive || (this.mode === 'boss' && (this.bossPhase2 || this.isAndreBoss));

    const bassCutoff = isCombat ? (hyper ? 1350 : 880) : 310;
    if (bass > 0) {
      this.mTone(t, bass, bass * 0.985, 0.1, 'sawtooth', isCombat ? 0.088 : 0.055, bassCutoff);
    }
    if (isCombat && lead > 0 && (hyper || this.mode === 'boss' || isBSection)) {
      const oct = hyper && isBSection ? 1.5 : 1;
      const wave: OscillatorType = this.isAndreBoss || this.overdrive ? 'sawtooth' : this.dimension === 3 ? 'square' : 'triangle';
      this.mTone(t, lead * oct, lead * oct * 1.006, 0.08, wave, hyper ? 0.055 : 0.042, hyper ? 2600 : 1850);
    }
    if (isCombat) {
      // Punchy 4-on-the-floor + syncopated double kick during Boss/Overdrive!
      if (idx % 4 === 0 || (hyper && (idx === 6 || idx === 14))) {
        this.mTone(t, hyper ? 148 : 122, 34, 0.085, 'sine', hyper ? 0.13 : 0.105);
      }
      if (idx % 4 === 2) {
        this.mNoise(t, 0.042, hyper ? 0.045 : 0.032, 2600);
      }
      if ((hyper || this.mode === 'boss') && idx % 2 === 1) {
        this.mNoise(t, 0.02, 0.02, 5200);
      }
    }
  }

  private mTone(
    when: number,
    f1: number,
    f2: number,
    dur: number,
    type: OscillatorType,
    vol: number,
    cutoff?: number
  ): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, f1), when);
    if (f2 !== f1) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f2), when + dur);
    gain.gain.setValueAtTime(vol, when);
    gain.gain.exponentialRampToValueAtTime(0.0008, when + dur);

    if (cutoff) {
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(cutoff, when);
      osc.connect(filt);
      filt.connect(gain);
    } else {
      osc.connect(gain);
    }
    gain.connect(this.musicGain);
    osc.start(when);
    osc.stop(when + dur + 0.015);
  }

  private mNoise(when: number, dur: number, vol: number, cutoff: number): void {
    if (!this.ctx || !this.musicGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'highpass';
    filt.frequency.value = cutoff;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, when);
    gain.gain.exponentialRampToValueAtTime(0.001, when + dur);
    src.connect(filt);
    filt.connect(gain);
    gain.connect(this.musicGain);
    src.start(when, Math.random() * 1.2, dur + 0.01);
  }

  private throttle(tag: string, minMs: number): boolean {
    const now = performance.now();
    const prev = this.lastPlayedAt.get(tag) ?? 0;
    if (now - prev < minMs) return false;
    this.lastPlayedAt.set(tag, now);
    return true;
  }

  private sTone(
    f1: number,
    f2: number,
    dur: number,
    type: OscillatorType,
    vol: number,
    cutoff?: number,
    delaySec = 0
  ): void {
    if (!this.ctx || !this.sfxGain || this.ctx.state !== 'running' || !this.settings.sfxEnabled) return;
    const start = this.ctx.currentTime + delaySec;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, f1), start);
    if (f2 !== f1) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f2), start + dur);
    const attack = Math.min(0.0025, dur * 0.12);
    gain.gain.setValueAtTime(0.0008, start);
    gain.gain.linearRampToValueAtTime(Math.max(0.001, vol), start + attack);
    gain.gain.exponentialRampToValueAtTime(0.0008, start + dur);
    if (cutoff) {
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(cutoff, start);
      osc.connect(filt);
      filt.connect(gain);
    } else {
      osc.connect(gain);
    }
    gain.connect(this.sfxGain);
    osc.start(start);
    osc.stop(start + dur + 0.015);
  }

  private sNoise(dur: number, vol: number, cutoff = 1200, type: BiquadFilterType = 'lowpass', delaySec = 0): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || this.ctx.state !== 'running' || !this.settings.sfxEnabled) return;
    const start = this.ctx.currentTime + delaySec;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filt = this.ctx.createBiquadFilter();
    filt.type = type;
    filt.frequency.setValueAtTime(cutoff, start);
    const gain = this.ctx.createGain();
    const attack = Math.min(0.0025, dur * 0.15);
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(Math.max(0.0015, vol), start + attack);
    gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
    src.connect(filt);
    filt.connect(gain);
    gain.connect(this.sfxGain);
    src.start(start, Math.random() * 1.2, dur + 0.015);
  }

  playShot(pitchScale = 1, heavy = false): void {
    if (!this.throttle('shot', 30)) return;
    const jitter = 0.92 + Math.random() * 0.16;
    const p = pitchScale * jitter;
    if (heavy) {
      this.sTone(260 * p, 64 * p, 0.12, 'sawtooth', 0.17, 1500);
      this.sTone(130 * p, 45 * p, 0.09, 'sine', 0.14);
      this.sNoise(0.032, 0.085, 1100);
    } else {
      this.sTone(540 * p, 145 * p, 0.075, 'sawtooth', 0.115, 2200);
      this.sTone(185 * p, 65 * p, 0.055, 'sine', 0.09);
      this.sNoise(0.02, 0.045, 2400, 'bandpass');
    }
  }

  playEnemyShot(): void {
    if (!this.throttle('eshot', 55)) return;
    const j = 0.92 + Math.random() * 0.16;
    this.sTone(260 * j, 120 * j, 0.08, 'sawtooth', 0.06, 1100);
  }

  playBeam(): void {
    this.sTone(195, 88, 0.3, 'sawtooth', 0.15, 1100);
    this.sTone(390, 195, 0.26, 'square', 0.08, 1400);
    this.sNoise(0.18, 0.06, 1600, 'bandpass');
    this.vibrate(28);
  }

  playEnemyHit(): void {
    if (!this.throttle('ehit', 38)) return;
    const j = 0.88 + Math.random() * 0.24;
    this.sTone(255 * j, 95 * j, 0.055, 'triangle', 0.085, 1200);
    this.sNoise(0.028, 0.045, 1500, 'bandpass');
  }

  playSquelch(pitch = 1): void {
    if (!this.throttle('squelch', 45)) return;
    if (!this.ctx || !this.sfxGain || !this.settings.sfxEnabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filt = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140 * pitch, now);
    osc.frequency.exponentialRampToValueAtTime(75 * pitch, now + 0.14);
    filt.type = 'bandpass';
    filt.Q.value = 7;
    filt.frequency.setValueAtTime(1500 * pitch, now);
    filt.frequency.exponentialRampToValueAtTime(340 * pitch, now + 0.08);
    filt.frequency.exponentialRampToValueAtTime(920 * pitch, now + 0.14);
    gain.gain.setValueAtTime(0.13, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(filt);
    filt.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  playEnemyDie(): void {
    this.playSquelch(0.85 + Math.random() * 0.3);
    this.sNoise(0.09, 0.065, 1000);
  }

  /**
   * Signature Cartoon Sci-Fi *BURP* for Prof. Vex's Flask & Gurk-Vex (Agent 8)!
   */
  playBurp(): void {
    if (!this.ctx || !this.sfxGain || !this.settings.sfxEnabled) return;
    const now = this.ctx.currentTime;
    const carrier = this.ctx.createOscillator();
    const mod = this.ctx.createOscillator();
    const modGain = this.ctx.createGain();
    const f1 = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    carrier.type = 'sawtooth';
    carrier.frequency.setValueAtTime(92, now);
    carrier.frequency.linearRampToValueAtTime(64, now + 0.34);

    mod.type = 'sine';
    mod.frequency.setValueAtTime(24, now);
    modGain.gain.setValueAtTime(22, now);

    f1.type = 'bandpass';
    f1.frequency.setValueAtTime(460, now);
    f1.frequency.linearRampToValueAtTime(840, now + 0.18);
    f1.frequency.linearRampToValueAtTime(380, now + 0.34);
    f1.Q.value = 4.2;

    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);

    mod.connect(modGain);
    modGain.connect(carrier.frequency);
    carrier.connect(f1);
    f1.connect(gain);
    gain.connect(this.sfxGain);

    carrier.start(now);
    mod.start(now);
    carrier.stop(now + 0.38);
    mod.stop(now + 0.38);
    this.sNoise(0.16, 0.05, 700, 'bandpass', 0.05);
  }

  playShieldBreak(): void {
    this.sTone(2200, 1450, 0.14, 'sine', 0.11);
    this.sTone(3150, 1900, 0.12, 'triangle', 0.08, undefined, 0.02);
    this.sNoise(0.11, 0.11, 3400, 'highpass');
    this.vibrate([22, 18, 32]);
  }

  playPlayerHit(): void {
    this.sTone(195, 52, 0.24, 'sawtooth', 0.18, 700);
    this.sNoise(0.15, 0.11, 850);
    this.vibrate([40, 22, 50]);
  }

  playRicochet(): void {
    if (!this.throttle('ric', 50)) return;
    this.sTone(1550, 2750, 0.055, 'sine', 0.09);
    this.sTone(2600, 1100, 0.08, 'triangle', 0.06, undefined, 0.045);
  }

  playBlink(): void {
    this.sTone(290, 960, 0.12, 'sine', 0.1);
    this.sTone(560, 1320, 0.09, 'triangle', 0.065);
    this.sNoise(0.12, 0.06, 1800, 'bandpass');
    this.vibrate(14);
  }

  playCounterBlink(): void {
    this.sTone(523.25, 1046.5, 0.12, 'triangle', 0.14);
    this.sTone(783.99, 1567.98, 0.16, 'sine', 0.11, undefined, 0.05);
    this.vibrate([15, 15, 25]);
  }

  playPortalWarp(): void {
    this.sTone(180, 740, 0.45, 'sawtooth', 0.12, 1200);
    this.sTone(360, 1120, 0.48, 'sine', 0.09, undefined, 0.06);
    this.sNoise(0.4, 0.07, 1100, 'bandpass');
    this.vibrate([20, 25, 45]);
  }

  playBombPlace(): void {
    this.sTone(340, 210, 0.075, 'square', 0.08, 1200);
  }

  playFuseTick(urgent = false): void {
    this.sTone(urgent ? 1020 : 680, urgent ? 900 : 580, 0.035, 'square', 0.045, 2200);
  }

  playExplosion(): void {
    if (!this.throttle('boom', 45)) return;
    // Staggered crack + warm body + focused punch stays huge on mobile speakers without distortion
    this.sNoise(0.065, 0.16, 1550, 'bandpass', 0);
    this.sNoise(0.38, 0.21, 780, 'lowpass', 0.012);
    this.sTone(175, 36, 0.34, 'sawtooth', 0.19, 520, 0.008);
    this.sTone(115, 34, 0.26, 'sine', 0.18);
    this.vibrate([50, 18, 75]);
  }

  playOverdrive(): void {
    if (!this.throttle('overdrive', 220)) return;
    const notes = [329.63, 440, 554.37, 659.25, 880, 1108.73];
    notes.forEach((n, i) => {
      const isPeak = i === notes.length - 1;
      this.sTone(
        n,
        n * 1.03,
        isPeak ? 0.2 : 0.125,
        isPeak ? 'triangle' : 'sawtooth',
        isPeak ? 0.115 : 0.09,
        isPeak ? 2600 : 2100,
        i * 0.044
      );
    });
    this.sTone(145, 48, 0.22, 'sine', 0.165);
    this.sNoise(0.16, 0.055, 2400, 'bandpass', 0.06);
    this.vibrate([30, 15, 45, 15, 60]);
  }

  playAndreRoar(): void {
    this.sTone(220, 44, 0.65, 'sawtooth', 0.22, 850);
    this.sTone(164.81, 38, 0.58, 'square', 0.14, 650, 0.08);
    this.sNoise(0.42, 0.16, 1200, 'bandpass', 0.06);
    this.vibrate([60, 25, 80, 25, 90]);
  }

  playDoorSlam(): void {
    this.sTone(115, 34, 0.13, 'sine', 0.15);
    this.sNoise(0.09, 0.1, 650);
  }

  playDoorOpen(): void {
    this.sTone(260, 460, 0.12, 'triangle', 0.09);
    this.sNoise(0.07, 0.04, 2400, 'bandpass', 0.03);
  }

  playHeartbeat(): void {
    if (!this.throttle('hb', 650)) return;
    this.sTone(64, 36, 0.1, 'sine', 0.12);
    this.sTone(56, 32, 0.12, 'sine', 0.09, undefined, 0.14);
  }

  playKaChing(): void {
    this.sTone(1480, 1520, 0.07, 'triangle', 0.1);
    this.sTone(2217, 2240, 0.15, 'sine', 0.11, undefined, 0.065);
  }

  playComboChime(combo: number): void {
    const scale = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66];
    const n = scale[Math.min(scale.length - 1, Math.max(0, combo - 2))];
    this.sTone(n, n * 1.02, 0.11, 'triangle', 0.085);
  }

  playPickup(kind: 'coin' | 'heart' | 'key' | 'item'): void {
    if (kind === 'coin') {
      this.sTone(920, 1380, 0.085, 'triangle', 0.09);
    } else if (kind === 'heart') {
      this.sTone(523, 784, 0.14, 'sine', 0.1);
    } else if (kind === 'key') {
      this.sTone(680, 1020, 0.11, 'square', 0.075, 2200);
    } else {
      // Sample-accurate WebAudio scheduled arpeggio (no setTimeout leaks!)
      const notes = [392, 493.88, 587.33, 783.99, 987.77];
      notes.forEach((n, i) => this.sTone(n, n * 1.015, 0.14, 'triangle', 0.12, undefined, i * 0.064));
      this.vibrate([18, 20, 30]);
    }
  }

  playSecretFound(): void {
    const notes = [440, 415.3, 392, 587.33, 659.25];
    notes.forEach((n, i) => this.sTone(n, n, 0.16, 'triangle', 0.12, undefined, i * 0.082));
    this.vibrate([25, 30, 50]);
  }

  playBossIntro(): void {
    this.sTone(150, 42, 0.48, 'sawtooth', 0.16, 520);
    this.sTone(110, 38, 0.42, 'square', 0.11, 450, 0.18);
    this.vibrate([50, 30, 70]);
  }

  playVictory(): void {
    const notes = [392, 523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => this.sTone(n, n * 1.01, 0.24, 'triangle', 0.13, undefined, i * 0.095));
  }

  playGameOver(): void {
    const notes = [329.63, 293.66, 261.63, 196];
    notes.forEach((n, i) => this.sTone(n, n * 0.94, 0.24, 'sawtooth', 0.11, 800, i * 0.13));
  }

  playUiClick(): void {
    this.sTone(540, 710, 0.04, 'triangle', 0.065);
  }

  playError(): void {
    this.sTone(185, 118, 0.12, 'square', 0.08, 700);
  }

  playFocusLock(): void {
    if (!this.throttle('focus', 55)) return;
    // Crisp 70ms dual-blip futuristic target-lock chirp (880Hz -> 1320Hz)
    this.sTone(880, 960, 0.032, 'square', 0.05, 2600, 0);
    this.sTone(1320, 1350, 0.038, 'triangle', 0.07, 3400, 0.032);
    this.vibrate(8);
  }

  playRadioStatic(): void {
    if (!this.throttle('radio', 180)) return;
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || this.ctx.state !== 'running' || !this.settings.sfxEnabled) {
      return;
    }
    const now = this.ctx.currentTime;

    // Brief 220ms crunchy bandpass radio-comms static burst with squelch flutter
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const band = this.ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.Q.value = 2.6;
    band.frequency.setValueAtTime(2400, now);
    band.frequency.exponentialRampToValueAtTime(1250, now + 0.11);
    band.frequency.exponentialRampToValueAtTime(2100, now + 0.22);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.095, now + 0.012);
    gain.gain.linearRampToValueAtTime(0.045, now + 0.085);
    gain.gain.linearRampToValueAtTime(0.085, now + 0.135);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    src.connect(band);
    band.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now, Math.random() * 1.2, 0.235);

    // Low interdimensional synth confirmation beep (320Hz -> 480Hz)
    this.sTone(320, 480, 0.1, 'triangle', 0.095, 1600, 0.06);
    this.sTone(320, 480, 0.09, 'sawtooth', 0.04, 1100, 0.06);
    this.sTone(480, 480, 0.055, 'sine', 0.065, undefined, 0.165);
    this.vibrate([12, 22, 16]);
  }
}
