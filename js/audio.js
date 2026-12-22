// 音效與背景音樂，全部用 WebAudio 即時合成。
const Sound = {
  ctx: null, on: true, playing: false, step: 0, next: 0, tempo: 1,
  init() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      this.ctx = new AC(); this.out = this.ctx.createGain(); this.out.gain.value = this.on ? .5 : 0; this.out.connect(this.ctx.destination);
      setInterval(() => this.schedule(), 60);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  },
  set(on) { this.on = on; if (this.out) this.out.gain.value = on ? .5 : 0; },
  tone(f, len, { type = 'square', vol = .12, to, at = 0 } = {}) {
    if (!this.ctx) return;
    const t = Math.max(this.ctx.currentTime, at || 0), o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + len);
    o.connect(g).connect(this.out); o.start(t); o.stop(t + len + .02);
  },
  seq(notes, gap, opt = {}) { if (!this.ctx) return; const t = this.ctx.currentTime; notes.forEach((n, i) => this.tone(n, gap * 1.6, { ...opt, at: t + i * gap })); },
  hop() { this.tone(330, .08, { to: 560, vol: .07 }); },
  bump() { this.tone(120, .07, { vol: .08 }); },
  coffee() { this.seq([784, 1047], .07); },
  power() { this.seq([523, 659, 784, 1047, 1319], .06); },
  hit() { this.tone(260, .35, { type: 'sawtooth', to: 50, vol: .2 }); },
  splash() { this.tone(900, .18, { type: 'triangle', to: 200, vol: .16 }); },
  bell() { this.tone(988, .12, { vol: .05 }); },
  punch() { this.tone(110, .12, { vol: .25, to: 60 }); this.seq([659, 784, 988, 1319], .09, { at: 0 }); },
  over() { this.seq([440, 392, 330, 262], .17, { type: 'triangle', vol: .2 }); },
  bark() { this.seq([420, 300], .09, { type: 'sawtooth', vol: .12 }); },
  door() { this.tone(170, .12, { to: 90, vol: .14 }); },
  coo() { this.tone(620, .16, { type: 'triangle', to: 480, vol: .1 }); },
  splat() { this.tone(300, .12, { type: 'triangle', to: 90, vol: .2 }); },
  tick() { this.tone(1200, .03, { vol: .05 }); },
  music(on) { this.playing = on; if (on && this.ctx) this.next = this.ctx.currentTime + .08; },
  schedule() {
    if (!this.playing || this.ctx.state !== 'running') return;
    const bass = [131, 131, 110, 110, 87, 87, 98, 98];
    const tune = [659, 0, 784, 659, 0, 587, 523, 0, 659, 0, 523, 440, 0, 523, 587, 0, 698, 0, 880, 698, 0, 659, 587, 0, 587, 659, 587, 494, 0, 392, 494, 0];
    if (this.next < this.ctx.currentTime - .5) this.next = this.ctx.currentTime;
    while (this.next < this.ctx.currentTime + .15) {
      const s = this.step % 64, b = bass[s >> 3];
      if (s % 2 === 0) this.tone(s % 4 ? b * 2 : b, .13, { type: 'triangle', vol: .15, at: this.next });
      const n = tune[s >> 1]; if (s % 2 === 0 && n) this.tone(n, .14, { vol: .035, at: this.next });
      this.step++; this.next += .1 / this.tempo;
    }
  },
};
