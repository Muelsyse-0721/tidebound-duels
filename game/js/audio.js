// Tidebound Duels — synthesized sound. No audio files: every cue is a
// few oscillators and a noise burst shaped by an envelope, so the game
// stays a handful of static files and works fully offline.

let ctx = null;
let muted = false;

export function setMuted(value) {
  muted = value;
  return muted;
}

export function isMuted() {
  return muted;
}

function ensureCtx() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  return ctx;
}

// One plucked note: triangle body plus a quiet sine octave above.
function pluck(freq, at, dur, gain, type = 'triangle') {
  const ac = ensureCtx();
  if (!ac || muted) return;
  const t = ac.currentTime + at;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  amp.gain.setValueAtTime(0, t);
  amp.gain.linearRampToValueAtTime(gain, t + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

// Filtered noise burst for impacts, splashes and paper shuffles.
function noise(at, dur, gain, cutoff) {
  const ac = ensureCtx();
  if (!ac || muted) return;
  const t = ac.currentTime + at;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = cutoff;
  const amp = ac.createGain();
  amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t);
}

const CUES = {
  draw() { noise(0, 0.09, 0.05, 3200); pluck(660, 0.02, 0.12, 0.03); },
  play() { pluck(392, 0, 0.25, 0.08); pluck(587, 0.07, 0.3, 0.07); noise(0, 0.12, 0.04, 1800); },
  rite() { pluck(880, 0, 0.4, 0.06, 'sine'); pluck(1318, 0.09, 0.5, 0.045, 'sine'); },
  attack() { noise(0, 0.16, 0.12, 900); pluck(147, 0, 0.22, 0.1, 'sawtooth'); },
  hurt() { pluck(220, 0, 0.18, 0.08, 'square'); noise(0.02, 0.1, 0.06, 700); },
  death() { pluck(330, 0, 0.35, 0.07); pluck(196, 0.12, 0.45, 0.07); noise(0, 0.25, 0.05, 500); },
  heal() { pluck(523, 0, 0.4, 0.05, 'sine'); pluck(784, 0.1, 0.5, 0.05, 'sine'); },
  freeze() { pluck(1568, 0, 0.35, 0.04, 'sine'); pluck(2093, 0.06, 0.3, 0.03, 'sine'); },
  turn() { pluck(440, 0, 0.2, 0.05); pluck(440, 0.14, 0.25, 0.04); },
  victory() {
    [523, 659, 784, 1046].forEach((f, i) => pluck(f, i * 0.14, 0.7, 0.08));
    noise(0.1, 0.6, 0.03, 4000);
  },
  defeat() {
    [392, 330, 262, 196].forEach((f, i) => pluck(f, i * 0.18, 0.7, 0.08));
  },
  click() { pluck(740, 0, 0.07, 0.03); },
};

export function cue(name) {
  const fn = CUES[name];
  if (!fn) return;
  try {
    const ac = ensureCtx();
    if (ac && ac.state === 'suspended') ac.resume();
    fn();
  } catch {
    // Sound is decoration; never let it break a duel.
  }
}
