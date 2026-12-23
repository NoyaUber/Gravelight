/** Everything you hear is synthesised here; there are no audio files. */

export type SfxName =
  | "swing"
  | "hit"
  | "crit"
  | "kill"
  | "hurt"
  | "dash"
  | "bolt"
  | "foeBolt"
  | "boom"
  | "coin"
  | "gem"
  | "heal"
  | "chest"
  | "key"
  | "level"
  | "pick"
  | "stairs"
  | "roar"
  | "death"
  | "denied"
  | "smash"
  | "thrust"
  | "cleave"
  | "stab"
  | "draw"
  | "shoot"
  | "cast"
  | "swap"
  | "guard"
  | "ult"
  | "zap"
  | "freeze"
  | "learn";

// Natural-minor steps in semitones, used by the dungeon music.
const MINOR = [0, 2, 3, 5, 7, 8, 10, 12, 14, 15];
const BASS_LINE = [0, 0, 5, 3, 0, 0, 4, 4];
const ARPEGGIO = [0, 2, 4, 7, 4, 2, 6, 4, 0, 2, 5, 7, 9, 7, 4, 2];

export class Sound {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private music: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private timer = 0;
  private step = 0;
  private nextAt = 0;
  private root = 110;
  private tense = false;
  private lastPlayed = new Map<SfxName, number>();
  muted = false;

  /** Browsers only allow audio after a user gesture, so this runs on the first one. */
  unlock() {
    if (!this.ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      try {
        this.ctx = new Ctor();
      } catch {
        return;
      }
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.5;
      this.master.connect(this.ctx.destination);
      this.music = this.ctx.createGain();
      this.music.gain.value = 0;
      this.music.connect(this.master);
      const length = this.ctx.sampleRate * 0.5;
      this.noise = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (this.ctx && this.master) this.master.gain.setTargetAtTime(muted ? 0 : 0.5, this.ctx.currentTime, 0.02);
  }

  startMusic(root: number, tense: boolean) {
    this.root = root;
    this.tense = tense;
    if (!this.ctx || !this.music) return;
    this.music.gain.setTargetAtTime(0.32, this.ctx.currentTime, 0.4);
    if (!this.timer) {
      this.nextAt = this.ctx.currentTime + 0.1;
      this.timer = window.setInterval(() => this.schedule(), 90);
    }
  }

  duckMusic(quiet: boolean) {
    if (this.ctx && this.music) this.music.gain.setTargetAtTime(quiet ? 0.08 : 0.32, this.ctx.currentTime, 0.2);
  }

  stopMusic() {
    if (this.ctx && this.music) this.music.gain.setTargetAtTime(0, this.ctx.currentTime, 0.3);
    window.clearInterval(this.timer);
    this.timer = 0;
  }

  dispose() {
    this.stopMusic();
    void this.ctx?.close().catch(() => undefined);
    this.ctx = null;
  }

  private schedule() {
    const ctx = this.ctx;
    if (!ctx || !this.music) return;
    // If the tab slept, skip ahead rather than rushing through missed notes.
    if (this.nextAt < ctx.currentTime - 0.3) this.nextAt = ctx.currentTime + 0.05;
    const beat = this.tense ? 0.15 : 0.23;
    while (this.nextAt < ctx.currentTime + 0.25) {
      const s = this.step++;
      const note = (degree: number, octave: number) => this.root * 2 ** (octave + MINOR[degree % MINOR.length] / 12);
      const bass = BASS_LINE[Math.floor(s / 8) % BASS_LINE.length];
      if (s % 8 === 0) this.tone(this.nextAt, "triangle", note(bass, -1), note(bass, -1), beat * 7, 0.5, this.music);
      if (this.tense && s % 4 === 2) this.tone(this.nextAt, "square", note(bass, 0), note(bass, 0), beat * 0.7, 0.09, this.music);
      // Leave gaps in the melody so it breathes under long play sessions.
      const phrase = Math.floor(s / 32) % 4;
      if (this.tense || (phrase !== 3 && s % 2 === 0)) {
        const degree = ARPEGGIO[(s + phrase * 3) % ARPEGGIO.length];
        this.tone(this.nextAt, "square", note(degree, 1), note(degree, 1), beat * 1.6, 0.055, this.music);
      }
      if (s % 4 === 0) this.hiss(this.nextAt, 0.03, this.tense ? 0.09 : 0.03, 6000, this.music);
      this.nextAt += beat;
    }
  }

  private tone(at: number, type: OscillatorType, from: number, to: number, dur: number, vol: number, out?: AudioNode) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, at);
    if (to !== from) osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), at + dur);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.linearRampToValueAtTime(vol, at + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    osc.connect(gain).connect(out ?? this.master!);
    osc.start(at);
    osc.stop(at + dur + 0.02);
  }

  private hiss(at: number, dur: number, vol: number, freq: number, out?: AudioNode) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    src.buffer = this.noise;
    filter.type = "bandpass";
    filter.frequency.value = freq;
    filter.Q.value = 0.8;
    gain.gain.setValueAtTime(vol, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    src.connect(filter).connect(gain).connect(out ?? this.master!);
    src.start(at, Math.random() * 0.2);
    src.stop(at + dur + 0.02);
  }

  play(name: SfxName) {
    const ctx = this.ctx;
    if (!ctx || !this.master || this.muted || ctx.state !== "running") return;
    const t = ctx.currentTime;
    // Several identical sounds in one frame would only add up to a loud click.
    if (t - (this.lastPlayed.get(name) ?? -1) < 0.035) return;
    this.lastPlayed.set(name, t);
    const jitter = 0.94 + Math.random() * 0.12;
    const notes = (freqs: number[], gap: number, dur: number, vol: number, type: OscillatorType = "square") =>
      freqs.forEach((f, i) => this.tone(t + i * gap, type, f, f, dur, vol));

    switch (name) {
      case "swing":
        this.hiss(t, 0.11, 0.3, 2300 * jitter);
        break;
      case "thrust":
        this.hiss(t, 0.09, 0.34, 1600 * jitter);
        this.tone(t, "triangle", 320, 520, 0.07, 0.08);
        break;
      case "cleave":
        this.hiss(t, 0.24, 0.42, 900 * jitter);
        this.tone(t, "sine", 150, 60, 0.22, 0.24);
        break;
      case "stab":
        this.hiss(t, 0.06, 0.24, 3400 * jitter);
        break;
      case "draw":
        this.tone(t, "sawtooth", 90, 150, 0.3, 0.05);
        break;
      case "shoot":
        this.tone(t, "triangle", 520 * jitter, 150, 0.12, 0.3);
        this.hiss(t, 0.1, 0.22, 3000);
        break;
      case "cast":
        this.tone(t, "sine", 420 * jitter, 920, 0.16, 0.2);
        this.tone(t, "square", 840 * jitter, 620, 0.1, 0.05);
        break;
      case "guard":
        this.tone(t, "triangle", 740 * jitter, 520, 0.2, 0.3);
        this.hiss(t, 0.08, 0.3, 4200);
        break;
      case "ult":
        this.tone(t, "sawtooth", 110, 660, 0.35, 0.2);
        notes([523, 784, 1047], 0.09, 0.3, 0.16);
        this.hiss(t, 0.5, 0.4, 900);
        break;
      case "zap":
        this.tone(t, "square", 1400 * jitter, 180, 0.16, 0.16);
        this.hiss(t, 0.2, 0.5, 5200);
        break;
      case "freeze":
        notes([1568, 1319, 2093], 0.04, 0.22, 0.09, "triangle");
        this.hiss(t, 0.2, 0.3, 6500);
        break;
      case "learn":
        notes([440, 659, 880], 0.055, 0.2, 0.14);
        break;
      case "swap":
        notes([330, 494], 0.045, 0.07, 0.13);
        break;
      case "hit":
        this.hiss(t, 0.07, 0.5, 900 * jitter);
        this.tone(t, "square", 220 * jitter, 90, 0.08, 0.2);
        break;
      case "crit":
        this.hiss(t, 0.1, 0.6, 1500);
        this.tone(t, "square", 620, 150, 0.14, 0.24);
        break;
      case "kill":
        this.hiss(t, 0.18, 0.42, 500);
        this.tone(t, "triangle", 300 * jitter, 60, 0.2, 0.4);
        break;
      case "hurt":
        this.tone(t, "sawtooth", 260, 70, 0.22, 0.32);
        this.hiss(t, 0.12, 0.4, 700);
        break;
      case "dash":
        this.hiss(t, 0.18, 0.32, 1300);
        this.tone(t, "sine", 260, 620, 0.12, 0.14);
        break;
      case "bolt":
        this.tone(t, "sawtooth", 700 * jitter, 180, 0.2, 0.16);
        this.hiss(t, 0.2, 0.26, 1000);
        break;
      case "foeBolt":
        this.tone(t, "triangle", 420 * jitter, 240, 0.16, 0.2);
        break;
      case "boom":
        this.hiss(t, 0.4, 0.8, 220);
        this.tone(t, "sine", 120, 34, 0.4, 0.6);
        break;
      case "smash":
        this.hiss(t, 0.14, 0.4, 2800 * jitter);
        this.tone(t, "square", 480 * jitter, 200, 0.06, 0.1);
        break;
      case "coin":
        notes([988, 1319], 0.055, 0.12, 0.12);
        break;
      case "gem":
        this.tone(t, "sine", 860 * jitter, 1240 * jitter, 0.08, 0.13);
        break;
      case "heal":
        notes([523, 659, 784], 0.06, 0.16, 0.16, "triangle");
        break;
      case "chest":
        notes([392, 494, 587, 784], 0.08, 0.2, 0.13);
        break;
      case "key":
        notes([659, 784, 988, 1319], 0.09, 0.24, 0.14);
        break;
      case "level":
        notes([392, 523, 659, 784, 1047], 0.075, 0.3, 0.15);
        break;
      case "pick":
        notes([523, 784], 0.06, 0.18, 0.14);
        break;
      case "stairs":
        notes([440, 392, 330, 262, 196], 0.1, 0.26, 0.18, "triangle");
        break;
      case "roar":
        this.tone(t, "sawtooth", 150, 48, 0.8, 0.42);
        this.hiss(t, 0.8, 0.5, 300);
        break;
      case "death":
        notes([330, 294, 262, 196, 131], 0.16, 0.42, 0.22, "triangle");
        break;
      case "denied":
        notes([165, 139], 0.09, 0.12, 0.14);
        break;
    }
  }
}
