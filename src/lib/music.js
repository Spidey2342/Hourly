// Original beats, synthesised live. No audio files, so nothing to license.
import { rng } from "./core.js";

export const VIBES = {
  hype: { name: "Hype", bpm: 126 },
  soft: { name: "Soft", bpm: 86 },
  chaotic: { name: "Chaotic", bpm: 156 },
};
let ctx = null, noiseBuf = null;
const hz = (n) => 440 * 2 ** ((n - 69) / 12);

function kit(out) {
  const env = (t, peak, dur, attack = 0.004) => {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g.connect(out);
    return g;
  };
  return {
    kick(t, v = 0.9) {
      const o = ctx.createOscillator();
      o.frequency.setValueAtTime(150, t);
      o.frequency.exponentialRampToValueAtTime(44, t + 0.11);
      o.connect(env(t, v, 0.32));
      o.start(t); o.stop(t + 0.34);
    },
    noise(t, v, dur, type, freq, q = 0.8) {
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter();
      s.buffer = noiseBuf;
      f.type = type; f.frequency.value = freq; f.Q.value = q;
      s.connect(f).connect(env(t, v, dur, 0.002));
      s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
    },
    note(t, n, dur, v, type = "sawtooth", cut = 1400, attack = 0.005) {
      const o = ctx.createOscillator(), f = ctx.createBiquadFilter();
      o.type = type; o.frequency.value = hz(n); o.detune.value = (n % 3) * 4 - 4;
      f.type = "lowpass"; f.Q.value = 2;
      f.frequency.setValueAtTime(cut, t);
      f.frequency.exponentialRampToValueAtTime(Math.max(180, cut * 0.35), t + dur);
      o.connect(f).connect(env(t, v, dur, attack));
      o.start(t); o.stop(t + dur + 0.02);
    },
  };
}

/* each pattern is called once per 16th note */
const PATTERNS = {
  hype(k, s, t, d) {
    const bar = (s >> 4) % 4, q = s % 16, root = [45, 41, 36, 43][bar];
    const chord = [[57, 60, 64], [57, 60, 65], [55, 60, 64], [55, 59, 62]][bar];
    if (q % 4 === 0) k.kick(t);
    if (q % 8 === 4) { k.noise(t, 0.4, 0.17, "bandpass", 1700); k.noise(t + 0.012, 0.25, 0.12, "highpass", 2600); }
    k.noise(t, q % 4 === 2 ? 0.2 : 0.06, q % 4 === 2 ? 0.11 : 0.035, "highpass", 8000);
    if (q % 4 !== 0) k.note(t, root, d * 0.95, 0.3, "sawtooth", 620);
    if ([3, 6, 11, 14].includes(q)) chord.forEach((n) => k.note(t, n + 12, 0.2, 0.09, "sawtooth", 2800));
    if (s >= 64 && q % 2 === 0) k.note(t, chord[(q / 2) % 3] + 24, 0.16, 0.055, "square", 2600);
  },
  soft(k, s, t, d, r) {
    const bar = (s >> 4) % 4, q = s % 16;
    const chord = [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 52, 55, 59]][bar];
    if (q % 2) t += d * 0.28;
    if (q === 0 || q === 10) k.kick(t, 0.6);
    if (q === 4 || q === 12) k.noise(t, 0.2, 0.12, "bandpass", 1300, 1.4);
    if (q % 2 === 0) k.noise(t, 0.05, 0.05, "highpass", 6500);
    if (q === 0) { chord.forEach((n, i) => k.note(t + i * 0.018, n + 12, d * 14, 0.1, "triangle", 1500, 0.03)); k.note(t, chord[0] - 12, d * 7, 0.34, "sine", 500, 0.02); }
    if (q === 10) k.note(t, chord[0] - 12, d * 4, 0.28, "sine", 500, 0.02);
    if (q % 2 === 0 && r() < 0.34) k.note(t, [72, 74, 76, 79, 81, 84][Math.floor(r() * 6)], 0.5, 0.075, "triangle", 2400);
  },
  chaotic(k, s, t, d, r) {
    const bar = (s >> 4) % 4, q = s % 16, root = [40, 43, 38, 45][bar];
    if ([0, 3, 10].includes(q)) k.kick(t);
    if ([4, 12].includes(q) || (bar === 3 && q > 12)) { k.noise(t, 0.42, 0.13, "bandpass", 1900); k.noise(t, 0.16, 0.07, "highpass", 4500); }
    k.noise(t, r() < 0.3 ? 0.15 : 0.06, 0.03, "highpass", 8500);
    if (q % 2 === 0) k.note(t, root + (r() < 0.35 ? 12 : 0), d * 1.6, 0.24, "square", 760);
    if (r() < 0.62) k.note(t, root + 24 + [0, 3, 7, 10, 12, 15][Math.floor(r() * 6)] + (r() < 0.25 ? 12 : 0), d * 0.8, 0.085, "square", 3600);
  },
};

/* Starts at `from` beats. now() is the video clock, so cuts land on the beat. */
export async function startMusic(vibe, beats, from, { speakers = true, record = false } = {}) {
  ctx ||= new AudioContext();
  await ctx.resume();
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const beat = 60 / VIBES[vibe].bpm, step = beat / 4, out = ctx.createGain(), comp = ctx.createDynamicsCompressor();
  out.connect(comp);
  let tap = null;
  if (speakers) comp.connect(ctx.destination);
  if (record) { tap = ctx.createMediaStreamDestination(); comp.connect(tap); }
  const zero = ctx.currentTime + 0.08 - from * beat, end = zero + beats * beat;
  out.gain.setValueAtTime(0.8, ctx.currentTime);
  out.gain.setValueAtTime(0.8, Math.max(ctx.currentTime, end - beat * 2));
  out.gain.linearRampToValueAtTime(0.0001, Math.max(ctx.currentTime + 0.05, end));
  const k = kit(out), r = rng(vibe + "tune");
  let s = Math.ceil(from * 4);
  const pump = () => {
    // Look well ahead so a busy or background tab doesn't drop notes.
    while (s < beats * 4 && zero + s * step < ctx.currentTime + 1.3) {
      PATTERNS[vibe](k, s, Math.max(ctx.currentTime, zero + s * step), step, r);
      s++;
    }
  };
  pump();
  const timer = setInterval(pump, 200);
  return {
    now: () => Math.max(from * beat, ctx.currentTime - zero),
    stream: tap?.stream,
    stop() {
      clearInterval(timer);
      out.gain.cancelScheduledValues(ctx.currentTime);
      out.gain.setTargetAtTime(0, ctx.currentTime, 0.02);
      setTimeout(() => comp.disconnect(), 150);
    },
  };
}
