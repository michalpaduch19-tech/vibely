export type StudioSynthTrackId =
  | 'vibely-synth-lofi'
  | 'vibely-synth-midnight'
  | 'vibely-synth-chime'
  | 'vibely-synth-rain'
  | 'vibely-synth-pulse'
  | 'vibely-synth-trap'
  | 'vibely-synth-house'
  | 'vibely-synth-cinema';

export interface StudioSynthTrackPreset {
  id: StudioSynthTrackId;
  key?: 'lofi' | 'midnight' | 'chime' | 'rain' | 'pulse';
  fallbackLabel: string;
  genreLabel: string;
  artist: string;
  license: string;
  durationSeconds: number;
  bpm: number;
  accentHex: string;
}

export const STUDIO_SYNTH_TRACKS: StudioSynthTrackPreset[] = [
  {
    id: 'vibely-synth-lofi',
    key: 'lofi',
    fallbackLabel: 'Lo-Fi Sunset Rhodes',
    genreLabel: 'Lo-fi',
    artist: 'Vibely Sound Lab',
    license: 'Royalty-Free Built-in Studio Audio',
    durationSeconds: 60,
    bpm: 78,
    accentHex: '#A78BFA',
  },
  {
    id: 'vibely-synth-trap',
    fallbackLabel: '808 Night Bounce',
    genreLabel: 'Hip-hop',
    artist: 'Vibely Sound Lab',
    license: 'Royalty-Free Built-in Studio Audio',
    durationSeconds: 60,
    bpm: 132,
    accentHex: '#20D6C7',
  },
  {
    id: 'vibely-synth-house',
    fallbackLabel: 'Neon Rooftop House',
    genreLabel: 'Dance',
    artist: 'Vibely Sound Lab',
    license: 'Royalty-Free Built-in Studio Audio',
    durationSeconds: 60,
    bpm: 124,
    accentHex: '#8B5CF6',
  },
  {
    id: 'vibely-synth-midnight',
    key: 'midnight',
    fallbackLabel: 'Midnight Horizon Pad',
    genreLabel: 'Chill',
    artist: 'Vibely Sound Lab',
    license: 'Royalty-Free Built-in Studio Audio',
    durationSeconds: 60,
    bpm: 64,
    accentHex: '#60A5FA',
  },
  {
    id: 'vibely-synth-cinema',
    fallbackLabel: 'Horizon Epic Strings',
    genreLabel: 'Cinematic',
    artist: 'Vibely Sound Lab',
    license: 'Royalty-Free Built-in Studio Audio',
    durationSeconds: 60,
    bpm: 84,
    accentHex: '#F59E0B',
  },
  {
    id: 'vibely-synth-chime',
    key: 'chime',
    fallbackLabel: 'Crystal Chimes',
    genreLabel: 'Instrumental',
    artist: 'Vibely Sound Lab',
    license: 'Royalty-Free Built-in Studio Audio',
    durationSeconds: 60,
    bpm: 90,
    accentHex: '#34D399',
  },
  {
    id: 'vibely-synth-rain',
    key: 'rain',
    fallbackLabel: 'Warm Soft Rain',
    genreLabel: 'Chill',
    artist: 'Vibely Sound Lab',
    license: 'Royalty-Free Built-in Studio Audio',
    durationSeconds: 60,
    bpm: 72,
    accentHex: '#38BDF8',
  },
  {
    id: 'vibely-synth-pulse',
    key: 'pulse',
    fallbackLabel: 'Minimal Studio Pulse',
    genreLabel: 'Electronic',
    artist: 'Vibely Sound Lab',
    license: 'Royalty-Free Built-in Studio Audio',
    durationSeconds: 60,
    bpm: 108,
    accentHex: '#F472B6',
  },
];

export function isStudioSynthTrackId(trackId?: string): trackId is StudioSynthTrackId {
  return Boolean(trackId && STUDIO_SYNTH_TRACKS.some((t) => t.id === trackId));
}

class StudioAudioSynthController {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private loopTimer: number | null = null;
  private activeNodes: Array<{ stop?: () => void; disconnect: () => void }> = [];
  private currentTrackId: StudioSynthTrackId | null = null;
  private targetVolume = 0.6;
  private step = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx || this.ctx.state === 'closed') {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public getActiveTrackId(): StudioSynthTrackId | null {
    return this.currentTrackId;
  }

  public start(trackId: StudioSynthTrackId, volume = 0.6, fadeInSec = 0.4) {
    if (this.currentTrackId === trackId && this.loopTimer !== null) {
      this.setVolume(volume);
      return;
    }
    this.stopImmediate();

    const ctx = this.ensureContext();
    if (!ctx) return;

    this.currentTrackId = trackId;
    this.targetVolume = Math.min(1, Math.max(0, volume));
    this.step = 0;

    const master = ctx.createGain();
    const now = ctx.currentTime;
    const safeFade = Math.max(0.05, Math.min(8, fadeInSec));
    master.gain.setValueAtTime(0.0001, now);
    master.gain.linearRampToValueAtTime(Math.max(0.001, this.targetVolume * 0.42), now + safeFade);
    master.connect(ctx.destination);
    this.masterGain = master;

    if (trackId === 'vibely-synth-rain') {
      this.startRainTexture(ctx, master);
    }

    const intervalMs =
      trackId === 'vibely-synth-trap'
        ? 227
        : trackId === 'vibely-synth-house'
          ? 242
          : trackId === 'vibely-synth-pulse'
            ? 275
            : trackId === 'vibely-synth-chime'
              ? 420
              : trackId === 'vibely-synth-cinema'
                ? 1100
                : trackId === 'vibely-synth-midnight'
                  ? 1400
                  : 680;

    const triggerTick = () => {
      if (!this.ctx || !this.masterGain || this.currentTrackId !== trackId) return;
      this.playPatternStep(this.ctx, this.masterGain, trackId, this.step);
      this.step += 1;
    };

    triggerTick();
    this.loopTimer = window.setInterval(triggerTick, intervalMs);
  }

  public setVolume(volume: number) {
    this.targetVolume = Math.min(1, Math.max(0, volume));
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(Math.max(0.0001, this.targetVolume * 0.42), now, 0.08);
  }

  public stop(fadeOutSec = 0.2) {
    if (!this.ctx || !this.masterGain) {
      this.stopImmediate();
      return;
    }
    if (this.loopTimer !== null) {
      window.clearInterval(this.loopTimer);
      this.loopTimer = null;
    }
    const ctx = this.ctx;
    const master = this.masterGain;
    const safeFade = Math.max(0.04, Math.min(5, fadeOutSec));
    const now = ctx.currentTime;
    try {
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(master.gain.value, now);
      master.gain.linearRampToValueAtTime(0.0001, now + safeFade);
    } catch {
      // ignore gain automation errors on teardown
    }
    this.currentTrackId = null;
    window.setTimeout(() => {
      if (this.currentTrackId === null) {
        this.cleanupNodes();
      }
    }, safeFade * 1000 + 60);
  }

  private stopImmediate() {
    if (this.loopTimer !== null) {
      window.clearInterval(this.loopTimer);
      this.loopTimer = null;
    }
    this.currentTrackId = null;
    this.cleanupNodes();
  }

  private cleanupNodes() {
    for (const node of this.activeNodes) {
      try {
        node.stop?.();
      } catch {
        // ignore
      }
      try {
        node.disconnect();
      } catch {
        // ignore
      }
    }
    this.activeNodes = [];
    if (this.masterGain) {
      try {
        this.masterGain.disconnect();
      } catch {
        // ignore
      }
      this.masterGain = null;
    }
  }

  private startRainTexture(ctx: AudioContext, master: GainNode) {
    const bufferSize = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.03 * white) / 1.03;
      lastOut = data[i];
      data[i] *= 1.8;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 950;
    filter.Q.value = 0.7;

    const rainGain = ctx.createGain();
    rainGain.gain.value = 0.35;

    noise.connect(filter);
    filter.connect(rainGain);
    rainGain.connect(master);
    noise.start();
    this.activeNodes.push(noise, filter, rainGain);
  }

  private playPatternStep(
    ctx: AudioContext,
    master: GainNode,
    trackId: StudioSynthTrackId,
    step: number
  ) {
    const now = ctx.currentTime;

    if (trackId === 'vibely-synth-lofi') {
      const chords = [
        [261.63, 329.63, 392.0, 493.88], // Cmaj7
        [220.0, 261.63, 329.63, 392.0], // Am7
        [174.61, 220.0, 261.63, 329.63], // Fmaj7
        [196.0, 246.94, 293.66, 349.23], // G7
      ];
      if (step % 2 === 0) {
        const chord = chords[Math.floor(step / 2) % chords.length];
        chord.forEach((freq, idx) => {
          this.triggerTone(ctx, master, freq, now + idx * 0.03, 1.15, 'triangle', 0.14);
        });
      }
      const bass = chords[Math.floor(step / 2) % chords.length][0] / 2;
      this.triggerTone(ctx, master, bass, now, 0.52, 'sine', 0.24);
      return;
    }

    if (trackId === 'vibely-synth-midnight') {
      const pads = [
        [146.83, 220.0, 293.66, 349.23], // Dm7
        [130.81, 196.0, 261.63, 329.63], // Cmaj
        [116.54, 174.61, 233.08, 293.66], // Bbmaj7
        [110.0, 164.81, 220.0, 261.63], // Am
      ];
      const chord = pads[step % pads.length];
      chord.forEach((freq) => {
        this.triggerTone(ctx, master, freq, now, 1.85, 'sine', 0.15);
      });
      return;
    }

    if (trackId === 'vibely-synth-chime') {
      const notes = [523.25, 659.25, 783.99, 987.77, 1046.5, 783.99, 659.25, 587.33];
      const freq = notes[step % notes.length];
      this.triggerTone(ctx, master, freq, now, 0.85, 'sine', 0.2);
      if (step % 4 === 0) {
        this.triggerTone(ctx, master, freq / 2, now, 1.4, 'triangle', 0.12);
      }
      return;
    }

    if (trackId === 'vibely-synth-rain') {
      if (step % 3 === 0) {
        const drops = [392.0, 440.0, 523.25, 329.63];
        const freq = drops[(step / 3) % drops.length];
        this.triggerTone(ctx, master, freq, now, 1.25, 'sine', 0.11);
      }
      return;
    }

    if (trackId === 'vibely-synth-pulse') {
      const arp = [220, 261.63, 329.63, 392, 329.63, 261.63, 246.94, 293.66];
      const freq = arp[step % arp.length];
      this.triggerTone(ctx, master, freq, now, 0.22, 'triangle', 0.18);
      if (step % 4 === 0) {
        this.triggerTone(ctx, master, 110, now, 0.25, 'sine', 0.34);
      }
      return;
    }

    if (trackId === 'vibely-synth-trap') {
      const bassNotes = [55, 55, 55, 55, 65.41, 65.41, 49, 49];
      const stepInBar = step % 8;
      if (stepInBar === 0 || stepInBar === 3 || stepInBar === 6) {
        this.triggerKick(ctx, master, now, bassNotes[Math.floor(step / 2) % bassNotes.length]);
      }
      if (stepInBar === 4) {
        this.triggerSnare(ctx, master, now, 0.2);
      }
      this.triggerHat(ctx, master, now, step % 2 === 0 ? 0.08 : 0.05);
      if (step % 2 === 0) {
        const melody = [329.63, 392, 440, 392, 329.63, 293.66, 261.63, 293.66];
        this.triggerTone(ctx, master, melody[(step / 2) % melody.length], now, 0.3, 'triangle', 0.1);
      }
      return;
    }

    if (trackId === 'vibely-synth-house') {
      const stepInBar = step % 8;
      if (stepInBar % 2 === 0) {
        this.triggerKick(ctx, master, now, 58);
      } else {
        this.triggerHat(ctx, master, now, 0.09);
      }
      const chords = [
        [220, 261.63, 329.63],
        [174.61, 220, 261.63],
        [196, 246.94, 293.66],
        [164.81, 196, 246.94],
      ];
      if (stepInBar === 0 || stepInBar === 3 || stepInBar === 6) {
        const chord = chords[Math.floor(step / 8) % chords.length];
        chord.forEach((f) => this.triggerTone(ctx, master, f, now, 0.28, 'sawtooth', 0.055));
      }
      const bass = chords[Math.floor(step / 8) % chords.length][0] / 2;
      if (stepInBar % 2 === 1) {
        this.triggerTone(ctx, master, bass, now, 0.2, 'triangle', 0.24);
      }
      return;
    }

    if (trackId === 'vibely-synth-cinema') {
      const strings = [
        [130.81, 196.0, 261.63, 311.13], // Cm
        [116.54, 174.61, 233.08, 293.66], // Bb
        [103.83, 155.56, 207.65, 261.63], // Ab
        [98.0, 146.83, 196.0, 246.94], // G
      ];
      const chord = strings[step % strings.length];
      chord.forEach((freq, i) => {
        this.triggerTone(ctx, master, freq, now + i * 0.04, 1.5, 'sawtooth', 0.06);
        this.triggerTone(ctx, master, freq, now, 1.65, 'sine', 0.12);
      });
      if (step % 2 === 0) {
        this.triggerKick(ctx, master, now, 48);
      }
    }
  }

  private triggerKick(ctx: AudioContext, master: GainNode, startTime: number, endFreq = 50) {
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(32, endFreq), startTime + 0.12);
    env.gain.setValueAtTime(0.4, startTime);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.28);
    osc.connect(env);
    env.connect(master);
    osc.start(startTime);
    osc.stop(startTime + 0.3);
  }

  private triggerSnare(ctx: AudioContext, master: GainNode, startTime: number, peak = 0.18) {
    const bufferSize = Math.floor(ctx.sampleRate * 0.14);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1800;
    const env = ctx.createGain();
    env.gain.setValueAtTime(peak, startTime);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.14);
    src.connect(filter);
    filter.connect(env);
    env.connect(master);
    src.start(startTime);
    src.stop(startTime + 0.15);
  }

  private triggerHat(ctx: AudioContext, master: GainNode, startTime: number, peak = 0.06) {
    const bufferSize = Math.floor(ctx.sampleRate * 0.045);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 6500;
    const env = ctx.createGain();
    env.gain.setValueAtTime(peak, startTime);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.045);
    src.connect(filter);
    filter.connect(env);
    env.connect(master);
    src.start(startTime);
    src.stop(startTime + 0.05);
  }

  private triggerTone(
    ctx: AudioContext,
    master: GainNode,
    freq: number,
    startTime: number,
    durationSec: number,
    type: OscillatorType,
    peakGain: number
  ) {
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(peakGain, startTime + Math.min(0.08, durationSec * 0.2));
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);

    osc.connect(env);
    env.connect(master);
    osc.start(startTime);
    osc.stop(startTime + durationSec + 0.03);
  }
}

export const studioAudioSynth = new StudioAudioSynthController();
