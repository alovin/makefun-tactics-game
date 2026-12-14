// Tiny WebAudio voice: selection ticks, bow twangs, steel, mending chimes. No assets.
export function makeAudio() {
  let ctx = null;
  const ensure = () => { if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; } } if (ctx?.state === 'suspended') ctx.resume(); return ctx; };
  const tone = (freq, dur, type = 'sine', gain = 0.1, slide = 0, delay = 0) => {
    const c = ensure(); if (!c) return;
    const t0 = c.currentTime + delay;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g).connect(c.destination); o.start(t0); o.stop(t0 + dur + 0.02);
  };
  const noise = (dur, gain = 0.07, freq = 900, delay = 0) => {
    const c = ensure(); if (!c) return;
    const t0 = c.currentTime + delay;
    const buf = c.createBuffer(1, c.sampleRate * dur, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const src = c.createBufferSource(); src.buffer = buf;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq;
    const g = c.createGain(); g.gain.value = gain;
    src.connect(f).connect(g).connect(c.destination); src.start(t0);
  };
  return {
    unlock: ensure,
    select: () => tone(660, 0.07, 'triangle', 0.06),
    step: () => noise(0.05, 0.025, 500),
    bow: () => { noise(0.16, 0.06, 2200); tone(320, 0.14, 'triangle', 0.05, -140); },
    swing: () => noise(0.14, 0.07, 1500),
    hit: () => { tone(150, 0.16, 'square', 0.09, -60); noise(0.1, 0.08, 700); },
    crit: () => { tone(220, 0.22, 'square', 0.11, -90); tone(880, 0.18, 'triangle', 0.1, 300, 0.03); },
    miss: () => noise(0.12, 0.04, 2600),
    heal: () => { tone(523, 0.22, 'sine', 0.08); tone(784, 0.3, 'sine', 0.08, 0, 0.09); },
    death: () => tone(240, 0.45, 'sawtooth', 0.06, -170),
    turn: () => { tone(440, 0.14, 'triangle', 0.07); tone(587, 0.2, 'triangle', 0.07, 0, 0.1); },
    enemyTurn: () => tone(196, 0.3, 'triangle', 0.09, -40),
    denied: () => tone(180, 0.12, 'square', 0.05),
    victory: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.34, 'triangle', 0.09, 0, i * 0.13)),
    defeat: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'triangle', 0.08, 0, i * 0.16)),
  };
}
