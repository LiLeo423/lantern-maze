// audio.js — small sounds made from oscillators, no audio files.
//
// The garden is quiet: soft steps on stone, a chime when a firefly
// joins the lantern, a low thunk for a hedge, and a little rising
// figure when the gate opens or the way out is found. Everything is
// synthesised in the browser, so the game stays a handful of files
// and works with the network cable pulled out.

export class GardenAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
  }

  // Browsers only allow sound after a gesture; the first key or
  // click of the run calls this.
  wake() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  tone(freq, seconds, type = 'sine', volume = 0.16, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + seconds);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(volume, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    osc.connect(gain).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.05);
  }

  step(sprint) {
    this.tone(sprint ? 150 : 118, 0.07, 'triangle', 0.045, 82);
  }

  bump() {
    this.tone(74, 0.11, 'triangle', 0.1, 52);
  }

  firefly(count) {
    const base = 660 + Math.min(count, 12) * 36;
    this.tone(base, 0.22, 'sine', 0.14);
    this.tone(base * 1.5, 0.3, 'sine', 0.09, null, 0.06);
  }

  oil() {
    this.tone(392, 0.18, 'sine', 0.12, 523);
    this.tone(784, 0.24, 'sine', 0.08, null, 0.09);
  }

  key() {
    [880, 1174, 1568].forEach((f, i) => this.tone(f, 0.24, 'triangle', 0.11, null, i * 0.07));
  }

  gate() {
    this.tone(196, 0.5, 'sawtooth', 0.05, 392);
    this.tone(587, 0.4, 'triangle', 0.11, null, 0.16);
    this.tone(880, 0.5, 'sine', 0.1, null, 0.3);
  }

  locked() {
    this.tone(220, 0.14, 'square', 0.05, 185);
    this.tone(185, 0.18, 'square', 0.05, 147, 0.12);
  }

  wisp() {
    this.tone(1046, 0.45, 'sine', 0.13, 392);
    this.tone(1568, 0.35, 'sine', 0.06, 587, 0.05);
  }

  clear() {
    [523, 659, 784, 1046].forEach((f, i) =>
      this.tone(f, 0.55, 'triangle', 0.13, null, i * 0.11));
  }

  win() {
    [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) =>
      this.tone(f, 0.7, 'triangle', 0.13, null, i * 0.14));
  }

  click() {
    this.tone(740, 0.06, 'sine', 0.07, 990);
  }
}
