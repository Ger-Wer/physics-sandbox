// Tiny synthesized sound effects (WebAudio, no audio files).
// Everything is generated, so the game ships no media and loads offline.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  blip(freq, dur, type = 'sine', gain = 0.08) {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur);
  }

  thud(strength = 1) {
    this.blip(90 + Math.random() * 30, 0.12, 'triangle', 0.1 * Math.min(1.5, strength));
  }

  snap() {
    this.blip(320, 0.09, 'square', 0.06);
    this.blip(180, 0.14, 'triangle', 0.07);
  }

  boom() {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, t);
    osc.frequency.exponentialRampToValueAtTime(40, t + 0.35);
    g.gain.setValueAtTime(0.16, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.4);
  }

  win() {
    [523, 659, 784].forEach((f, i) => {
      setTimeout(() => this.blip(f, 0.22, 'sine', 0.09), i * 110);
    });
  }
}
