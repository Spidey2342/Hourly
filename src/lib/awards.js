// Weekly awards, worked out from who posted when and who got stickered.
const n = (k, one, many) => `${k} ${k === 1 ? one : many}`;
export function awardsFor(g, hours) {
  const all = hours.flatMap((h) => h.photos);
  if (!all.length) return [];
  const solo = g.members.length < 2;
  const count = (test) => g.members.map((_, i) => all.filter((p) => p.i === i && test(p)).length);
  const total = count(() => true);
  const got = g.members.map((_, i) => all.filter((p) => p.i === i).reduce((s, p) => s + p.reacts.length, 0));
  const gave = g.members.map((_, i) => all.reduce((s, p) => s + p.reacts.filter((r) => r.by === i).length, 0));
  const out = [];
  const add = (id, title, color, scores, min, stat, pick, lowest) => {
    const best = lowest ? Math.min(...scores) : Math.max(...scores);
    // A tie has no single winner, so nobody is crowned.
    if (best < min || (!solo && scores.filter((s) => s === best).length > 1)) return;
    const i = scores.indexOf(best), own = all.filter((p) => p.i === i && pick(p));
    out.push({ id, title, color, i, name: g.members[i], stat: stat(best), photo: own[Math.floor(own.length / 2)] || null });
  };
  const late = (p) => p.x >= 23 || p.x < 5, early = (p) => p.x >= 5 && p.x < 9, any = () => true;
  add("owl", "Night owl", "#c3a8ff", count(late), 2, (k) => `${k} photos after 11PM`, late);
  add("early", "Up first", "#ffd84a", count(early), 2, (k) => `${k} photos before 9AM`, early);
  add("most", "Never missed", "#8fe3b0", total, 3, (k) => `${k} photos this week`, any);
  if (!solo) {
    add("magnet", "Sticker magnet", "#ff9ecb", got, 2, (k) => `${k} stickers received`, (p) => p.reacts.length);
    add("bandit", "Sticker bandit", "#7cc8ff", gave, 2, (k) => `${k} stickers slapped`, any);
    add("ghost", "Ghost of the week", "#ffffff", total, 0, (k) => `only ${n(k, "photo", "photos")}`, any, true);
  }
  return out;
}
