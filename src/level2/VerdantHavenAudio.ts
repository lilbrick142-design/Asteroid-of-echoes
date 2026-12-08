import { audioEngine } from '../services/audioEngine';

/**
 * Dedicated procedural spatial-friendly audio engine for Level 2: The Verdant Haven.
 * Produces calm greenhouse music, gentle ventilation/water ambience, and all 16 interaction SFX
 * without conflicting with Level 1's album playback system.
 */
export class VerdantHavenAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;

  // Sanctuary background music & ambience
  private musicActive = false;
  private musicMasterGain: GainNode | null = null;
  private musicBusFilter: BiquadFilterNode | null = null;
  private lastFilterTargetHz = 2600;
  private musicOscs: OscillatorNode[] = [];
  private ventSource: AudioBufferSourceNode | null = null;
  private ventGain: GainNode | null = null;
  private pianoTimer: number | null = null;
  private waterTrickleTimer: number | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  // Continuous pouring stream state
  private pourGain: GainNode | null = null;
  private pourSource: AudioBufferSourceNode | null = null;
  private pourSplashTimer: number | null = null;
  private isPouringSoundActive = false;

  // Continuous vertical garden drip-line trickle/mist state
  private dripGain: GainNode | null = null;
  private dripSource: AudioBufferSourceNode | null = null;
  private dripDropTimer: number | null = null;
  private isDripSoundActive = false;

  private lastFootstepMs = 0;
  private audioMode: 'greenhouse' | 'letter' | 'memory' | 'resting' | 'garden' = 'greenhouse';
  private disposed = false;

  private ensureContext(): AudioContext | null {
    if (this.disposed) return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = audioEngine.getMutedState() ? 0 : 1;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.masterGain) {
      this.masterGain.gain.setTargetAtTime(
        audioEngine.getMutedState() ? 0 : 1,
        this.ctx.currentTime,
        0.08
      );
    }
    return this.ctx;
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const length = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.963 * b1 + white * 0.2965164;
      b2 = 0.57 * b2 + white * 1.0526913;
      data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.14;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  public syncMuteState() {
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(
        audioEngine.getMutedState() ? 0 : 1,
        this.ctx.currentTime,
        0.08
      );
    }
  }

  public setAudioMode(mode: 'greenhouse' | 'letter' | 'memory' | 'resting' | 'garden') {
    this.audioMode = mode;
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    if (this.ventGain) {
      const targetVent =
        mode === 'letter'
          ? 0.018
          : mode === 'memory'
            ? 0.025
            : mode === 'resting'
              ? 0.032
              : mode === 'garden'
                ? 0.048
                : 0.072;
      this.ventGain.gain.setTargetAtTime(targetVent, now, 0.75);
    }
    if (this.musicMasterGain) {
      const targetMusic =
        mode === 'letter'
          ? 0.19
          : mode === 'memory'
            ? 0.15
            : mode === 'resting'
              ? 0.22
              : mode === 'garden'
                ? 0.27
                : 0.24;
      this.musicMasterGain.gain.setTargetAtTime(targetMusic, now, 0.85);
    }
  }

  public setVentilationLevel(on: boolean) {
    if (!this.ctx || !this.ventGain) return;
    const now = this.ctx.currentTime;
    const base = on ? 0.075 : 0.016;
    const mult = this.audioMode === 'letter' ? 0.35 : 1.0;
    this.ventGain.gain.setTargetAtTime(base * mult, now, 0.55);
  }

  public startGreenhouseSanctuaryAudio() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.musicActive) return;
    this.musicActive = true;

    const now = ctx.currentTime;
    const busFilter = ctx.createBiquadFilter();
    busFilter.type = 'lowpass';
    busFilter.frequency.setValueAtTime(2600, now);
    busFilter.Q.setValueAtTime(0.6, now);
    busFilter.connect(this.masterGain);
    this.musicBusFilter = busFilter;
    this.lastFilterTargetHz = 2600;

    const musicGain = ctx.createGain();
    musicGain.gain.setValueAtTime(0.0001, now);
    musicGain.gain.linearRampToValueAtTime(0.24, now + 2.8);
    musicGain.connect(busFilter);
    this.musicMasterGain = musicGain;

    // Warm, peaceful Fmaj9 ambient pad (low-passed softly)
    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.setValueAtTime(420, now);
    padFilter.connect(musicGain);

    const padFreqs = [174.61, 220.0, 261.63, 329.63]; // F3, A3, C4, E4
    padFreqs.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = i % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc.detune.setValueAtTime((i - 1.5) * 4, now);
      const g = ctx.createGain();
      g.gain.value = 0.11 / padFreqs.length;
      osc.connect(g);
      g.connect(padFilter);
      osc.start(now);
      this.musicOscs.push(osc);
    });

    // Gentle greenhouse ventilation & air circulation
    const ventSrc = ctx.createBufferSource();
    ventSrc.buffer = this.getNoiseBuffer(ctx);
    ventSrc.loop = true;

    const ventFilter = ctx.createBiquadFilter();
    ventFilter.type = 'bandpass';
    ventFilter.frequency.setValueAtTime(240, now);
    ventFilter.Q.setValueAtTime(1.1, now);

    const ventGain = ctx.createGain();
    ventGain.gain.setValueAtTime(0.0001, now);
    ventGain.gain.linearRampToValueAtTime(0.072, now + 2.2);

    ventSrc.connect(ventFilter);
    ventFilter.connect(ventGain);
    ventGain.connect(this.masterGain);
    ventSrc.start(now);

    this.ventSource = ventSrc;
    this.ventGain = ventGain;

    // Sparse delicate felt-piano / celesta notes adapting smoothly to narrative mode
    const greenhouseNotes = [349.23, 392.0, 440.0, 523.25, 659.25, 587.33, 440.0, 392.0];
    const letterNotes = [261.63, 329.63, 349.23, 440.0, 392.0, 329.63, 293.66, 261.63];
    const gardenNotes = [349.23, 440.0, 523.25, 659.25, 698.46, 659.25, 523.25, 440.0];
    let step = 0;
    this.pianoTimer = window.setInterval(() => {
      if (!this.musicActive || !this.ctx || !this.musicMasterGain) return;
      this.syncMuteState();
      const t = this.ctx.currentTime;
      const notes =
        this.audioMode === 'letter' || this.audioMode === 'memory'
          ? letterNotes
          : this.audioMode === 'garden'
            ? gardenNotes
            : greenhouseNotes;
      const freq = notes[step % notes.length];
      step++;

      // Skip every third note during intimate letter reading for spaciousness
      if (this.audioMode === 'letter' && step % 3 === 0) return;

      const osc = this.ctx.createOscillator();
      const harm = this.ctx.createOscillator();
      osc.type = 'sine';
      harm.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      harm.frequency.setValueAtTime(freq * 2, t);

      const env = this.ctx.createGain();
      const amp = this.audioMode === 'letter' ? 0.11 : this.audioMode === 'garden' ? 0.15 : 0.13;
      const decay = this.audioMode === 'letter' || this.audioMode === 'resting' ? 3.8 : 2.9;
      env.gain.setValueAtTime(0.0001, t);
      env.gain.linearRampToValueAtTime(amp, t + 0.05);
      env.gain.exponentialRampToValueAtTime(0.0008, t + decay);

      const hGain = this.ctx.createGain();
      hGain.gain.value = this.audioMode === 'letter' ? 0.08 : 0.14;

      const lpf = this.ctx.createBiquadFilter();
      lpf.type = 'lowpass';
      lpf.frequency.setValueAtTime(this.audioMode === 'letter' ? 920 : 1400, t);

      osc.connect(lpf);
      harm.connect(hGain);
      hGain.connect(lpf);
      lpf.connect(env);
      env.connect(this.musicMasterGain);

      osc.start(t);
      harm.start(t);
      osc.stop(t + decay + 0.1);
      harm.stop(t + decay + 0.1);
    }, 2400);

    // Subtle faint irrigation water droplet ambience
    this.waterTrickleTimer = window.setInterval(() => {
      if (
        !this.musicActive ||
        !this.ctx ||
        !this.masterGain ||
        this.audioMode === 'letter' ||
        Math.random() > 0.55
      ) {
        return;
      }
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      const baseF = 880 + Math.random() * 620;
      osc.frequency.setValueAtTime(baseF, t);
      osc.frequency.exponentialRampToValueAtTime(baseF * 1.45, t + 0.06);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.02, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0005, t + 0.11);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.12);
    }, 1800);
  }

  public stopGreenhouseSanctuaryAudio(fadeSec = 1.1) {
    this.musicActive = false;
    this.stopPouringWater();
    this.stopDripLineWater();
    this.musicBusFilter = null;

    if (this.pianoTimer !== null) {
      window.clearInterval(this.pianoTimer);
      this.pianoTimer = null;
    }
    if (this.waterTrickleTimer !== null) {
      window.clearInterval(this.waterTrickleTimer);
      this.waterTrickleTimer = null;
    }

    if (this.ctx && this.musicMasterGain) {
      const now = this.ctx.currentTime;
      const mg = this.musicMasterGain;
      this.musicMasterGain = null;
      mg.gain.cancelScheduledValues(now);
      mg.gain.setValueAtTime(mg.gain.value, now);
      mg.gain.linearRampToValueAtTime(0.0001, now + fadeSec);
      const oscs = [...this.musicOscs];
      this.musicOscs = [];
      window.setTimeout(() => {
        oscs.forEach((o) => {
          try {
            o.stop();
            o.disconnect();
          } catch {
            // ignore
          }
        });
        try {
          mg.disconnect();
        } catch {
          // ignore
        }
      }, fadeSec * 1000 + 80);
    }

    if (this.ctx && this.ventGain && this.ventSource) {
      const now = this.ctx.currentTime;
      const vg = this.ventGain;
      const vs = this.ventSource;
      this.ventGain = null;
      this.ventSource = null;
      vg.gain.cancelScheduledValues(now);
      vg.gain.setValueAtTime(vg.gain.value, now);
      vg.gain.linearRampToValueAtTime(0.0001, now + fadeSec);
      window.setTimeout(() => {
        try {
          vs.stop();
          vs.disconnect();
          vg.disconnect();
        } catch {
          // ignore
        }
      }, fadeSec * 1000 + 80);
    }
  }

  public playPathwayForming() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const freqs = [220, 277.18, 329.63, 440, 554.37, 659.25];
    freqs.forEach((f, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + i * 0.28);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now + i * 0.28);
      g.gain.linearRampToValueAtTime(0.09, now + i * 0.28 + 0.2);
      g.gain.exponentialRampToValueAtTime(0.0008, now + i * 0.28 + 2.2);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now + i * 0.28);
      osc.stop(now + i * 0.28 + 2.3);
    });
  }

  public playPathwayFootstep() {
    const nowMs = performance.now();
    if (nowMs - this.lastFootstepMs < 320) return;
    this.lastFootstepMs = nowMs;

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    const base = 185 + Math.random() * 55;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 0.45, now + 0.08);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.065, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 0.14);

    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  /**
   * Subtle surface-aware interior footstep switching between main dome composite deck
   * and Heaven's Garden natural stone stepping slabs.
   */
  public playInteriorFootstep(surface: 'deck' | 'stone') {
    const nowMs = performance.now();
    if (nowMs - this.lastFootstepMs < 180) return;
    this.lastFootstepMs = nowMs;

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const og = ctx.createGain();
    if (surface === 'stone') {
      osc.type = 'triangle';
      const base = 245 + Math.random() * 48;
      osc.frequency.setValueAtTime(base, now);
      osc.frequency.exponentialRampToValueAtTime(base * 0.42, now + 0.055);
      og.gain.setValueAtTime(0.0008, now);
      og.gain.linearRampToValueAtTime(0.026, now + 0.005);
      og.gain.exponentialRampToValueAtTime(0.0005, now + 0.085);
    } else {
      osc.type = 'sine';
      const base = 165 + Math.random() * 34;
      osc.frequency.setValueAtTime(base, now);
      osc.frequency.exponentialRampToValueAtTime(base * 0.48, now + 0.065);
      og.gain.setValueAtTime(0.0008, now);
      og.gain.linearRampToValueAtTime(0.024, now + 0.007);
      og.gain.exponentialRampToValueAtTime(0.0005, now + 0.095);
    }
    osc.connect(og);
    og.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.105);

    // Brief soft heel texture burst
    const nSrc = ctx.createBufferSource();
    nSrc.buffer = this.getNoiseBuffer(ctx);
    const nFilt = ctx.createBiquadFilter();
    if (surface === 'stone') {
      nFilt.type = 'bandpass';
      nFilt.frequency.setValueAtTime(920 + Math.random() * 240, now);
      nFilt.Q.setValueAtTime(1.5, now);
    } else {
      nFilt.type = 'lowpass';
      nFilt.frequency.setValueAtTime(420 + Math.random() * 110, now);
    }
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.0005, now);
    ng.gain.linearRampToValueAtTime(surface === 'stone' ? 0.032 : 0.024, now + 0.004);
    ng.gain.exponentialRampToValueAtTime(0.0004, now + 0.048);
    nSrc.connect(nFilt);
    nFilt.connect(ng);
    ng.connect(this.masterGain);
    const offset = Math.random() * Math.max(0.1, nSrc.buffer.duration - 0.12);
    nSrc.start(now, offset, 0.06);
  }

  public playAsteroidArrival() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    [146.83, 220.0, 293.66, 369.99].forEach((f, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + i * 0.12);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now + i * 0.12);
      g.gain.linearRampToValueAtTime(0.08, now + i * 0.12 + 0.4);
      g.gain.exponentialRampToValueAtTime(0.0008, now + i * 0.12 + 3.0);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now + i * 0.12);
      osc.stop(now + i * 0.12 + 3.1);
    });
  }

  public playAirlockOpen() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    // Pneumatic hiss
    const noise = ctx.createBufferSource();
    noise.buffer = this.getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1600, now);
    filter.frequency.exponentialRampToValueAtTime(480, now + 0.7);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.001, now);
    ng.gain.linearRampToValueAtTime(0.18, now + 0.05);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.75);
    noise.connect(filter);
    filter.connect(ng);
    ng.connect(this.masterGain);
    noise.start(now);
    noise.stop(now + 0.8);

    // Heavy mechanical latch & door slide
    const mech = ctx.createOscillator();
    mech.type = 'sawtooth';
    mech.frequency.setValueAtTime(92, now + 0.15);
    mech.frequency.linearRampToValueAtTime(64, now + 0.9);
    const lpf = ctx.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.frequency.setValueAtTime(220, now);
    const mg = ctx.createGain();
    mg.gain.setValueAtTime(0.001, now + 0.15);
    mg.gain.linearRampToValueAtTime(0.11, now + 0.25);
    mg.gain.exponentialRampToValueAtTime(0.001, now + 1.0);
    mech.connect(lpf);
    lpf.connect(mg);
    mg.connect(this.masterGain);
    mech.start(now + 0.15);
    mech.stop(now + 1.05);
  }

  public playSystemStartup() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.11);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now + i * 0.11);
      g.gain.linearRampToValueAtTime(0.08, now + i * 0.11 + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0008, now + i * 0.11 + 0.55);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now + i * 0.11);
      osc.stop(now + i * 0.11 + 0.6);
    });
  }

  public playInstructionTone() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    [659.25, 880.0].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.08);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now + i * 0.08);
      g.gain.linearRampToValueAtTime(0.055, now + i * 0.08 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0008, now + i * 0.08 + 0.35);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now + i * 0.08);
      osc.stop(now + i * 0.08 + 0.4);
    });
  }

  public playCollectSeedling() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    // Gentle container click + delicate botanical shimmer
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.09);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.2);

    const rustle = ctx.createBufferSource();
    rustle.buffer = this.getNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'highpass';
    bp.frequency.setValueAtTime(2200, now);
    const rg = ctx.createGain();
    rg.gain.setValueAtTime(0.001, now + 0.04);
    rg.gain.linearRampToValueAtTime(0.045, now + 0.1);
    rg.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    rustle.connect(bp);
    bp.connect(rg);
    rg.connect(this.masterGain);
    rustle.start(now + 0.04);
    rustle.stop(now + 0.35);
  }

  public playPlantSoil() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    // Granular soil displacement & gentle patting
    [0, 0.26, 0.52].forEach((offset) => {
      const src = ctx.createBufferSource();
      src.buffer = this.getNoiseBuffer(ctx);
      const lpf = ctx.createBiquadFilter();
      lpf.type = 'bandpass';
      lpf.frequency.setValueAtTime(520, now + offset);
      lpf.Q.setValueAtTime(0.8, now + offset);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now + offset);
      g.gain.linearRampToValueAtTime(0.14, now + offset + 0.05);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.24);
      src.connect(lpf);
      lpf.connect(g);
      g.connect(this.masterGain!);
      src.start(now + offset);
      src.stop(now + offset + 0.26);
    });
  }

  public playCollectWateringTool() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(210, now + 0.12);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.2);

    // Subtle slosh
    const slosh = ctx.createOscillator();
    slosh.type = 'sine';
    slosh.frequency.setValueAtTime(480, now + 0.08);
    slosh.frequency.linearRampToValueAtTime(380, now + 0.28);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.001, now + 0.08);
    sg.gain.linearRampToValueAtTime(0.04, now + 0.14);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    slosh.connect(sg);
    sg.connect(this.masterGain);
    slosh.start(now + 0.08);
    slosh.stop(now + 0.34);
  }

  public startPouringWater() {
    if (this.isPouringSoundActive) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    this.isPouringSoundActive = true;

    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1150, now);
    filter.Q.setValueAtTime(0.9, now);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.16, now + 0.18);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start(now);

    this.pourSource = src;
    this.pourGain = g;

    // Soil contact splashes
    this.pourSplashTimer = window.setInterval(() => {
      if (!this.isPouringSoundActive || !this.ctx || !this.masterGain) return;
      const t = this.ctx.currentTime;
      const drop = this.ctx.createOscillator();
      drop.type = 'sine';
      const f = 540 + Math.random() * 580;
      drop.frequency.setValueAtTime(f, t);
      drop.frequency.exponentialRampToValueAtTime(f * 1.35, t + 0.045);
      const dg = this.ctx.createGain();
      dg.gain.setValueAtTime(0.001, t);
      dg.gain.linearRampToValueAtTime(0.045, t + 0.008);
      dg.gain.exponentialRampToValueAtTime(0.0008, t + 0.07);
      drop.connect(dg);
      dg.connect(this.masterGain);
      drop.start(t);
      drop.stop(t + 0.08);
    }, 95);
  }

  public stopPouringWater() {
    if (!this.isPouringSoundActive) return;
    this.isPouringSoundActive = false;

    if (this.pourSplashTimer !== null) {
      window.clearInterval(this.pourSplashTimer);
      this.pourSplashTimer = null;
    }

    if (this.ctx && this.pourGain && this.pourSource) {
      const now = this.ctx.currentTime;
      const g = this.pourGain;
      const s = this.pourSource;
      this.pourGain = null;
      this.pourSource = null;
      g.gain.cancelScheduledValues(now);
      g.gain.setValueAtTime(g.gain.value, now);
      g.gain.linearRampToValueAtTime(0.0001, now + 0.15);
      window.setTimeout(() => {
        try {
          s.stop();
          s.disconnect();
          g.disconnect();
        } catch {
          // ignore
        }
      }, 190);
    }
  }

  /**
   * Soft mist hiss and staggered water-droplet pings while holding a vertical wall drip-line valve open.
   */
  public startDripLineWater() {
    if (this.isDripSoundActive) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    this.isDripSoundActive = true;

    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2100, now);
    filter.Q.setValueAtTime(1.4, now);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.065, now + 0.16);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start(now);

    this.dripSource = src;
    this.dripGain = g;

    this.dripDropTimer = window.setInterval(() => {
      if (!this.isDripSoundActive || !this.ctx || !this.masterGain) return;
      const t = this.ctx.currentTime;
      const drop = this.ctx.createOscillator();
      drop.type = 'sine';
      const f = 920 + Math.random() * 640;
      drop.frequency.setValueAtTime(f, t);
      drop.frequency.exponentialRampToValueAtTime(f * 1.28, t + 0.04);
      const dg = this.ctx.createGain();
      dg.gain.setValueAtTime(0.0006, t);
      dg.gain.linearRampToValueAtTime(0.022, t + 0.006);
      dg.gain.exponentialRampToValueAtTime(0.0004, t + 0.065);
      drop.connect(dg);
      dg.connect(this.masterGain);
      drop.start(t);
      drop.stop(t + 0.075);
    }, 140);
  }

  public stopDripLineWater() {
    if (!this.isDripSoundActive) return;
    this.isDripSoundActive = false;

    if (this.dripDropTimer !== null) {
      window.clearInterval(this.dripDropTimer);
      this.dripDropTimer = null;
    }

    if (this.ctx && this.dripGain && this.dripSource) {
      const now = this.ctx.currentTime;
      const g = this.dripGain;
      const s = this.dripSource;
      this.dripGain = null;
      this.dripSource = null;
      g.gain.cancelScheduledValues(now);
      g.gain.setValueAtTime(g.gain.value, now);
      g.gain.linearRampToValueAtTime(0.0001, now + 0.18);
      window.setTimeout(() => {
        try {
          s.stop();
          s.disconnect();
          g.disconnect();
        } catch {
          // ignore
        }
      }, 220);
    }
  }

  public playFlowerBloom() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const notes = [349.23, 440.0, 523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      const t = now + idx * 0.36;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.08, t + 0.18);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 2.4);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 2.5);
    });
  }

  public playPetalFall() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    const hp = ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(2600, now);
    hp.Q.setValueAtTime(1.4, now);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.055, now + 0.25);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 1.4);
    src.connect(hp);
    hp.connect(g);
    g.connect(this.masterGain);
    src.start(now);
    src.stop(now + 1.45);
  }

  public playLetterRiseAndUnfold() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    // Two gentle paper crease unfolds
    [0.05, 0.75].forEach((offset) => {
      const src = ctx.createBufferSource();
      src.buffer = this.getNoiseBuffer(ctx);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1850, now + offset);
      bp.Q.setValueAtTime(1.2, now + offset);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now + offset);
      g.gain.linearRampToValueAtTime(0.09, now + offset + 0.06);
      g.gain.exponentialRampToValueAtTime(0.0008, now + offset + 0.42);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.masterGain!);
      src.start(now + offset);
      src.stop(now + offset + 0.45);
    });
  }

  public playLockedDoor() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    // Mechanical latch clunk + soft two-tone locked indicator chime
    const clunk = ctx.createOscillator();
    clunk.type = 'triangle';
    clunk.frequency.setValueAtTime(115, now);
    clunk.frequency.exponentialRampToValueAtTime(52, now + 0.09);
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.11, now);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    clunk.connect(cg);
    cg.connect(this.masterGain);
    clunk.start(now);
    clunk.stop(now + 0.13);

    [311.13, 233.08].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + 0.06 + i * 0.11);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now + 0.06 + i * 0.11);
      g.gain.linearRampToValueAtTime(0.055, now + 0.08 + i * 0.11);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 0.25 + i * 0.11);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now + 0.06 + i * 0.11);
      osc.stop(now + 0.28 + i * 0.11);
    });
  }

  public playEquipmentToggle() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(780, now + 0.07);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.055, now);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 0.14);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playJournalOpen() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1450, now);
    bp.Q.setValueAtTime(1.1, now);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0008, now);
    g.gain.linearRampToValueAtTime(0.075, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 0.28);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.3);
  }

  public playPageTurn() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2100, now);
    bp.Q.setValueAtTime(1.5, now);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0008, now);
    g.gain.linearRampToValueAtTime(0.06, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 0.2);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.22);
  }

  public playPlantTouch() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(2400, now);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0008, now);
    g.gain.linearRampToValueAtTime(0.038, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 0.22);
    src.connect(hp);
    hp.connect(g);
    g.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.24);
  }

  public playMemoryCue(mood: 'warm' | 'gentle' | 'nostalgic' | 'melancholic') {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    const chords: Record<typeof mood, number[]> = {
      warm: [349.23, 440.0, 523.25, 659.25],
      gentle: [329.63, 392.0, 493.88, 587.33],
      nostalgic: [293.66, 349.23, 440.0, 523.25],
      melancholic: [261.63, 311.13, 392.0, 493.88],
    };

    chords[mood].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.16);
      const lpf = ctx.createBiquadFilter();
      lpf.type = 'lowpass';
      lpf.frequency.setValueAtTime(1100, now);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now + i * 0.16);
      g.gain.linearRampToValueAtTime(0.055, now + i * 0.16 + 0.35);
      g.gain.exponentialRampToValueAtTime(0.0008, now + i * 0.16 + 3.6);
      osc.connect(lpf);
      lpf.connect(g);
      g.connect(this.masterGain!);
      osc.start(now + i * 0.16);
      osc.stop(now + i * 0.16 + 3.8);
    });
  }

  public playLetterFoldClose() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    [0.08, 0.62, 1.15].forEach((offset) => {
      const src = ctx.createBufferSource();
      src.buffer = this.getNoiseBuffer(ctx);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1650, now + offset);
      bp.Q.setValueAtTime(1.2, now + offset);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now + offset);
      g.gain.linearRampToValueAtTime(0.075, now + offset + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0008, now + offset + 0.36);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.masterGain!);
      src.start(now + offset);
      src.stop(now + offset + 0.4);
    });
  }

  public startHeavensGardenResolution() {
    this.setAudioMode('garden');
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    [261.63, 349.23, 440.0, 523.25, 659.25, 783.99].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.2);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now + idx * 0.2);
      g.gain.linearRampToValueAtTime(0.075, now + idx * 0.2 + 0.35);
      g.gain.exponentialRampToValueAtTime(0.0008, now + idx * 0.2 + 4.8);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now + idx * 0.2);
      osc.stop(now + idx * 0.2 + 5.0);
    });
  }

  /**
   * Smoothly sweeps the sanctuary music bus low-pass filter to colour active memories.
   */
  public setMemoryFilterPreset(presetOrMood: string | null, alpha = 0) {
    if (!this.ctx || !this.musicBusFilter) return;
    const baseHz = this.audioMode === 'letter' ? 1650 : 2600;
    let targetHz = baseHz;
    if (presetOrMood && alpha > 0.01) {
      let dippedHz = 860;
      if (
        presetOrMood === 'melancholic' ||
        presetOrMood === 'starlight' ||
        presetOrMood === 'starlight_cool'
      ) {
        dippedHz = 520;
      } else if (presetOrMood === 'nostalgic' || presetOrMood === 'pink_bloom') {
        dippedHz = 680;
      } else if (presetOrMood === 'gentle' || presetOrMood === 'water_light') {
        dippedHz = 820;
      } else {
        dippedHz = 960;
      }
      const clamped = Math.max(0, Math.min(1, alpha));
      targetHz = baseHz + (dippedHz - baseHz) * clamped;
    }
    if (Math.abs(targetHz - this.lastFilterTargetHz) > 8) {
      this.lastFilterTargetHz = targetHz;
      this.musicBusFilter.frequency.setTargetAtTime(targetHz, this.ctx.currentTime, 0.35);
    }
  }

  /**
   * Warm major-9th breath shimmer played once when stepping across the portal into Heaven's Garden.
   */
  public playGardenEntryCue() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const notes = [349.23, 440.0, 523.25, 783.99]; // F4, A4, C5, G5
    notes.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.22);
      const lpf = ctx.createBiquadFilter();
      lpf.type = 'lowpass';
      lpf.frequency.setValueAtTime(1400, now + idx * 0.22);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now + idx * 0.22);
      g.gain.linearRampToValueAtTime(0.055, now + idx * 0.22 + 0.4);
      g.gain.exponentialRampToValueAtTime(0.0006, now + idx * 0.22 + 3.6);
      osc.connect(lpf);
      lpf.connect(g);
      g.connect(this.masterGain!);
      osc.start(now + idx * 0.22);
      osc.stop(now + idx * 0.22 + 3.8);
    });
  }

  public playCompletionResolution() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    [261.63, 329.63, 392.0, 523.25, 659.25].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.14);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now + idx * 0.14);
      g.gain.linearRampToValueAtTime(0.085, now + idx * 0.14 + 0.18);
      g.gain.exponentialRampToValueAtTime(0.0008, now + idx * 0.14 + 3.4);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 3.5);
    });
  }

  public dispose() {
    this.disposed = true;
    this.stopGreenhouseSanctuaryAudio(0.05);
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.masterGain = null;
    this.noiseBuffer = null;
  }
}
