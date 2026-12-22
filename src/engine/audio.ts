import type { GameSettings } from './types';

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private bossMode = false;
  private settings: GameSettings;
  private isPlayingMusic = false;

  constructor(settings: GameSettings) {
    this.settings = settings;
  }

  updateSettings(settings: GameSettings): void {
    this.settings = settings;
    if (!settings.musicEnabled) {
      this.stopMusic();
    } else if (this.isPlayingMusic && this.musicTimer === null && this.ctx) {
      this.startMusicLoop();
    }
  }

  unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.isPlayingMusic && this.settings.musicEnabled && this.musicTimer === null) {
      this.startMusicLoop();
    }
  }

  vibrate(pattern: number | number[]): void {
    if (!this.settings.hapticsEnabled) return;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(pattern);
      } catch {
        // Ignore unsupported browser vibrations
      }
    }
  }

  setMusicState(active: boolean, boss = false): void {
    this.isPlayingMusic = active;
    this.bossMode = boss;
    if (!active || !this.settings.musicEnabled) {
      this.stopMusic();
    } else if (this.ctx && this.musicTimer === null) {
      this.startMusicLoop();
    }
  }

  private stopMusic(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private startMusicLoop(): void {
    this.stopMusic();
    const stepMs = 138; // ~108 BPM 16th-ish groove
    const bassNotesNormal = [110, 0, 110, 130.81, 98, 0, 146.83, 130.81, 110, 0, 164.81, 146.83, 130.81, 0, 98, 123.47];
    const leadNotesNormal = [440, 0, 523.25, 0, 587.33, 523.25, 0, 392, 440, 0, 659.25, 0, 587.33, 0, 523.25, 493.88];
    const bassNotesBoss = [110, 110, 146.83, 110, 155.56, 146.83, 130.81, 98, 110, 110, 164.81, 155.56, 146.83, 130.81, 123.47, 98];
    const leadNotesBoss = [523.25, 0, 622.25, 587.33, 659.25, 0, 783.99, 622.25, 587.33, 523.25, 493.88, 0, 587.33, 659.25, 783.99, 0];

    this.musicTimer = window.setInterval(() => {
      if (!this.settings.musicEnabled || !this.isPlayingMusic || !this.ctx || this.ctx.state !== 'running' || document.hidden) {
        return;
      }
      const idx = this.musicStep % 16;
      const bassArr = this.bossMode ? bassNotesBoss : bassNotesNormal;
      const leadArr = this.bossMode ? leadNotesBoss : leadNotesNormal;
      const bass = bassArr[idx];
      const lead = leadArr[idx];

      if (bass > 0) {
        this.tone(bass, bass * 0.99, 0.11, 'sawtooth', this.bossMode ? 0.048 : 0.036, 480);
      }
      if (lead > 0 && (this.bossMode || this.musicStep % 32 >= 16)) {
        this.tone(lead, lead, 0.09, 'triangle', 0.025, 1600);
      }
      if (idx % 4 === 0) {
        this.tone(95, 36, 0.07, 'sine', 0.055);
      } else if (idx % 4 === 2) {
        this.noise(0.03, 0.015, 2800);
      }
      this.musicStep++;
    }, stepMs);
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    filterFreq?: number
  ): void {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freqStart), now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    if (filterFreq) {
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(filterFreq, now);
      osc.connect(filt);
      filt.connect(gain);
    } else {
      osc.connect(gain);
    }
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  private noise(duration: number, volume: number, cutoff = 1200): void {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = cutoff;
    const gain = this.ctx.createGain();
    const now = this.ctx.currentTime;
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    src.connect(filt);
    filt.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
  }

  playShot(pitchScale = 1): void {
    if (!this.settings.sfxEnabled) return;
    this.tone(420 * pitchScale, 150 * pitchScale, 0.075, 'triangle', 0.09);
    this.tone(680 * pitchScale, 260 * pitchScale, 0.045, 'sine', 0.05);
  }

  playBeam(): void {
    if (!this.settings.sfxEnabled) return;
    this.tone(180, 95, 0.28, 'sawtooth', 0.12, 950);
    this.tone(360, 210, 0.24, 'square', 0.06, 1200);
    this.vibrate(25);
  }

  playEnemyHit(): void {
    if (!this.settings.sfxEnabled) return;
    this.tone(240, 110, 0.055, 'square', 0.055, 900);
  }

  playEnemyDie(): void {
    if (!this.settings.sfxEnabled) return;
    this.tone(310, 80, 0.12, 'sawtooth', 0.085, 800);
    this.noise(0.08, 0.05, 1100);
  }

  playPlayerHit(): void {
    if (!this.settings.sfxEnabled) return;
    this.tone(190, 55, 0.22, 'sawtooth', 0.15, 700);
    this.noise(0.14, 0.09, 900);
    this.vibrate([35, 25, 45]);
  }

  playBlink(): void {
    if (!this.settings.sfxEnabled) return;
    this.tone(280, 920, 0.11, 'sine', 0.09);
    this.tone(540, 1280, 0.08, 'triangle', 0.06);
    this.vibrate(14);
  }

  playBombPlace(): void {
    if (!this.settings.sfxEnabled) return;
    this.tone(320, 220, 0.07, 'square', 0.07);
  }

  playExplosion(): void {
    if (!this.settings.sfxEnabled) return;
    this.noise(0.32, 0.18, 650);
    this.tone(125, 28, 0.3, 'sawtooth', 0.16, 400);
    this.vibrate([45, 20, 65]);
  }

  playPickup(kind: 'coin' | 'heart' | 'key' | 'item'): void {
    if (!this.settings.sfxEnabled) return;
    if (kind === 'coin') {
      this.tone(880, 1320, 0.09, 'triangle', 0.08);
    } else if (kind === 'heart') {
      this.tone(523, 784, 0.14, 'sine', 0.09);
    } else if (kind === 'key') {
      this.tone(660, 990, 0.12, 'square', 0.07, 2200);
    } else {
      // Isaac-style celebratory synth arpeggio
      const notes = [392, 493.88, 587.33, 783.99];
      notes.forEach((n, i) => {
        window.setTimeout(() => {
          this.tone(n, n * 1.02, 0.14, 'triangle', 0.11);
        }, i * 68);
      });
      this.vibrate([18, 20, 30]);
    }
  }

  playDoorOpen(): void {
    if (!this.settings.sfxEnabled) return;
    this.tone(240, 420, 0.12, 'triangle', 0.08);
  }

  playSecretFound(): void {
    if (!this.settings.sfxEnabled) return;
    const notes = [440, 415.3, 392, 587.33, 659.25];
    notes.forEach((n, i) => {
      window.setTimeout(() => this.tone(n, n, 0.15, 'triangle', 0.1), i * 85);
    });
    this.vibrate([25, 30, 50]);
  }

  playBossIntro(): void {
    if (!this.settings.sfxEnabled) return;
    this.tone(150, 45, 0.45, 'sawtooth', 0.14, 520);
    window.setTimeout(() => this.tone(110, 42, 0.4, 'square', 0.1, 450), 180);
    this.vibrate([50, 30, 70]);
  }

  playUiClick(): void {
    if (!this.settings.sfxEnabled) return;
    this.tone(520, 680, 0.045, 'triangle', 0.06);
  }

  playError(): void {
    if (!this.settings.sfxEnabled) return;
    this.tone(180, 120, 0.12, 'square', 0.07, 700);
  }
}
