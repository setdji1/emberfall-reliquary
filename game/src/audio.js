// Tiny synthesized sound effects and a slow ember drone. No audio files:
// everything is WebAudio oscillators, started on the first user gesture.

let ctx = null;
let muted = false;

export function toggleMute() {
  muted = !muted;
  return muted;
}

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    startDrone();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.08, slideTo = null, delay = 0) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const t = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function startDrone() {
  if (!ctx) return;
  const amp = ctx.createGain();
  amp.gain.value = 0.012;
  for (const freq of [55, 82.4, 110]) {
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    osc.connect(amp);
    osc.start();
  }
  amp.connect(ctx.destination);
}

export const sfx = {
  card() { tone(520, 0.09, 'triangle', 0.05, 760); },
  hit() { tone(160, 0.14, 'sawtooth', 0.09, 70); tone(90, 0.18, 'square', 0.05, 50); },
  block() { tone(300, 0.1, 'square', 0.05, 240); },
  hurt() { tone(220, 0.2, 'sawtooth', 0.09, 110); },
  burn() { tone(900, 0.25, 'sawtooth', 0.03, 300); },
  draw() { tone(660, 0.06, 'sine', 0.035, 880); },
  reward() { [523, 659, 784].forEach((f, i) => tone(f, 0.22, 'triangle', 0.06, null, i * 0.09)); },
  death() { tone(392, 0.5, 'triangle', 0.08, 98); },
  victory() { [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, 0.4, 'triangle', 0.07, null, i * 0.13)); },
  click() { tone(440, 0.05, 'sine', 0.04); },
};
