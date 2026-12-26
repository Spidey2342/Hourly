// The weekly video: builds a beat-timed list of frames, draws them, plays them and records them.
import { COLORS, label, layout, sky, weekday, today } from "./core.js";
import { cached, preload } from "./photos.js";
import { drawSticker, INK } from "./stickers.js";
import { VIBES, startMusic } from "./music.js";

export const VW = 720, VH = 1280;
const FAT = '"Bagel Fat One", "Arial Black", sans-serif';
const UI = '"Figtree Variable", "Segoe UI", sans-serif';

const MAX_HOURS = 64;
/* A busy week is trimmed to its best hours so the video stays near a minute. Your own posts always stay. */
function best(hours) {
  if (hours.length <= MAX_HOURS) return hours;
  const score = (h) => h.photos.length + h.photos.reduce((n, p) => n + p.reacts.length * 0.7 + (p.mine ? 100 : 0), 0);
  const keep = new Set([...hours].sort((a, b) => score(b) - score(a)).slice(0, MAX_HOURS));
  return hours.filter((h) => keep.has(h) || h.photos.some((p) => p.mine));
}

export function buildFrames(g, all, awards, vibe) {
  const photos = all.reduce((n, h) => n + h.photos.length, 0), hours = best(all);
  const each = hours.length < 24 ? 2 : 1, f = [];
  const step = Math.max(1, Math.floor(hours.length / 5));
  f.push({ t: "intro", beats: 4, title: g.name, photos: hours.filter((_, i) => i % step === 0).slice(0, 5).map((h, i) => h.photos[i % h.photos.length]) });
  let day = "";
  for (const h of hours) {
    if (h.day !== day) {
      day = h.day;
      const own = hours.filter((q) => q.day === day);
      f.push({ t: "day", beats: 2, day, photos: [own[own.length >> 1].photos[0]] });
    }
    f.push({ t: "hour", beats: each, x: h.x, photos: h.photos });
  }
  if (awards.length) {
    f.push({ t: "title", beats: 2, title: "The awards", photos: [] });
    for (const a of awards) f.push({ t: "award", beats: vibe === "soft" ? 3 : 4, a, photos: a.photo ? [a.photo] : [] });
  }
  f.push({ t: "end", beats: 4, title: photos ? `${photos} photos` : "No photos yet", photos: [] });
  const beat = 60 / VIBES[vibe].bpm;
  let at = 0;
  f.forEach((q, i) => { q.n = i; q.at = at * beat; q.dur = q.beats * beat; at += q.beats; });
  return Object.assign(f, { trimmed: hours.length < all.length, beats: at, total: at * beat, beat, photos, vibe });
}

function text(c, str, x, y, size, rot = 0, fill = INK, max = 620) {
  c.save();
  c.translate(x, y); c.rotate(rot);
  c.textAlign = "center"; c.textBaseline = "middle"; c.lineJoin = "round";
  c.font = `${size}px ${FAT}`;
  const w = c.measureText(str).width;
  if (w > max) { size *= max / w; c.font = `${size}px ${FAT}`; }
  c.lineWidth = size * 0.27;
  c.strokeStyle = "#0005"; c.strokeText(str, 0, size * 0.07);
  c.strokeStyle = "#fff"; c.strokeText(str, 0, 0);
  c.fillStyle = fill; c.fillText(str, 0, 0);
  c.restore();
}
function cover(c, p, x, y, w, h, r = 30) {
  const s = p.img || cached(p.url);
  if (!s) { c.fillStyle = "#1d1926"; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); return; }
  const sw = s.naturalWidth || s.width, sh = s.naturalHeight || s.height, k = Math.max(w / sw, h / sh);
  c.save();
  c.beginPath(); c.roundRect(x, y, w, h, r); c.clip();
  c.drawImage(s, x + (w - sw * k) / 2, y + (h - sh * k) / 2, sw * k, sh * k);
  c.restore();
}
const cells = (n) =>
  n === 2 ? [[0, 0, 1, 0.5], [0, 0.5, 1, 0.5]]
  : n === 3 ? [[0, 0, 1, 0.52], [0, 0.52, 0.5, 0.48], [0.5, 0.52, 0.5, 0.48]]
  : layout(n);

/* A frame is a still layer plus a `top` layer that moves. */
function compose(f) {
  const el = document.createElement("canvas");
  el.width = VW; el.height = VH;
  const c = el.getContext("2d"), M = 14;
  const [a, b] = f.t === "hour" ? sky(f.x) : f.t === "award" ? [f.a.color, "#5b2a78"] : f.t === "day" ? sky(15) : ["#ff5a36", "#a03a86"];
  const g = c.createLinearGradient(0, 0, VW, VH);
  g.addColorStop(0, a); g.addColorStop(1, b);
  c.fillStyle = g; c.fillRect(0, 0, VW, VH);
  const box = ([x, y, w, h]) => [M + x * (VW - M), M + y * (VH - M), w * (VW - M) - M, h * (VH - M) - M];
  const slaps = [];
  if (f.t === "hour" || f.t === "intro") {
    cells(f.photos.length).forEach((cell, i) => {
      const p = f.photos[i];
      if (!p) return;
      const [x, y, w, h] = box(cell);
      cover(c, p, x, y, w, h);
      if (f.t === "intro") return;
      c.font = `700 26px ${UI}`;
      const tw = Math.min(c.measureText(p.name).width, w - 60), ty = cell[1] ? y + h - 58 : y + 44;
      c.fillStyle = COLORS[(p.color ?? p.i) % 5]; c.beginPath(); c.roundRect(x + 16, ty, tw + 32, 42, 21); c.fill();
      c.fillStyle = INK; c.textBaseline = "middle"; c.textAlign = "left"; c.fillText(p.name, x + 32, ty + 22, w - 60);
      for (const r of p.reacts) slaps.push([r.s, x + r.x * w, y + r.y * h, Math.min(w, h) * 0.42, r.r]);
    });
  } else if (f.photos[0]) {
    c.globalAlpha = f.t === "award" ? 0.4 : 0.6;
    cover(c, f.photos[0], 0, 0, VW, VH, 0);
    c.globalAlpha = 1;
  }
  const mid = VW / 2;
  const top = {
    intro: (q) => text(q, f.title, mid, VH * 0.78, 140, -0.06),
    title: (q) => text(q, f.title, mid, VH / 2, 130, -0.06),
    day: (q) => text(q, f.day && weekday(f.day, "long"), mid, VH / 2, 150, -0.07),
    hour: (q) => text(q, label(f.x), mid, VH * 0.52, 150, -0.08),
    end: (q) => { text(q, f.title, mid, VH * 0.46, 120, -0.05); text(q, "same time next week", mid, VH * 0.56, 58, 0.03, "#c9371a"); },
    award: (q, t) => {
      q.save(); q.translate(mid, VH * 0.46); q.rotate(t * 0.35);
      q.beginPath();
      for (let i = 0; i < 40; i++) { const r = i % 2 ? 250 : 292, z = (i * Math.PI) / 20; q.lineTo(r * Math.cos(z), r * Math.sin(z)); }
      q.closePath(); q.lineJoin = "round"; q.lineWidth = 26; q.strokeStyle = "#fff"; q.stroke(); q.fillStyle = f.a.color; q.fill();
      q.restore();
      text(q, f.a.name, mid, VH * 0.45, 130, -0.05, INK, 400);
      text(q, f.a.title, mid, VH * 0.24, 96, 0.03);
      text(q, f.a.stat, mid, VH * 0.7, 54, -0.02, "#c9371a");
    },
  }[f.t];
  return { el, top, slaps, f };
}
const ease = (k) => 1 - (1 - Math.min(1, Math.max(0, k))) ** 3;
const pop = (k) => { k = Math.min(1, Math.max(0, k)); return 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2; };
const about = (c, x, y, s, fn, r = 0) => { c.save(); c.translate(x, y); c.rotate(r); c.scale(s, s); c.translate(-x, -y); fn(); c.restore(); };

export class Player {
  constructor(canvas) { this.canvas = canvas; this.c = canvas.getContext("2d"); this.t = 0; this.raf = 0; this.token = 0; }
  load(frames) {
    this.stop(); this.frames = frames; this.t = 0; this.layer = this.prev = null;
    this.ready = preload(frames.flatMap((f) => f.photos).filter((p) => p.url).map((p) => p.url));
  }
  get playing() { return !!this.raf; }

  draw(t) {
    const { c, frames } = this;
    let f = frames.find((q) => t < q.at + q.dur) || frames[frames.length - 1];
    if (this.layer?.f !== f) { this.prev = this.layer; this.layer = compose(f); }
    const L = this.layer, dt = t - f.at, v = frames.vibe, k = ease(dt / 0.2), cx = VW / 2, cy = VH / 2;
    const still = () => c.drawImage(L.el, 0, 0);
    c.fillStyle = "#17131f"; c.fillRect(0, 0, VW, VH);
    if (v === "soft") {
      if (this.prev && k < 1) c.drawImage(this.prev.el, 0, 0);
      c.globalAlpha = this.prev ? k : 1;
      about(c, cx, cy, 1 + (dt / f.dur) * 0.03, still);
      c.globalAlpha = 1;
    } else if (v === "chaotic") {
      const d = [[1, 0], [0, 1], [-1, 0], [0, -1]][f.n % 4];
      if (this.prev && k < 1) c.drawImage(this.prev.el, 0, 0);
      c.save(); if (this.prev) c.translate(d[0] * VW * (1 - k), d[1] * VH * (1 - k)); still(); c.restore();
    } else about(c, cx, cy, 1 + 0.09 * (1 - k), still);
    // The lettering also bumps on every beat.
    const pulse = 1 + (v === "soft" ? 0.02 : 0.05) * (1 - ease(((t % frames.beat) / frames.beat) * 1.6));
    about(c, cx, cy, pop(dt / 0.22) * pulse, () => L.top(c, dt));
    L.slaps.forEach(([id, x, y, size, r], i) => {
      const q = (dt - 0.1 - i * 0.05) / 0.16;
      if (q > 0) drawSticker(c, id, x, y, size * (1 + 0.9 * (1 - ease(q))), r);
    });
    c.fillStyle = "#fff6"; c.beginPath(); c.roundRect(28, 24, VW - 56, 8, 4); c.fill();
    c.fillStyle = "#fff"; c.beginPath(); c.roundRect(28, 24, Math.max(8, (VW - 56) * Math.min(1, t / frames.total)), 8, 4); c.fill();
  }

  async play({ sound = false, record = false, onTick, onEnd } = {}) {
    this.stop();
    const token = ++this.token, fr = this.frames, from = this.t;
    await this.ready;
    if (token !== this.token) return null;
    this.layer = this.prev = null;
    let clock;
    if (sound || record) {
      const m = await startMusic(fr.vibe, fr.beats, from / fr.beat, { speakers: sound, record });
      if (token !== this.token) { m.stop(); return null; }
      this.music = m; clock = m.now;
    } else { const s = performance.now(); clock = () => from + (performance.now() - s) / 1000; }
    const loop = () => {
      this.t = Math.min(clock(), fr.total);
      this.draw(this.t);
      onTick?.(this.t / fr.total);
      if (this.t >= fr.total) { this.stop(); this.t = 0; onEnd?.(); } else this.raf = requestAnimationFrame(loop);
    };
    loop();
    return this.music?.stream;
  }
  stop() { this.token++; cancelAnimationFrame(this.raf); this.raf = 0; this.music?.stop(); this.music = null; }

  /* Records in real time. Resolves to a File, or null if cancelled. */
  async record(onTick, signal) {
    const type = ["video/mp4;codecs=avc1.42E01F,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm"]
      .find((t) => window.MediaRecorder?.isTypeSupported(t));
    if (!type || !this.canvas.captureStream) throw new Error("unsupported");
    this.stop(); this.t = 0;
    let finish;
    const ended = new Promise((r) => (finish = r));
    signal.addEventListener("abort", () => { this.stop(); finish(false); });
    const audio = await this.play({ record: true, onTick, onEnd: () => finish(true) });
    if (!audio) return null;
    const video = this.canvas.captureStream(30);
    const rec = new MediaRecorder(new MediaStream([...video.getVideoTracks(), ...audio.getAudioTracks()]), { mimeType: type, videoBitsPerSecond: 3.5e6 });
    const chunks = [], closed = new Promise((r) => (rec.onstop = r));
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.start(500);
    const done = await ended;
    if (done) await new Promise((r) => setTimeout(r, 200));
    rec.stop();
    await closed;
    video.getTracks().forEach((t) => t.stop());
    if (!done) return null;
    const mp4 = type.includes("mp4"), mime = mp4 ? "video/mp4" : "video/webm";
    return new File(chunks, `hourly-week-${today()}.${mp4 ? "mp4" : "webm"}`, { type: mime });
  }
}
