import type { DimensionId, GameSettings } from './types';

export type MusicMode = 'off' | 'title' | 'explore' | 'combat' | 'boss' | 'shop' | 'pact' | 'allianz';

/**
 * Builds a valid 0.25-second 8kHz 8-bit unsigned mono PCM silent WAV (0x80 = exact zero amplitude).
 * Playing this once on a user gesture reliably switches iOS Safari / Chrome iOS / Home-Screen PWAs
 * out of the muted "ambient" audio session into "playback" mode even when the physical silent switch is ON.
 */
function buildSilentWavDataUri(): string {
  const sampleRate = 8000;
  const numSamples = 2000; // 0.25 seconds of pure digital silence
  const buf = new Uint8Array(44 + numSamples);
  const view = new DataView(buf.buffer);
  const writeStr = (off: number, str: string) => {
    for (let i = 0; i < str.length; i++) buf[off + i] = str.charCodeAt(i);
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + numSamples, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate, true); // ByteRate
  view.setUint16(32, 1, true); // BlockAlign
  view.setUint16(34, 8, true); // 8-bit unsigned PCM
  writeStr(36, 'data');
  view.setUint32(40, numSamples, true);
  buf.fill(128, 44); // 128 = 0x80 = silent midpoint for 8-bit unsigned PCM
  let bin = '';
  for (let i = 0; i < buf.length; i++) bin += String.fromCharCode(buf[i]);
  return `data:audio/wav;base64,${btoa(bin)}`;
}

let cachedSilentWavUri: string | null = null;
function getSilentWavUri(): string {
  if (!cachedSilentWavUri) {
    cachedSilentWavUri = typeof btoa === 'function' ? buildSilentWavDataUri() : '';
  }
  return cachedSilentWavUri;
}

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private iosAudioEl: HTMLAudioElement | null = null;
  private iosSessionUnlocked = false;
  private pendingClickOnResume = false;

  private seqTimer: number | null = null;
  private nextNoteTime = 0;
  private musicStep = 0;

  private mode: MusicMode = 'off';
  private dimension: DimensionId = 1;
  private bossPhase2 = false;
  private overdrive = false;
  private isAndreBoss = false;
  private spaceTrip = false;
  private tripDoseUg = 150;
  private settings: GameSettings;
  private lastPlayedAt = new Map<string, number>();

  constructor(settings: GameSettings) {
    this.settings = settings;
  }

  public setTripDose(ug: number): void {
    this.tripDoseUg = Math.max(0, ug);
  }

  public isRunning(): boolean {
    return Boolean(this.ctx && this.ctx.state === 'running');
  }

  public getDebugState(): string {
    return this.ctx ? this.ctx.state : 'uninitialized';
  }

  /** Pauses silent iOS playback keep-alive and re-arms unlock when app enters background or screen locks. */
  public onPageBackground(): void {
    this.iosSessionUnlocked = false;
    try {
      this.iosAudioEl?.pause();
    } catch {
      // Ignore
    }
  }

  updateSettings(settings: GameSettings): void {
    this.settings = settings;
    this.syncGains();
    const anyAudio = settings.sfxEnabled || settings.musicEnabled;
    if (!anyAudio) {
      try {
        this.iosAudioEl?.pause();
      } catch {
        // Ignore
      }
      this.iosSessionUnlocked = false;
    }
    if (!settings.musicEnabled || this.mode === 'off') {
      this.stopScheduler();
    } else if (this.ctx && this.seqTimer === null) {
      this.startScheduler();
    }
  }

  private enableIosPlaybackSession(): void {
    if (!this.settings.sfxEnabled && !this.settings.musicEnabled) return;
    if (typeof document !== 'undefined' && document.hidden) return;

    // 1. Official iOS Safari 16.4+ Web AudioSession API (bypasses hardware ringer/silent switch just like native games!)
    let hasNativeAudioSession = false;
    try {
      const nav = navigator as unknown as { audioSession?: { type: string } };
      if (nav.audioSession) {
        hasNativeAudioSession = true;
        if (nav.audioSession.type !== 'playback') {
          nav.audioSession.type = 'playback';
        }
      }
    } catch {
      // Ignore unsupported browsers
    }

    // 2. Battle-tested HTML5 <audio playsinline loop> silent keep-alive for iOS Safari / Chrome iOS / WKWebView / PWAs:
    // keeps iOS in "playback" audio category even when the physical silent switch is ON!
    if (this.iosSessionUnlocked && this.iosAudioEl && !this.iosAudioEl.paused) return;
    if (typeof Audio === 'undefined') return;
    const uri = getSilentWavUri();
    if (!uri) return;
    try {
      if (!this.iosAudioEl) {
        const el = new Audio();
        el.src = uri;
        el.preload = 'auto';
        el.loop = !hasNativeAudioSession;
        el.muted = false;
        el.volume = 0.001;
        el.setAttribute('playsinline', '');
        el.setAttribute('webkit-playsinline', '');
        this.iosAudioEl = el;
      } else {
        this.iosAudioEl.loop = !hasNativeAudioSession;
      }
      const p = this.iosAudioEl.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          this.iosSessionUnlocked = true;
        }).catch(() => {
          // Will retry cleanly on the next user gesture
        });
      } else {
        this.iosSessionUnlocked = true;
      }
    } catch {
      // Ignore in non-DOM test harnesses
    }
  }

  private playWebAudioWarmupPulse(): void {
    if (!this.ctx) return;
    try {
      const buf = this.ctx.createBuffer(1, 1, Math.max(22050, this.ctx.sampleRate || 44100));
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.connect(this.ctx.destination);
      src.start(0);
    } catch {
      // Ignore
    }
  }

  unlock(playClickWhenReady = false): void {
    if (playClickWhenReady) {
      this.pendingClickOnResume = true;
    }

    this.enableIosPlaybackSession();

    // Create (or recreate if OS closed it) the AudioContext synchronously inside the user gesture!
    if (!this.ctx || this.ctx.state === 'closed') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        try {
          this.ctx = new AudioCtx();
          this.buildBusGraph();
          this.ctx.onstatechange = () => {
            if (this.ctx && this.ctx.state === 'running') {
              this.syncGains();
              if (this.mode !== 'off' && this.settings.musicEnabled && this.seqTimer === null) {
                this.startScheduler();
              }
              if (this.pendingClickOnResume) {
                this.pendingClickOnResume = false;
                this.playUiClick();
              }
            }
          };
        } catch {
          this.ctx = null;
        }
      }
    }

    if (!this.ctx) return;

    // Handle BOTH 'suspended' AND iOS Safari's non-standard 'interrupted' state!
    if (this.ctx.state !== 'running') {
      this.playWebAudioWarmupPulse();
      this.ctx
        .resume()
        .then(() => {
          this.syncGains();
          if (this.mode !== 'off' && this.settings.musicEnabled && this.seqTimer === null) {
            this.startScheduler();
          }
          if (this.pendingClickOnResume) {
            this.pendingClickOnResume = false;
            this.playUiClick();
          }
        })
        .catch(() => {});
    } else {
      this.syncGains();
      if (this.pendingClickOnResume) {
        this.pendingClickOnResume = false;
        this.playUiClick();
      }
    }

    if (this.mode !== 'off' && this.settings.musicEnabled && this.seqTimer === null) {
      this.startScheduler();
    }
  }

  private buildBusGraph(): void {
    if (!this.ctx) return;
    this.masterGain = this.ctx.createGain();
    this.sfxGain = this.ctx.createGain();
    this.musicGain = this.ctx.createGain();

    // Set initial gain values directly so Safari/WebKit never leaves them stuck at 0 before currentTime advances!
    const sfxVol = this.settings.sfxEnabled ? this.clampVol(this.settings.sfxVolume, 0.85) : 0;
    const musVol = this.settings.musicEnabled ? this.clampVol(this.settings.musicVolume, 0.65) : 0;
    this.masterGain.gain.value = 1.0;
    this.sfxGain.gain.value = sfxVol;
    this.musicGain.gain.value = musVol;

    try {
      // Gentle sub-rumble highpass protects small mobile speakers from inaudible sub-35Hz clipping
      const subCut = this.ctx.createBiquadFilter();
      subCut.type = 'highpass';
      subCut.frequency.value = 36;
      subCut.Q.value = 0.7;

      // Smooth bus glue compressor keeps dense combat huge and tight
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -12;
      comp.knee.value = 14;
      comp.ratio.value = 4.0;
      comp.attack.value = 0.004;
      comp.release.value = 0.14;

      // Fast safety limiter prevents mobile speaker distortion on stacked transients
      const limiter = this.ctx.createDynamicsCompressor();
      limiter.threshold.value = -2.5;
      limiter.knee.value = 3;
      limiter.ratio.value = 16;
      limiter.attack.value = 0.001;
      limiter.release.value = 0.08;

      this.sfxGain.connect(subCut);
      this.musicGain.connect(subCut);
      subCut.connect(comp);
      comp.connect(limiter);
      limiter.connect(this.masterGain);
    } catch {
      // Safe fallback direct routing if compressor/filter unavailable
      this.sfxGain.connect(this.masterGain);
      this.musicGain.connect(this.masterGain);
    }
    this.masterGain.connect(this.ctx.destination);

    // Pre-allocate reusable 2-second white noise buffer (zero GC pressure!)
    const sr = Math.max(22050, this.ctx.sampleRate || 44100);
    const len = sr * 2;
    this.noiseBuffer = this.ctx.createBuffer(1, len, sr);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    this.syncGains();
  }

  private clampVol(v: number, fallback: number): number {
    if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
    return Math.max(0, Math.min(1, v));
  }

  private syncGains(): void {
    if (!this.ctx || !this.sfxGain || !this.musicGain || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const sfxTarget = this.settings.sfxEnabled ? this.clampVol(this.settings.sfxVolume, 0.85) : 0;
    const musTarget = this.settings.musicEnabled ? this.clampVol(this.settings.musicVolume, 0.65) : 0;

    if (this.ctx.state !== 'running') {
      this.masterGain.gain.value = 1.0;
      this.sfxGain.gain.value = sfxTarget;
      this.musicGain.gain.value = musTarget;
      return;
    }

    try {
      this.masterGain.gain.cancelScheduledValues(now);
      this.sfxGain.gain.cancelScheduledValues(now);
      this.musicGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(1.0, now, 0.015);
      this.sfxGain.gain.setTargetAtTime(sfxTarget, now, 0.015);
      this.musicGain.gain.setTargetAtTime(musTarget, now, 0.03);
    } catch {
      this.masterGain.gain.value = 1.0;
      this.sfxGain.gain.value = sfxTarget;
      this.musicGain.gain.value = musTarget;
    }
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
    isAndreBoss = false,
    spaceTrip = false
  ): void {
    this.mode = mode;
    this.dimension = dimension;
    this.bossPhase2 = bossPhase2;
    this.overdrive = overdrive;
    this.isAndreBoss = isAndreBoss;
    this.spaceTrip = spaceTrip;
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
    if (this.spaceTrip && this.mode !== 'title') return 0.081; // 185 BPM LSD Acid-Rave!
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

    // 185 BPM LSD Acid-Rave Mode (Tier-2 SPACE-TRIP 9000!): resonant 303 squelch arpeggio + 4-on-the-floor rave kick!
    if (this.spaceTrip && this.mode !== 'title') {
      const acidSeq = [
        110, 220, 130.81, 440, 146.83, 293.66, 164.81, 659.25,
        110, 440, 116.54, 233.08, 130.81, 523.25, 164.81, 329.63,
        110, 220, 440, 880, 164.81, 329.63, 659.25, 329.63,
        146.83, 293.66, 587.33, 293.66, 130.81, 261.63, 523.25, 659.25,
      ];
      const sparkleSeq = [
        880, 0, 1046.5, 1318.51, 0, 1174.66, 1318.51, 1760,
        987.77, 0, 1318.51, 1567.98, 0, 1760, 1567.98, 2093,
      ];
      const freq = acidSeq[step % 32];
      const accent = step % 3 === 0 || step % 7 === 0 || step === 19 || step === 31;
      this.mAcid303(t, freq, accent ? 0.088 : 0.072, accent ? 0.115 : 0.082, accent);

      const hi = sparkleSeq[step % 16];
      if (hi > 0 && (step >= 16 || step % 2 === 1)) {
        this.mTone(t, hi, hi * 1.014, 0.068, 'triangle', 0.042, 3600);
      }

      // Punchy four-on-the-floor rave kick!
      if (step % 4 === 0) {
        this.mTone(t, 168, 36, 0.082, 'sine', 0.15);
        this.mTone(t, 96, 38, 0.04, 'triangle', 0.075, 420);
      }
      if (step % 8 === 4) {
        this.mNoise(t, 0.052, 0.052, 2100);
      }
      if (step % 4 === 2) {
        this.mNoise(t, 0.048, 0.042, 5800);
      } else if (step % 2 === 1) {
        this.mNoise(t, 0.018, 0.022, 8200);
      }
      return;
    }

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
      if (step % 2 === 0) this.mTone(t, n, n, 0.2, 'triangle', 0.09, 1550);
      if (step % 4 === 0) this.mTone(t, n * 0.5, n * 0.5, 0.22, 'sawtooth', 0.068, 560);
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

      // v5.0 Psychedelic Trip-Dose Layer (>= 450µg): resonant 303 acid-squelch accents & shimmering overtones!
      if (this.tripDoseUg >= 450) {
        const doseIntensity = Math.max(0, Math.min(1, (this.tripDoseUg - 450) / 550));
        const acidHit =
          idx % 4 === 3 ||
          idx === 6 ||
          (doseIntensity >= 0.45 && (idx === 1 || idx === 11)) ||
          (doseIntensity >= 0.8 && idx % 2 === 1);
        if (acidHit && bass > 0) {
          const acidOct = idx % 8 === 7 || (isBSection && doseIntensity > 0.6) ? 2 : 1;
          const acidAccent = idx === 15 || idx === 7 || doseIntensity >= 0.72;
          const acidVol = 0.028 + doseIntensity * 0.032;
          const acidDur = 0.092 - doseIntensity * 0.02;
          this.mAcid303(t, bass * acidOct, acidDur, acidVol, acidAccent, doseIntensity);
        }

        // Shimmering high-harmonic psychedelic synth overtones scaling up toward 1000µg+!
        const shimmerStep =
          idx % 4 === 1 ||
          (isBSection && idx % 2 === 0) ||
          (doseIntensity >= 0.65 && idx % 4 === 3);
        if (shimmerStep) {
          const shimmerSrc = lead > 0 ? lead : bass > 0 ? bass * 4 : 440;
          const ratio = step % 3 === 0 ? 2 : step % 3 === 1 ? 1.5 : 2.5;
          const shimmerFreq = Math.min(2600, shimmerSrc * ratio);
          const shimmerVol = 0.014 + doseIntensity * 0.022;
          this.mTone(t, shimmerFreq, shimmerFreq * (1.012 + doseIntensity * 0.018), 0.11, 'sine', shimmerVol, 3200 + doseIntensity * 1600);
          if (doseIntensity >= 0.5 && idx % 4 === 1) {
            this.mTone(t + 0.022, shimmerFreq * 1.25, shimmerFreq * 1.27, 0.09, 'triangle', shimmerVol * 0.7, 3800);
          }
        }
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

  private mAcid303(
    when: number,
    freq: number,
    dur: number,
    vol: number,
    accent: boolean,
    intensity = 0.5
  ): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const filt = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    const clamped = Math.max(0, Math.min(1, intensity));
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(Math.max(20, freq), when);
    if (accent) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq * (1.022 + clamped * 0.025)), when + dur * 0.55);
    }

    filt.type = 'lowpass';
    filt.Q.value = (accent ? 11.5 : 8.2) + clamped * 5.8;
    const sweepAttack = Math.max(0.006, 0.018 - clamped * 0.009);
    const peakFreq = (accent ? 3000 : 1650) + clamped * 1650;
    filt.frequency.setValueAtTime(accent ? 400 : 320, when);
    filt.frequency.exponentialRampToValueAtTime(peakFreq, when + sweepAttack);
    filt.frequency.exponentialRampToValueAtTime(accent ? 520 : 390, when + dur);

    gain.gain.setValueAtTime(0.001, when);
    gain.gain.linearRampToValueAtTime(vol, when + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0008, when + dur);

    osc.connect(filt);
    filt.connect(gain);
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
    if (!this.ctx || !this.sfxGain || this.ctx.state !== 'running' || !this.settings.sfxEnabled) return;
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
    if (!this.ctx || !this.sfxGain || this.ctx.state !== 'running' || !this.settings.sfxEnabled) return;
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

  playPraiseChoir(): void {
    if (!this.throttle('praise_choir', 180)) return;
    // Heavenly psychedelic Gospel-Acid Maj7 organ & choir swell (C4-E4-G4-B4-D5-G5)
    const chord = [261.63, 329.63, 392.0, 493.88, 587.33, 783.99];
    chord.forEach((freq, i) => {
      const delay = i * 0.032;
      this.sTone(freq, freq * 1.012, 0.42, i % 2 === 0 ? 'triangle' : 'sine', 0.078, undefined, delay);
    });
    // Radiant golden octave shimmer overtone
    this.sTone(1046.5, 1174.66, 0.26, 'sine', 0.065, undefined, 0.14);
    this.vibrate([22, 18, 35]);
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
    this.sTone(540, 740, 0.045, 'triangle', 0.125);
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

  /**
   * Wet bubbly descending cartoon retch-splat for Vomit Cannon & Puke Hydra!
   */
  playVomit(): void {
    if (!this.throttle('vomit', 90)) return;
    if (!this.ctx || !this.sfxGain || this.ctx.state !== 'running' || !this.settings.sfxEnabled) return;
    const now = this.ctx.currentTime;
    const jitter = 0.92 + Math.random() * 0.16;

    // Descending wobbly sawtooth retch carrier modulated by a wet gurgle LFO
    const carrier = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    const band = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    carrier.type = 'sawtooth';
    carrier.frequency.setValueAtTime(215 * jitter, now);
    carrier.frequency.exponentialRampToValueAtTime(72 * jitter, now + 0.27);

    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(21, now);
    lfoGain.gain.setValueAtTime(34, now);

    band.type = 'bandpass';
    band.Q.value = 5.2;
    band.frequency.setValueAtTime(980 * jitter, now);
    band.frequency.exponentialRampToValueAtTime(320 * jitter, now + 0.11);
    band.frequency.exponentialRampToValueAtTime(680 * jitter, now + 0.19);
    band.frequency.exponentialRampToValueAtTime(250 * jitter, now + 0.27);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

    lfo.connect(lfoGain);
    lfoGain.connect(carrier.frequency);
    carrier.connect(band);
    band.connect(gain);
    gain.connect(this.sfxGain);

    carrier.start(now);
    lfo.start(now);
    carrier.stop(now + 0.3);
    lfo.stop(now + 0.3);

    // Wet bubbly bandpass noise bursts + quick gurgle pops
    this.sNoise(0.15, 0.115, 760, 'bandpass', 0.018);
    this.sNoise(0.12, 0.095, 490, 'bandpass', 0.115);
    this.sTone(340 * jitter, 620 * jitter, 0.042, 'sine', 0.07, undefined, 0.055);
    this.sTone(260 * jitter, 490 * jitter, 0.045, 'sine', 0.06, undefined, 0.14);
  }

  /**
   * Juicy comedic low-mid cartoon splortch (triangle 190Hz -> 55Hz + crisp squelch noise)!
   */
  playPoopSplat(): void {
    if (!this.throttle('poop', 65)) return;
    const j = 0.92 + Math.random() * 0.16;
    this.sTone(190 * j, 55 * j, 0.165, 'triangle', 0.195, 980);
    this.sTone(138 * j, 48 * j, 0.13, 'sawtooth', 0.095, 460, 0.01);
    this.sNoise(0.088, 0.135, 960, 'bandpass', 0.012);
    this.sNoise(0.055, 0.09, 1780, 'bandpass', 0.045);
    this.vibrate(14);
  }

  /**
   * Iconic sharp TV [ZENSIERT] 1000Hz sine bleep (260ms) layered over a heavy ANDRE bass slam!
   */
  playCensorBleep(): void {
    if (!this.throttle('censor', 120)) return;
    if (!this.ctx || !this.sfxGain || this.ctx.state !== 'running' || !this.settings.sfxEnabled) return;
    const now = this.ctx.currentTime;

    // Flat-top broadcast 1000Hz TV censor bleep (exact 260ms hold with crisp edges)
    const bleep = this.ctx.createOscillator();
    const bleepGain = this.ctx.createGain();
    bleep.type = 'sine';
    bleep.frequency.setValueAtTime(1000, now);
    bleepGain.gain.setValueAtTime(0.0008, now);
    bleepGain.gain.linearRampToValueAtTime(0.16, now + 0.004);
    bleepGain.gain.setValueAtTime(0.16, now + 0.25);
    bleepGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.26);
    bleep.connect(bleepGain);
    bleepGain.connect(this.sfxGain);
    bleep.start(now);
    bleep.stop(now + 0.275);

    // Heavy cinematic censor-bar bass slam underneath
    this.sTone(158, 36, 0.28, 'sawtooth', 0.2, 540);
    this.sTone(104, 32, 0.25, 'sine', 0.21);
    this.sNoise(0.115, 0.14, 920, 'lowpass');
    this.vibrate([35, 16, 55]);
  }

  /**
   * Dazzling psychedelic rising hyperspace chord sweep + sparkling arpeggio for Tier-2 SPACE-TRIP 9000!
   */
  playSpaceTrip(): void {
    if (!this.throttle('spacetrip', 300)) return;
    if (!this.ctx || !this.sfxGain || this.ctx.state !== 'running' || !this.settings.sfxEnabled) return;
    const now = this.ctx.currentTime;

    // Rising psychedelic hyperspace chord sweep (A major9 shimmer through resonant filter)
    const sweepFilt = this.ctx.createBiquadFilter();
    sweepFilt.type = 'lowpass';
    sweepFilt.Q.value = 6.5;
    sweepFilt.frequency.setValueAtTime(420, now);
    sweepFilt.frequency.exponentialRampToValueAtTime(4600, now + 0.48);

    const sweepBus = this.ctx.createGain();
    sweepBus.gain.setValueAtTime(0.001, now);
    sweepBus.gain.linearRampToValueAtTime(0.13, now + 0.05);
    sweepBus.gain.exponentialRampToValueAtTime(0.0008, now + 0.56);
    sweepFilt.connect(sweepBus);
    sweepBus.connect(this.sfxGain);

    const chordBase = [220, 277.18, 329.63, 440];
    for (const f of chordBase) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 2.02, now + 0.52);
      osc.connect(sweepFilt);
      osc.start(now);
      osc.stop(now + 0.58);
    }

    // Sparkling psychedelic hyperspace arpeggio + sub ignition punch
    const arp = [523.25, 659.25, 783.99, 1046.5, 1174.66, 1318.51, 1567.98, 2093];
    arp.forEach((n, i) => {
      this.sTone(n, n * 1.03, i === arp.length - 1 ? 0.24 : 0.11, i % 2 === 0 ? 'triangle' : 'sine', 0.095, 4200, 0.04 + i * 0.036);
    });
    this.sTone(130, 42, 0.3, 'sine', 0.18);
    this.sNoise(0.36, 0.085, 2200, 'bandpass', 0.04);
    this.vibrate([25, 15, 35, 15, 55, 15, 75]);
  }

  /**
   * Juicy rising bubbly acid-filter chord sweep + sparkling shimmer on psychedelic substance pickup!
   */
  public playDrugRush(): void {
    if (!this.throttle('drugrush', 160)) return;
    if (!this.ctx || !this.sfxGain || this.ctx.state !== 'running' || !this.settings.sfxEnabled) return;
    const now = this.ctx.currentTime;

    // Resonant bubbly acid-filter sweep modulated by a fast bubble LFO!
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.Q.setValueAtTime(10.5, now);
    filt.Q.linearRampToValueAtTime(13.5, now + 0.38);
    filt.frequency.setValueAtTime(280, now);
    filt.frequency.exponentialRampToValueAtTime(4200, now + 0.42);
    filt.frequency.exponentialRampToValueAtTime(980, now + 0.56);

    const bubbleLfo = this.ctx.createOscillator();
    const bubbleDepth = this.ctx.createGain();
    bubbleLfo.type = 'sine';
    bubbleLfo.frequency.setValueAtTime(17, now);
    bubbleLfo.frequency.linearRampToValueAtTime(30, now + 0.42);
    bubbleDepth.gain.setValueAtTime(340, now);
    bubbleDepth.gain.exponentialRampToValueAtTime(60, now + 0.52);
    bubbleLfo.connect(bubbleDepth);
    bubbleDepth.connect(filt.frequency);
    bubbleLfo.start(now);
    bubbleLfo.stop(now + 0.58);

    const bus = this.ctx.createGain();
    bus.gain.setValueAtTime(0.001, now);
    bus.gain.linearRampToValueAtTime(0.135, now + 0.035);
    bus.gain.exponentialRampToValueAtTime(0.0008, now + 0.56);
    filt.connect(bus);
    bus.connect(this.sfxGain);

    const chord = [196, 246.94, 293.66, 392];
    for (let i = 0; i < chord.length; i++) {
      const f = chord[i];
      const osc = this.ctx.createOscillator();
      osc.type = i % 2 === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 1.52, now + 0.46);
      osc.connect(filt);
      osc.start(now);
      osc.stop(now + 0.58);
    }

    // Sparkling psychedelic shimmer cascade + gentle bubbly pop whoosh
    const sparkles = [659.25, 880, 1108.73, 1318.51, 1760, 2093];
    sparkles.forEach((n, i) => {
      this.sTone(n, n * 1.045, 0.14, i % 2 === 0 ? 'sine' : 'triangle', 0.072, 4800, 0.04 + i * 0.042);
    });
    this.sNoise(0.28, 0.055, 2400, 'bandpass', 0.03);
    this.vibrate([16, 12, 26, 12, 38]);
  }

  /**
   * Ultra-crisp Souls-like metallic chime + deep sub-bass punch on Elden-Ring Perfect Blink-Parry!
   */
  public playParryBlink(): void {
    if (!this.throttle('parryblink', 90)) return;
    if (!this.ctx || !this.sfxGain || this.ctx.state !== 'running' || !this.settings.sfxEnabled) return;
    const now = this.ctx.currentTime;

    // Deep sub-bass counter-impact punch
    this.sTone(142, 34, 0.24, 'sine', 0.23);
    this.sTone(98, 40, 0.11, 'triangle', 0.14, 420);
    this.sNoise(0.045, 0.12, 3200, 'highpass');

    // Souls-like resonant metallic parry chime (bright harmonic & inharmonic steel partials)
    const partials: Array<[number, number, number]> = [
      [1046.5, 0.38, 0.11],
      [1567.98, 0.44, 0.095],
      [2349.32, 0.42, 0.082],
      [3322.44, 0.34, 0.06],
      [4186.01, 0.24, 0.042],
    ];
    for (const [freq, dur, vol] of partials) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.992, now + dur);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(vol, now + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + dur);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + dur + 0.015);
    }

    // Crisp shimmering golden steel ring overtone
    this.sTone(1760, 1780, 0.36, 'triangle', 0.065, 5200, 0.014);
    this.vibrate([18, 12, 42]);
  }

  /**
   * Heavy ominous low brass/bell doom-gong + descending dissonant drone for Elden-Ring Death Banner!
   */
  public playEldenDeath(): void {
    if (!this.throttle('eldendeath', 400)) return;
    if (!this.ctx || !this.sfxGain || this.ctx.state !== 'running' || !this.settings.sfxEnabled) return;
    const now = this.ctx.currentTime;

    // Massive dark doom-gong bell strike with warm inharmonic bronze partials
    const gongFilt = this.ctx.createBiquadFilter();
    gongFilt.type = 'lowpass';
    gongFilt.Q.value = 1.6;
    gongFilt.frequency.setValueAtTime(1450, now);
    gongFilt.frequency.exponentialRampToValueAtTime(240, now + 1.35);

    const gongBus = this.ctx.createGain();
    gongBus.gain.setValueAtTime(0.001, now);
    gongBus.gain.linearRampToValueAtTime(0.22, now + 0.012);
    gongBus.gain.exponentialRampToValueAtTime(0.0008, now + 1.48);
    gongFilt.connect(gongBus);
    gongBus.connect(this.sfxGain);

    const gongPartials: Array<[number, OscillatorType]> = [
      [65.41, 'sine'],
      [98.0, 'triangle'],
      [155.56, 'sawtooth'],
      [226.0, 'sine'],
      [311.13, 'triangle'],
    ];
    for (const [f, wave] of gongPartials) {
      const osc = this.ctx.createOscillator();
      osc.type = wave;
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, f * 0.94), now + 1.42);
      osc.connect(gongFilt);
      osc.start(now);
      osc.stop(now + 1.5);
    }

    // Ominous low brass swell + descending dissonant tritone/minor-2nd drone
    this.sTone(73.42, 61.74, 1.25, 'sawtooth', 0.145, 440, 0.04);
    this.sTone(103.83, 87.31, 1.25, 'sawtooth', 0.1, 420, 0.08);
    this.sTone(146.83, 110.0, 1.32, 'triangle', 0.085, 620, 0.14);
    this.sTone(138.59, 103.83, 1.32, 'triangle', 0.075, 580, 0.18);
    this.sNoise(0.55, 0.11, 340, 'lowpass', 0.01);
    this.vibrate([70, 35, 95]);
  }

  /**
   * Massive layered sub-boom + screeching synth-choir crescendo on Boss Phase Transition!
   */
  public playBossPhaseRoar(): void {
    if (!this.throttle('bossphaseroar', 350)) return;
    if (!this.ctx || !this.sfxGain || this.ctx.state !== 'running' || !this.settings.sfxEnabled) return;
    const now = this.ctx.currentTime;

    // Massive layered sub-boom impact
    this.sTone(145, 29, 0.56, 'sine', 0.24);
    this.sTone(98, 28, 0.52, 'sawtooth', 0.17, 420, 0.01);
    this.sNoise(0.45, 0.16, 620, 'lowpass', 0.01);

    // Screeching synth-choir crescendo sweeping through a resonant vocal formant bandpass filter!
    const choirFilt = this.ctx.createBiquadFilter();
    choirFilt.type = 'bandpass';
    choirFilt.Q.setValueAtTime(3.8, now);
    choirFilt.Q.linearRampToValueAtTime(7.2, now + 0.44);
    choirFilt.frequency.setValueAtTime(520, now);
    choirFilt.frequency.exponentialRampToValueAtTime(2950, now + 0.44);
    choirFilt.frequency.exponentialRampToValueAtTime(1150, now + 0.8);

    const choirBus = this.ctx.createGain();
    choirBus.gain.setValueAtTime(0.001, now);
    choirBus.gain.linearRampToValueAtTime(0.055, now + 0.08);
    choirBus.gain.linearRampToValueAtTime(0.18, now + 0.42);
    choirBus.gain.exponentialRampToValueAtTime(0.0008, now + 0.82);
    choirFilt.connect(choirBus);
    choirBus.connect(this.sfxGain);

    const choirVoices: Array<[number, number, OscillatorType]> = [
      [220.0, 440.0, 'sawtooth'],
      [277.18, 554.37, 'sawtooth'],
      [329.63, 659.25, 'triangle'],
      [415.3, 830.61, 'sawtooth'],
      [440.0, 885.0, 'sawtooth'],
    ];
    for (const [f1, f2, wave] of choirVoices) {
      const osc = this.ctx.createOscillator();
      osc.type = wave;
      osc.frequency.setValueAtTime(f1, now);
      osc.frequency.exponentialRampToValueAtTime(f2, now + 0.48);
      osc.frequency.exponentialRampToValueAtTime(f2 * 0.96, now + 0.8);
      osc.connect(choirFilt);
      osc.start(now);
      osc.stop(now + 0.84);
    }

    // High metallic screech accent at the crescendo peak
    this.sTone(880, 1760, 0.34, 'sawtooth', 0.075, 3600, 0.16);
    this.sNoise(0.38, 0.09, 2200, 'bandpass', 0.14);
    this.vibrate([65, 25, 85, 20, 110]);
  }
}
