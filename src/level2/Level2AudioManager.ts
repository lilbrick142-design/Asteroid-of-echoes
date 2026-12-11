import { audioEngine } from '../services/audioEngine';
import { Level2AudioCategory } from './types';

/**
 * Tactile Web Audio synthesizer for The Memory Deck:
 *  - Subtle indoor station ambient hum + quiet filtered air circulation loop
 *  - Mechanical blast doors & airlock pressurization
 *  - Physical desk foley (wooden drawers, crisp paper turn, brass lamp & toggle switches, cassette reels)
 *  - Rocky's organic Eridian musical chord chimes & soft stone footsteps
 *  - Intimate memory underscore swell (with ambient ducking)
 */
export class Level2AudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private ambientNoiseSource: AudioBufferSourceNode | null = null;
  private ambientStarted = false;
  private activeInside = false;
  private enabled = true;
  private muted = false;
  private memoryDuck = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      this.ctx = new Ctor();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.isAudible() ? 0.85 : 0;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private isAudible(): boolean {
    return this.enabled && !this.muted && !audioEngine.getMutedState();
  }

  public syncMuteState() {
    this.muted = audioEngine.getMutedState();
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.isAudible() ? 0.85 : 0,
        this.ctx.currentTime,
        0.08
      );
    }
  }

  public setAmbientEnabled(enabled: boolean) {
    this.enabled = enabled;
    this.syncMuteState();
  }

  public setInsideDome(inside: boolean) {
    this.activeInside = inside;
    if (inside && !this.ambientStarted) {
      this.startAmbientBed();
    }
    if (this.ambientGain && this.ctx) {
      const target = inside && this.isAudible() ? 0.12 * (1 - this.memoryDuck * 0.55) : 0;
      this.ambientGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.4);
    }
  }

  public setMemoryDuck(alpha: number) {
    this.memoryDuck = Math.max(0, Math.min(1, alpha));
    if (this.ambientGain && this.ctx) {
      const target =
        this.activeInside && this.isAudible() ? 0.12 * (1 - this.memoryDuck * 0.55) : 0;
      this.ambientGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.25);
    }
  }

  private startAmbientBed() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.ambientStarted) return;
    this.ambientStarted = true;

    this.ambientGain = ctx.createGain();
    this.ambientGain.gain.value = 0;
    this.ambientGain.connect(this.masterGain);

    // Gentle low station warm drone (55Hz + 82.4Hz + 110Hz)
    [55, 82.41, 110].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      g.gain.value = idx === 0 ? 0.22 : 0.1;
      osc.connect(g);
      g.connect(this.ambientGain!);
      osc.start();
    });

    // Soft filtered pink-noise air ventilation loop (warm pressurized hull hum)
    const bufLen = ctx.sampleRate * 3;
    const noiseBuf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const out = noiseBuf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < bufLen; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.035;
      b6 = white * 0.115926;
    }
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = noiseBuf;
    noiseSrc.loop = true;

    const airFilter = ctx.createBiquadFilter();
    airFilter.type = 'lowpass';
    airFilter.frequency.value = 230;
    const airGain = ctx.createGain();
    airGain.gain.value = 0.22;

    noiseSrc.connect(airFilter);
    airFilter.connect(airGain);
    airGain.connect(this.ambientGain);
    noiseSrc.start();
    this.ambientNoiseSource = noiseSrc;
  }

  public play(category: Level2AudioCategory) {
    if (!this.isAudible()) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    switch (category) {
      case 'airlock_door': {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(92, now);
        osc.frequency.exponentialRampToValueAtTime(58, now + 0.55);
        g.gain.setValueAtTime(0.16, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.62);
        break;
      }
      case 'airlock_pressurize': {
        const bufSize = Math.floor(ctx.sampleRate * 0.85);
        const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < bufSize; i++) data[i] = (Math.random() * 2 - 1) * 0.45;
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(950, now);
        filter.frequency.exponentialRampToValueAtTime(320, now + 0.85);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.08, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
        src.connect(filter);
        filter.connect(g);
        g.connect(this.masterGain);
        src.start(now);
        break;
      }
      case 'footstep': {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(118 + Math.random() * 18, now);
        osc.frequency.exponentialRampToValueAtTime(52, now + 0.085);
        g.gain.setValueAtTime(0.045, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.1);
        break;
      }
      case 'paper_turn': {
        const bufSize = Math.floor(ctx.sampleRate * 0.18);
        const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < bufSize; i++) {
          data[i] = (Math.random() * 2 - 1) * Math.sin((i / bufSize) * Math.PI);
        }
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const filter = ctx.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.value = 1800;
        const g = ctx.createGain();
        g.gain.value = 0.055;
        src.connect(filter);
        filter.connect(g);
        g.connect(this.masterGain);
        src.start(now);
        break;
      }
      case 'drawer_slide': {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(140, now);
        osc.frequency.linearRampToValueAtTime(98, now + 0.24);
        g.gain.setValueAtTime(0.08, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.27);
        break;
      }
      case 'switch_click': {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(640, now);
        osc.frequency.exponentialRampToValueAtTime(280, now + 0.035);
        g.gain.setValueAtTime(0.06, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.045);
        break;
      }
      case 'tape_play': {
        this.playHarmonicChord([220, 277.18, 329.63], 0.07, 1.15);
        break;
      }
      case 'rocky_chime': {
        // Organic Eridian multi-harmonic musical chords (resonant fifths & warm 9th voicings)
        const baseChoices = [
          [261.63, 392.0, 523.25],
          [293.66, 440.0, 587.33, 659.25],
          [246.94, 369.99, 493.88],
          [220.0, 329.63, 440.0, 554.37],
          [196.0, 293.66, 440.0, 587.33],
        ];
        const chord = baseChoices[Math.floor(Math.random() * baseChoices.length)];
        this.playHarmonicChord(chord, 0.085, 1.45);
        break;
      }
      case 'rocky_tap': {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(240 + Math.random() * 45, now);
        osc.frequency.exponentialRampToValueAtTime(110, now + 0.055);
        g.gain.setValueAtTime(0.035, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.065);
        break;
      }
      case 'memory_swell': {
        this.playHarmonicChord([196.0, 293.66, 392.0, 493.88], 0.075, 2.8);
        break;
      }
    }
  }

  private playHarmonicChord(freqs: number[], peakGain: number, durationSec: number) {
    const ctx = this.ctx;
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.045);
      g.gain.setValueAtTime(0.0001, now + idx * 0.045);
      g.gain.linearRampToValueAtTime(peakGain / (1 + idx * 0.35), now + idx * 0.045 + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.045 + durationSec);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now + idx * 0.045);
      osc.stop(now + idx * 0.045 + durationSec + 0.05);
    });
  }

  public dispose() {
    try {
      this.ambientNoiseSource?.stop();
    } catch {
      // ignore if not started
    }
    this.ambientNoiseSource = null;
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
