import type { BiomeId } from '../worldData';

type MusicScene = 'camp' | BiomeId;

const AMBIENCE = {
  camp: { root: 65.41, steps: [0, 7, 12, 9, 4, 7, 2, 0], beat: 1.6, voice: 'triangle', ring: 1.5 },
  old_mine: { root: 49, steps: [0, 7, 3, 12, 10, 5, 7, 3], beat: 2.5, voice: 'sine', ring: 0.75 },
  crystal_grotto: { root: 73.42, steps: [0, 7, 14, 9, 4, 16, 12, 7], beat: 2.1, voice: 'sine', ring: 2.4 },
  ancient_depths: { root: 36.71, steps: [0, 3, 7, 5, 12, 3, 10, 0], beat: 2.9, voice: 'sine', ring: 1.65 },
} as const;
const FADE_TIME = 0.95;

interface MusicBed {
  scene: MusicScene;
  boss: boolean;
  gain: GainNode;
  drones: OscillatorNode[];
  nextBeat: number;
  step: number;
}

class AudioSynthesizer {
  private ctx: AudioContext | null = null;
  private effectsBus: GainNode | null = null;
  private bed: MusicBed | null = null;
  private scene: MusicScene = 'camp';
  private boss = false;
  private scheduler: number | undefined;
  private noiseBuffer: AudioBuffer | null = null;
  public isMuted = this.readMute('aurum_depths_muted');
  public musicMuted = this.readMute('aurum_depths_music_muted');
  public effectsMuted = this.readMute('aurum_depths_effects_muted');

  private readMute(key: string) {
    try {
      return localStorage.getItem(key) === 'true';
    } catch {
      return false;
    }
  }

  enableAudio = () => {
    if (this.isMuted || (this.musicMuted && this.effectsMuted)) return;
    if (!this.ctx) {
      const Audio = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Audio) return;
      this.ctx = new Audio();
      this.effectsBus = this.ctx.createGain();
      this.effectsBus.gain.value = this.effectsMuted ? 0 : 1;
      this.effectsBus.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'running') this.syncMusic();
    else void this.ctx.resume().then(() => this.syncMusic()).catch(() => undefined);
  };

  setMusicScene(scene: MusicScene, boss = false) {
    this.scene = scene;
    this.boss = boss;
    this.syncMusic();
  }

  private syncMusic() {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const scene = this.isMuted || this.musicMuted ? null : this.scene;
    if (this.bed?.scene === scene && this.bed.boss === this.boss) return;
    const now = ctx.currentTime;
    const previous = this.bed;
    const fade = scene ? FADE_TIME : 0.06;
    if (previous) {
      previous.gain.gain.cancelScheduledValues(now);
      previous.gain.gain.setTargetAtTime(0, now, fade / 5);
      previous.drones.forEach((drone) => drone.stop(now + fade));
      previous.drones[0].onended = () => previous.gain.disconnect();
    }
    this.bed = null;
    if (!scene) {
      window.clearInterval(this.scheduler);
      this.scheduler = undefined;
      return;
    }

    const profile = AMBIENCE[scene];
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.setTargetAtTime(1, now, FADE_TIME / 5);
    gain.connect(ctx.destination);
    const drones = [
      this.drone(gain, profile.root, 0.027, 'sine'),
      this.drone(gain, profile.root * 1.5, 0.011, 'triangle'),
    ];
    if (this.boss) drones.push(this.drone(gain, profile.root * 2 ** (1 / 12), 0.014, 'triangle'));
    this.bed = { scene, boss: this.boss, gain, drones, nextBeat: now + 0.24, step: 0 };
    this.scheduleMusic();
    this.scheduler ??= window.setInterval(this.scheduleMusic, 160);
  }

  private drone(output: AudioNode, frequency: number, volume: number, type: OscillatorType) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = frequency;
    gain.gain.value = volume;
    osc.connect(gain).connect(output);
    osc.start();
    return osc;
  }

  private scheduleMusic = () => {
    const bed = this.bed;
    const ctx = this.ctx;
    if (!bed || !ctx || ctx.state !== 'running') return;
    const profile = AMBIENCE[bed.scene];
    const now = ctx.currentTime;
    bed.nextBeat = Math.max(bed.nextBeat, now);
    const beat = profile.beat / (bed.boss ? 2 : 1);
    while (bed.nextBeat < now + 0.32) {
      const step = bed.step++;
      const at = bed.nextBeat;
      const pitch = profile.root * 2 ** (profile.steps[step % profile.steps.length] / 12);
      if (!bed.boss || step % 2 === 0) {
        const note = pitch * (bed.scene === 'crystal_grotto' ? 8 : 4);
        this.tone(bed.gain, at, note, profile.ring, 0.029, profile.voice, bed.scene === 'old_mine' ? note * 0.88 : note);
        if (bed.scene === 'crystal_grotto') this.tone(bed.gain, at + 0.04, note * 2.01, 1.08, 0.011, 'sine');
      }
      if (bed.boss || bed.scene === 'ancient_depths') {
        this.tone(bed.gain, at, profile.root * 1.5, 0.64, 0.038, 'sine', profile.root, 0.07);
      }
      bed.nextBeat += beat;
    }
  };

  private tone(output: AudioNode, at: number, frequency: number, duration: number, volume: number, type: OscillatorType, end = frequency, attack = 0.016) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, at);
    if (end !== frequency) osc.frequency.exponentialRampToValueAtTime(end, at + duration);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(volume, at + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    osc.connect(gain).connect(output);
    osc.start(at);
    osc.stop(at + duration);
  }

  private updateMute(key: string, muted: boolean) {
    try {
      localStorage.setItem(key, String(muted));
    } catch {
      // The in-memory setting still applies when storage is unavailable.
    }
    if (this.ctx && this.effectsBus) this.effectsBus.gain.setTargetAtTime(this.isMuted || this.effectsMuted ? 0 : 1, this.ctx.currentTime, 0.015);
    this.syncMusic();
    if (!muted) this.enableAudio();
    return muted;
  }

  toggleMute() {
    return this.updateMute('aurum_depths_muted', this.isMuted = !this.isMuted);
  }

  toggleMusic() {
    return this.updateMute('aurum_depths_music_muted', this.musicMuted = !this.musicMuted);
  }

  toggleEffects() {
    return this.updateMute('aurum_depths_effects_muted', this.effectsMuted = !this.effectsMuted);
  }

  private effect() {
    if (this.isMuted || this.effectsMuted) return null;
    this.enableAudio();
    return this.ctx?.state === 'running' ? this.effectsBus : null;
  }

  private rumble(output: AudioNode, duration: number, cutoff: number, volume: number) {
    const ctx = this.ctx!;
    if (!this.noiseBuffer) {
      this.noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const samples = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    }
    const now = ctx.currentTime;
    const source = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    source.buffer = this.noiseBuffer;
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, now);
    filter.frequency.exponentialRampToValueAtTime(45, now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    source.connect(filter).connect(gain).connect(output);
    source.start(now, 0, duration);
  }

  playClawOpen() {
    const bus = this.effect();
    if (!bus) return;
    const now = this.ctx!.currentTime;
    this.tone(bus, now, 440, 0.048, 0.08, 'triangle', 780, 0.003);
    this.tone(bus, now + 0.025, 1060, 0.057, 0.035, 'sine');
  }

  playPerkPick() {
    const bus = this.effect();
    if (!bus) return;
    const now = this.ctx!.currentTime;
    [392, 587.33, 783.99, 987.77].forEach((hz, i) => this.tone(bus, now + i * 0.058, hz, 0.42, 0.085, 'triangle'));
  }

  playBatKnockback() {
    const bus = this.effect();
    if (!bus) return;
    const now = this.ctx!.currentTime;
    this.tone(bus, now, 1320, 0.11, 0.08, 'triangle', 570, 0.005);
    this.tone(bus, now + 0.035, 210, 0.22, 0.11, 'sine', 72);
  }

  playGasIgnite() {
    const bus = this.effect();
    if (!bus) return;
    this.rumble(bus, 0.49, 1800, 0.33);
    this.tone(bus, this.ctx!.currentTime, 190, 0.36, 0.14, 'triangle', 41);
  }

  playBossHit() {
    const bus = this.effect();
    if (!bus) return;
    const now = this.ctx!.currentTime;
    this.tone(bus, now, 350, 0.46, 0.105, 'triangle', 156, 0.004);
    this.tone(bus, now, 68, 0.38, 0.16, 'sine', 29);
  }

  playBossDefeat() {
    this.playBossHit();
    const bus = this.effect();
    if (!bus) return;
    const now = this.ctx!.currentTime;
    this.rumble(bus, 0.84, 520, 0.24);
    [146.83, 220, 293.66, 440].forEach((hz, i) => this.tone(bus, now + 0.1 + i * 0.09, hz, 0.67, 0.11, 'triangle'));
  }

  playRockfall() {
    const bus = this.effect();
    if (!bus) return;
    this.rumble(bus, 0.67, 330, 0.3);
    const now = this.ctx!.currentTime;
    [105, 80, 55].forEach((hz, i) => this.tone(bus, now + i * 0.085, hz, 0.21, 0.13, 'triangle', hz * 0.55));
  }

  playGold() {
    const bus = this.effect();
    if (!bus || !this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(587.33, now);
    osc.frequency.setValueAtTime(880, now + 0.08);

    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.35);

    osc.connect(gain);
    gain.connect(bus);

    osc.start(now);
    osc.stop(now + 0.35);
  }

  playDiamond() {
    const bus = this.effect();
    if (!bus || !this.ctx) return;

    const now = this.ctx.currentTime;
    
    const notes = [987.77, 1318.51, 1975.53];
    const dur = 0.07;

    notes.forEach((freq, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * dur);

      gain.gain.setValueAtTime(0.1, now + idx * dur);
      gain.gain.exponentialRampToValueAtTime(0.01, now + idx * dur + 0.15);

      osc.connect(gain);
      gain.connect(bus);

      osc.start(now + idx * dur);
      osc.stop(now + idx * dur + 0.15);
    });
  }

  playStone() {
    const bus = this.effect();
    if (!bus || !this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(120, now);
    osc.frequency.exponentialRampToValueAtTime(40, now + 0.2);

    gain.gain.setValueAtTime(0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.25);

    osc.connect(gain);
    gain.connect(bus);

    osc.start(now);
    osc.stop(now + 0.25);
  }

  playWhoosh() {
    const bus = this.effect();
    if (!bus || !this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(350, now);
    osc.frequency.exponentialRampToValueAtTime(120, now + 0.38);

    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);

    osc.connect(gain);
    gain.connect(bus);

    osc.start(now);
    osc.stop(now + 0.4);
  }

  playTick() {
    const bus = this.effect();
    if (!bus || !this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1200, now);

    gain.gain.setValueAtTime(0.02, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.02);

    osc.connect(gain);
    gain.connect(bus);

    osc.start(now);
    osc.stop(now + 0.02);
  }

  playClawClose() {
    const bus = this.effect();
    if (!bus || !this.ctx) return;

    const now = this.ctx.currentTime;
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc1.type = 'sawtooth';
    osc1.frequency.setValueAtTime(220, now);
    osc1.frequency.exponentialRampToValueAtTime(440, now + 0.06);

    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(380, now);

    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.08);

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(bus);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.08);
    osc2.stop(now + 0.08);
  }

  playExplosion() {
    const bus = this.effect();
    if (!bus || !this.ctx) return;

    const now = this.ctx.currentTime;
    const bufferSize = this.ctx.sampleRate * 0.8;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);

    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noiseNode = this.ctx.createBufferSource();
    noiseNode.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(800, now);
    filter.frequency.exponentialRampToValueAtTime(10, now + 0.7);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.4, now);
    gain.gain.linearRampToValueAtTime(0.2, now + 0.1);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.75);

    noiseNode.connect(filter);
    filter.connect(gain);
    gain.connect(bus);

    noiseNode.start(now);
    noiseNode.stop(now + 0.8);

    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(90, now);
    osc.frequency.linearRampToValueAtTime(10, now + 0.6);
    oscGain.gain.setValueAtTime(0.3, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);

    osc.connect(oscGain);
    oscGain.connect(bus);
    osc.start(now);
    osc.stop(now + 0.6);
  }

  playMystery() {
    const bus = this.effect();
    if (!bus || !this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(300, now);
    osc.frequency.linearRampToValueAtTime(600, now + 0.15);
    osc.frequency.linearRampToValueAtTime(900, now + 0.3);

    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.35);

    osc.connect(gain);
    gain.connect(bus);

    osc.start(now);
    osc.stop(now + 0.35);
  }

  playPurchase() {
    const bus = this.effect();
    if (!bus || !this.ctx) return;

    const now = this.ctx.currentTime;
    
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain1 = this.ctx.createGain();
    const gain2 = this.ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(1200, now);
    osc1.frequency.setValueAtTime(1500, now + 0.08);

    gain1.gain.setValueAtTime(0.1, now);
    gain1.gain.exponentialRampToValueAtTime(0.01, now + 0.35);

    osc1.connect(gain1);
    gain1.connect(bus);
    osc1.start(now);
    osc1.stop(now + 0.35);

    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(900, now + 0.05);
    osc2.frequency.setValueAtTime(1800, now + 0.12);

    gain2.gain.setValueAtTime(0.08, now + 0.05);
    gain2.gain.exponentialRampToValueAtTime(0.01, now + 0.4);

    osc2.connect(gain2);
    gain2.connect(bus);
    osc2.start(now + 0.05);
    osc2.stop(now + 0.4);
  }

  playQuota() {
    const bus = this.effect();
    if (!bus || !this.ctx) return;
    const ctx = this.ctx;
    [523.25, 659.25, 1046.5].forEach((frequency, index) => {
      const start = ctx.currentTime + index * 0.075;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(frequency, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.12, start + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.34);
      osc.connect(gain);
      gain.connect(bus);
      osc.start(start);
      osc.stop(start + 0.35);
    });
  }

  playWin() {
    const bus = this.effect();
    if (!bus || !this.ctx) return;

    const now = this.ctx.currentTime;
    const notes = [261.63, 329.63, 392.00, 523.25, 659.25, 783.99, 1046.50];
    const tempo = 0.12;

    notes.forEach((freq, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * tempo);

      gain.gain.setValueAtTime(0.12 - (idx * 0.005), now + idx * tempo);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * tempo + 0.4);

      osc.connect(gain);
      gain.connect(bus);

      osc.start(now + idx * tempo);
      osc.stop(now + idx * tempo + 0.45);
    });
  }

  playLose() {
    const bus = this.effect();
    if (!bus || !this.ctx) return;

    const now = this.ctx.currentTime;
    const notes = [392.00, 370.00, 349.23, 311.13, 261.63, 196.00];
    const tempo = 0.18;

    notes.forEach((freq, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * tempo);

      osc.frequency.linearRampToValueAtTime(freq * 0.9, now + idx * tempo + 0.2);

      gain.gain.setValueAtTime(0.12, now + idx * tempo);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * tempo + 0.35);

      osc.connect(gain);
      gain.connect(bus);

      osc.start(now + idx * tempo);
      osc.stop(now + idx * tempo + 0.4);
    });
  }
}

export const sounds = new AudioSynthesizer();
