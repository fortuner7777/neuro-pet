// ============================================================
//  Procedural WebAudio SFX for RL Creature Lab
// ============================================================
const Sound = (() => {
  let ctx = null, muted = false;
  const last = {};

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }

  function throttle(key, ms) {
    const now = performance.now();
    if (last[key] && now - last[key] < ms) return true;
    last[key] = now;
    return false;
  }

  function tone(freq, freq2, dur, type = 'sine', gain = 0.08, delay = 0) {
    if (muted || !ctx) return;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (freq2) o.frequency.exponentialRampToValueAtTime(freq2, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(ctx.destination);
    o.start(t); o.stop(t + dur + 0.04);
  }

  return {
    init,
    setMuted(m) { muted = !!m; },
    get muted() { return muted; },
    eat() {
      if (throttle('eat', 55)) return;
      tone(580, 920, 0.11, 'sine', 0.07);
    },
    eatSuper() {
      if (throttle('eatSuper', 80)) return;
      tone(660, 990, 0.12, 'triangle', 0.09);
      tone(990, 1480, 0.16, 'sine', 0.07, 0.06);
    },
    hit() {
      if (throttle('hit', 90)) return;
      tone(160, 70, 0.16, 'sawtooth', 0.07);
    },
    praise() {
      tone(523.25, 659.25, 0.12, 'triangle', 0.08);
      tone(783.99, 1046.5, 0.18, 'sine', 0.08, 0.07);
    },
    scold() {
      tone(220, 130, 0.16, 'square', 0.06);
    },
    clear() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, f * 1.02, 0.25, 'triangle', 0.08, i * 0.08));
    },
    evolve() {
      [440, 554.37, 659.25, 880].forEach((f, i) => tone(f, f * 1.04, 0.28, 'sine', 0.08, i * 0.07));
    },
    click() {
      tone(720, 720, 0.035, 'sine', 0.04);
    },
  };
})();
