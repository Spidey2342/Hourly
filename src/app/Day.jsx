import { useMemo, useRef } from "react";
import { AnimatePresence, motion } from "motion/react";
import { COLORS, dateOf, label, layout, today, week, weekday } from "../lib/core.js";
import { photosAt } from "../lib/store.js";
import { Icon, Photo, Slaps } from "../ui/ui.jsx";

const spring = { type: "spring", stiffness: 300, damping: 24 };

function Tile({ p, cell, i, onView }) {
  const box = useRef(null);
  return (
    <motion.button className="cell" ref={box} style={cell} aria-label={`${p.name}, ${label(p.x)}. Open photo`} onClick={() => onView(p.id)}
      initial={{ scale: 0.7, opacity: 0 }} whileInView={{ scale: 1, opacity: 1 }} viewport={{ once: true, amount: 0.2 }} transition={{ ...spring, delay: i * 0.05 }} whileTap={{ scale: 0.96 }}>
      <Photo p={p} />
      <Slaps list={p.reacts} box={box} still />
      <span className="name" style={{ background: COLORS[(p.color ?? p.i) % 5] }}>{p.name}</span>
    </motion.button>
  );
}

function Hour({ x, photos, live, canAdd, onCam, onPick, onView }) {
  const turn = live && canAdd, n = photos.length + (turn ? 1 : 0), L = layout(n);
  const at = (i) => ({ left: `${L[i][0] * 100}%`, top: `${L[i][1] * 100}%`, width: `${L[i][2] * 100}%`, height: `${L[i][3] * 100}%` });
  const ratio = live ? "4/5" : ["16/10", "16/10", "4/3", "1/1", "1/1", "1/1"][Math.min(n, 5)];
  return (
    <section className={"hour" + (live ? " now" : "")} aria-label={label(x)}>
      <motion.div className="tag" initial={{ scale: 0, rotate: -40 }} whileInView={{ scale: 1, rotate: x % 2 ? -5 : 4 }} viewport={{ once: true }} transition={{ type: "spring", stiffness: 420, damping: 16, delay: 0.12 }}><span className="sticker">{label(x)}</span></motion.div>
      <div className="mosaic" style={{ aspectRatio: ratio }}>
        {turn && (
          <motion.button className="cell turn" style={at(0)} onClick={onCam} whileTap={{ scale: 0.96 }}>
            <motion.span animate={{ rotate: [0, -10, 9, -5, 0] }} transition={{ duration: 0.7, repeat: Infinity, repeatDelay: 2.6 }}><Icon n="cam" /></motion.span>Your turn
          </motion.button>
        )}
        {photos.map((p, i) => <Tile key={p.id + (p.img?.src.length || "")} p={p} i={i} cell={at(i + (turn ? 1 : 0))} onView={onView} />)}
      </div>
      {canAdd && !live && <button className="miss" onClick={() => onPick(x)}><Icon n="img" />Add yours</button>}
    </section>
  );
}

export default function Day({ st, g, day, hour, setDay, onCam, onPick, onView }) {
  const isToday = day === today();
  const rows = useMemo(() => {
    const out = [];
    let quiet = [];
    const flush = () => { if (quiet.length) out.push({ quiet }); quiet = []; };
    // Friends in a later time zone may already be past your hour.
    const from = isToday ? Math.max(hour, ...[...Array(24).keys()].filter((x) => g.shared && photosAt(st, g, day, x).length)) : 23;
    for (let x = from; x >= 0; x--) {
      const photos = photosAt(st, g, day, x);
      if (!photos.length && !(isToday && x === hour)) { if (!isToday || x < hour) quiet.push(x); continue; }
      flush();
      out.push({ x, photos });
    }
    flush();
    return out;
  }, [st.posts, st.reacts, st.shared, st.own, g, day, hour, isToday]);

  return (
    <>
      <div className="days">
        {week().map((k) => (
          <button key={k} aria-pressed={k === day} aria-label={dateOf(k).toLocaleDateString("en", { weekday: "long", month: "long", day: "numeric" })} onClick={() => setDay(k)}>
            {k === day && <motion.i layoutId="day" transition={{ type: "spring", stiffness: 500, damping: 34 }} />}
            <span>{weekday(k)}<b>{dateOf(k).getDate()}</b></span>
          </button>
        ))}
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={day} exit={{ opacity: 0, scale: 0.97 }} transition={{ duration: 0.12 }}>
          {rows.map((r) => r.quiet ? (
            <div className="quiet" key={"q" + r.quiet[0]}>
              <span>{r.quiet.length === 1 ? `${label(r.quiet[0])} was quiet` : `${label(r.quiet.at(-1))} to ${label(r.quiet[0])} was quiet`}</span>
              {isToday && <button onClick={() => onPick(r.quiet[0])}>Add to {label(r.quiet[0])}</button>}
            </div>
          ) : <Hour key={r.x} x={r.x} photos={r.photos} live={isToday && r.x === hour} canAdd={isToday && r.x <= hour && !r.photos.some((p) => p.i === 0)} onCam={onCam} onPick={onPick} onView={onView} />)}
        </motion.div>
      </AnimatePresence>
    </>
  );
}
