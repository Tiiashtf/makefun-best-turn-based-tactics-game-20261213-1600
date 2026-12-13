// audio.js — synthesized WebAudio only: no files, no network. A soft harbour
// bell for turns, wood-and-steel for strikes, a low drone under the Saint.
let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state === "suspended") ctx.resume();
  return ctx;
}

function tone(freq, dur, type = "sine", gain = 0.12, slideTo = null, delay = 0) {
  if (muted || !ensure()) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noise(dur, gain = 0.1, delay = 0) {
  if (muted || !ensure()) return;
  const t = ctx.currentTime + delay;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const amp = ctx.createGain();
  amp.gain.value = gain;
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = 900;
  src.connect(filter).connect(amp).connect(ctx.destination);
  src.start(t);
}

export const sfx = {
  select: () => tone(660, 0.08, "triangle", 0.06),
  move: () => { noise(0.12, 0.04); tone(220, 0.1, "sine", 0.04, 180); },
  swing: () => noise(0.14, 0.09),
  hit: () => { tone(150, 0.16, "square", 0.08, 70); noise(0.1, 0.08); },
  crit: () => { tone(880, 0.2, "triangle", 0.12, 1320); tone(150, 0.2, "square", 0.1, 60); },
  miss: () => tone(500, 0.16, "sine", 0.05, 260),
  bow: () => { tone(340, 0.12, "triangle", 0.07, 720); noise(0.06, 0.04); },
  fire: () => { noise(0.35, 0.12); tone(110, 0.35, "sawtooth", 0.05, 55); },
  heal: () => { tone(523, 0.25, "sine", 0.07); tone(784, 0.3, "sine", 0.06, null, 0.12); },
  beacon: () => { tone(392, 0.5, "sine", 0.1); tone(587, 0.6, "sine", 0.09, null, 0.16); tone(784, 0.8, "sine", 0.08, null, 0.32); },
  turn: () => tone(440, 0.22, "sine", 0.06),
  enemyTurn: () => tone(196, 0.35, "triangle", 0.08, 147),
  death: () => tone(300, 0.5, "triangle", 0.1, 60),
  levelUp: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.22, "triangle", 0.08, null, i * 0.11)),
  victory: () => [392, 523, 659, 784].forEach((f, i) => tone(f, 0.45, "sine", 0.09, null, i * 0.16)),
  defeat: () => [330, 262, 196].forEach((f, i) => tone(f, 0.55, "sine", 0.09, null, i * 0.22)),
};
