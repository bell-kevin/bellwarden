import type { MusicId, Sfx } from '../game/game.ts';

// Quiet, user-activated bell motifs, synthesized locally.
const themes: Record<MusicId, number[]> = {
  village: [0, 7, 12, 11, 7, 4, 2, 7],
  vale: [4, 7, 12, 14, 16, 12, 7, 2],
  house: [12, 9, 4, 0, 2, 4, 7, 9],
  dungeon: [0, 3, 5, 7, 10, 7, 5, 3],
  cistern: [0, 7, 8, 7, 12, 15, 8, 5],
  spire: [7, 0, 12, 5, 8, 3, 10, 7],
  boss: [0, 7, 0, 3, 0, 8, 0, 5],
  title: [0, 4, 7, 11],
  ending: [0, 4, 7, 12, 16, 14, 11, 12],
};

export class Sound {
  private audio?: AudioContext;
  private next = 0;
  private index = 0;
  private theme: MusicId = 'village';
  enabled = false;

  toggle() {
    if (!this.audio) this.audio = new AudioContext();
    this.enabled = !this.enabled;
    if (this.enabled) {
      void this.audio.resume();
      this.play('ring');
    } else void this.audio.suspend();
  }

  private tone(freq: number, end: number, length: number, volume: number, delay = 0) {
    if (!this.audio || !this.enabled) return;
    const ctx = this.audio,
      start = ctx.currentTime + delay;
    const osc = ctx.createOscillator(),
      gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, start);
    osc.frequency.exponentialRampToValueAtTime(end, start + length);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.009);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + length);
  }

  tick(theme: MusicId) {
    if (!this.audio || !this.enabled) return;
    if (theme !== this.theme) {
      this.index = 0;
      this.next = 0;
      this.theme = theme;
    }
    if (this.audio.currentTime < this.next) return;
    const notes = themes[theme],
      base = theme === 'boss' ? 110 : 220;
    const freq = base * 2 ** (notes[this.index] / 12);
    this.tone(freq, freq, 1.1, 0.032);
    if (this.index % 4 === 0) this.tone(base / 2, base / 2, 1.4, 0.04);
    this.index = (this.index + 1) % notes.length;
    this.next = this.audio.currentTime + (theme === 'boss' ? 0.22 : this.index % 4 === 0 ? 1.1 : 0.48);
  }

  play(sound: Sfx) {
    if (!this.enabled) return;
    switch (sound) {
      case 'ring':
      case 'item':
      case 'solve':
      case 'chest':
      case 'boss-die':
        [523, 659, 784, 1047].forEach((f, i) => this.tone(f, f, 1, 0.075, 0.09 * i));
        break;
      case 'heart':
      case 'glimmer':
      case 'key':
      case 'unlock':
      case 'buy':
        this.tone(659, 659, 0.2, 0.11);
        this.tone(988, 988, 0.4, 0.075, 0.08);
        break;
      case 'swing':
      case 'shoot':
      case 'cut':
      case 'ember':
        this.tone(550, 76, 0.13, 0.1);
        break;
      case 'hurt':
      case 'die':
      case 'fall':
      case 'boss-hit':
      case 'slam':
      case 'stomp':
        this.tone(216, 33, 0.45, 0.18);
        this.tone(180, 48, 0.36, 0.1, 0.045);
        break;
      case 'hit':
      case 'kill':
      case 'clink':
      case 'burn':
      case 'push':
        this.tone(319, 80, 0.18, 0.15);
        break;
      default:
        this.tone(350, 480, 0.11, 0.07);
    }
  }
}
