// Time, colour and layout helpers shared by the landing page, the app and the video.
export const COLORS = ["#ffd84a", "#7cc8ff", "#ff9a86", "#c3a8ff", "#8fe3b0"];

const pad = (n) => String(n).padStart(2, "0");
export const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const dateOf = (k) => {
  const [y, m, d] = k.split("-").map(Number);
  return new Date(y, m - 1, d);
};
export const today = () => keyOf(new Date());
export const label = (x) => `${x % 12 || 12}${x < 12 ? "AM" : "PM"}`;
export const weekday = (k, l = "short") => dateOf(k).toLocaleDateString("en", { weekday: l });
export const week = () =>
  [...Array(7)].map((_, i) => {
    const d = new Date();
    d.setHours(12);
    d.setDate(d.getDate() - 6 + i);
    return keyOf(d);
  });

// Seeded random, so sample content is the same on every visit.
export function rng(str) {
  let a = 2166136261;
  for (const c of str) a = Math.imul(a ^ c.charCodeAt(0), 16777619);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The sky at each hour drives the mood of every screen.
const SKY = [
  [0, "#1b2160", "#5b2a78"], [5, "#3a3a8c", "#a34a7a"], [7, "#e8795f", "#ffc070"],
  [10, "#4fa8dc", "#ffd27a"], [14, "#2f93dd", "#6fd0c0"], [17, "#e8912f", "#e8567a"],
  [19, "#c2415f", "#6a3aa8"], [21, "#3b2f8f", "#a03a86"], [24, "#1b2160", "#5b2a78"],
];
export const mix = (a, b, t) =>
  "#" + [1, 3, 5].map((i) =>
    Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t)
      .toString(16).padStart(2, "0")).join("");
export function sky(x) {
  let i = 0;
  while (i < SKY.length - 2 && SKY[i + 1][0] <= x) i++;
  const a = SKY[i], b = SKY[i + 1], t = (x - a[0]) / (b[0] - a[0]);
  return [mix(a[1], b[1], t), mix(a[2], b[2], t)];
}

// Mosaic cells as [x, y, w, h] fractions.
export function layout(n) {
  if (n <= 1) return [[0, 0, 1, 1]];
  if (n === 2) return [[0, 0, 0.5, 1], [0.5, 0, 0.5, 1]];
  if (n === 3) return [[0, 0, 0.58, 1], [0.58, 0, 0.42, 0.5], [0.58, 0.5, 0.42, 0.5]];
  if (n === 4) return [[0, 0, 0.56, 0.54], [0.56, 0, 0.44, 0.54], [0, 0.54, 0.44, 0.46], [0.44, 0.54, 0.56, 0.46]];
  if (n === 5) return [[0, 0, 0.5, 0.56], [0.5, 0, 0.5, 0.56], [0, 0.56, 1 / 3, 0.44], [1 / 3, 0.56, 1 / 3, 0.44], [2 / 3, 0.56, 1 / 3, 0.44]];
  const rows = Math.ceil(n / 3);
  return [...Array(n)].map((_, i) => [(i % 3) / 3, Math.floor(i / 3) / rows, 1 / 3, 1 / rows]);
}
