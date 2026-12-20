// Procedural audio: engine growl, slipstream, radio chimes. No audio files.
export class RescueAudio {
  constructor() { this.ctx = null; this.muted = false; }

  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = this.ctx = new AC();
    this.master = ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(ctx.destination);

    this.engineOsc = ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineFilter = ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 420;
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0.0;
    this.engineOsc.connect(this.engineFilter).connect(this.engineGain).connect(this.master);
    this.engineOsc.start();

    const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.windSrc = ctx.createBufferSource();
    this.windSrc.buffer = noise; this.windSrc.loop = true;
    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass'; this.windFilter.frequency.value = 700;
    this.windGain = ctx.createGain(); this.windGain.gain.value = 0;
    this.windSrc.connect(this.windFilter).connect(this.windGain).connect(this.master);
    this.windSrc.start();
  }

  update(plane, flying) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const on = flying && !this.muted;
    this.engineOsc.frequency.setTargetAtTime(46 + plane.throttle * 88 + plane.speed * 0.22, t, 0.08);
    this.engineFilter.frequency.setTargetAtTime(320 + plane.throttle * 760, t, 0.1);
    this.engineGain.gain.setTargetAtTime(on ? 0.035 + plane.throttle * 0.075 : 0, t, 0.12);
    this.windGain.gain.setTargetAtTime(on ? Math.min(0.14, plane.speed / 900) : 0, t, 0.15);
    this.windFilter.frequency.setTargetAtTime(420 + plane.speed * 9, t, 0.2);
  }

  blip(freq, dur = 0.14, gain = 0.16, type = 'sine') {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx, osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type; osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(g).connect(this.master);
    osc.start(); osc.stop(ctx.currentTime + dur + 0.02);
  }

  ring(centre) { this.blip(centre ? 1180 : 880, 0.22, 0.18); if (centre) setTimeout(() => this.blip(1560, 0.3, 0.16), 90); }
  drop() { this.blip(520, 0.18, 0.14, 'triangle'); }
  success() { [660, 880, 1180].forEach((f, i) => setTimeout(() => this.blip(f, 0.3, 0.16), i * 120)); }
  thud() { this.blip(82, 0.35, 0.3, 'sine'); }
  stall() { this.blip(1420, 0.09, 0.07, 'square'); }
}
