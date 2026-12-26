// Reaction stickers. One definition drives both the SVG in the page and the canvas in the video.
const pt = (r, a) => `${(60 + r * Math.cos(a)).toFixed(1)} ${(60 + r * Math.sin(a)).toFixed(1)}`;
function burst(n, r1, r2) {
  let d = "";
  for (let i = 0; i < n * 2; i++) d += (i ? "L" : "M") + pt(i % 2 ? r2 : r1, (i * Math.PI) / n);
  return d + "Z";
}
function flower(n, r) {
  let d = "M" + pt(r, 0);
  for (let i = 1; i <= n; i++) d += `A${(r * 0.46).toFixed(1)} ${(r * 0.46).toFixed(1)} 0 0 1 ${pt(r, (i * 2 * Math.PI) / n)}`;
  return d + "Z";
}
const round = (x, y, w, h, r) =>
  `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 -${r} ${r}h-${w - 2 * r}a${r} ${r} 0 0 1 -${r} -${r}v-${h - 2 * r}a${r} ${r} 0 0 1 ${r} -${r}z`;

export const STICKERS = [
  { id: "iconic", lines: ["ICONIC"], bg: "#ffd84a", path: burst(14, 55, 45), size: 21 },
  { id: "same", lines: ["SAME"], bg: "#7cc8ff", path: round(8, 32, 104, 56, 28), size: 32 },
  { id: "cooked", lines: ["COOKED"], bg: "#ff8066", path: flower(8, 44), size: 20 },
  { id: "noway", lines: ["NO", "WAY"], bg: "#8fe3b0", path: round(20, 20, 80, 80, 20), size: 33 },
  { id: "mood", lines: ["MOOD"], bg: "#c3a8ff", path: flower(5, 42), size: 26 },
  { id: "ten", lines: ["10/10"], bg: "#ff9ecb", path: burst(9, 56, 42), size: 26 },
];
export const stickerById = (id) => STICKERS.find((s) => s.id === id);
export const lineY = (s, i) => 60 + (i - (s.lines.length - 1) / 2) * s.size * 0.95;
export const INK = "#17131f";

export function drawSticker(c, id, x, y, size, rot = 0) {
  const s = stickerById(id);
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.scale(size / 120, size / 120);
  c.translate(-60, -60);
  const p = new Path2D(s.path);
  c.lineJoin = "round";
  c.lineWidth = 11;
  c.save(); c.translate(0, 4); c.strokeStyle = "#0004"; c.stroke(p); c.restore();
  c.strokeStyle = "#fff"; c.stroke(p);
  c.fillStyle = s.bg; c.fill(p);
  c.fillStyle = INK;
  c.font = `${s.size}px "Bagel Fat One", "Arial Black", sans-serif`;
  c.textAlign = "center"; c.textBaseline = "middle";
  s.lines.forEach((l, i) => c.fillText(l, 60, lineY(s, i) + 1));
  c.restore();
}
