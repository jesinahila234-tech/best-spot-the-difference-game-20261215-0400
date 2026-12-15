// audio.js — tiny WebAudio synthesiser: no samples, no network, just
// oscillators shaped into chimes, buzzes and a small victory arpeggio.

let ctx = null;
let muted = false;

function ensureContext() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  return ctx;
}

function tone(freq, { at = 0, dur = 0.18, type = 'sine', gain = 0.16, slideTo = null } = {}) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + at;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(0.0001, t0);
  amp.gain.exponentialRampToValueAtTime(gain, t0 + 0.015);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

export const sfx = {
  unlock() { ensureContext(); },
  toggleMute() { muted = !muted; return muted; },
  get muted() { return muted; },

  click() { tone(660, { dur: 0.07, type: 'triangle', gain: 0.08 }); },

  // Each find chimes a step higher as the streak grows, like a music box.
  found(streak = 0) {
    const scale = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51];
    const base = scale[Math.min(streak, scale.length - 1)];
    tone(base, { dur: 0.32, type: 'sine', gain: 0.18 });
    tone(base * 2, { at: 0.02, dur: 0.22, type: 'sine', gain: 0.06 });
    tone(base * 1.5, { at: 0.07, dur: 0.26, type: 'triangle', gain: 0.09 });
  },

  wrong() {
    tone(196, { dur: 0.22, type: 'sawtooth', gain: 0.07, slideTo: 130 });
    tone(98, { dur: 0.22, type: 'square', gain: 0.045, slideTo: 73 });
  },

  hint() {
    tone(880, { dur: 0.16, type: 'sine', gain: 0.1 });
    tone(1318.51, { at: 0.1, dur: 0.24, type: 'sine', gain: 0.1 });
  },

  tick() { tone(1046.5, { dur: 0.05, type: 'square', gain: 0.035 }); },

  win() {
    [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.51].forEach((f, i) => {
      tone(f, { at: i * 0.11, dur: 0.4, type: 'triangle', gain: 0.14 });
      tone(f * 2, { at: i * 0.11, dur: 0.25, type: 'sine', gain: 0.04 });
    });
  },

  lose() {
    [392, 329.63, 261.63, 196].forEach((f, i) => {
      tone(f, { at: i * 0.16, dur: 0.34, type: 'triangle', gain: 0.11 });
    });
  },
};
