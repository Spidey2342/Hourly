import { memo, useEffect, useRef } from "react";
import { motion, useMotionValue } from "motion/react";
import { COLORS } from "../lib/core.js";
import { large } from "../lib/photos.js";
import { STICKERS, stickerById, lineY, INK } from "../lib/stickers.js";

const PATHS = {
  cam: <><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></>,
  x: <path d="M6 6l12 12M18 6L6 18" />,
  play: <path d="M8 5l11 7-11 7z" fill="currentColor" />,
  pause: <path d="M8 5v14M16 5v14" strokeWidth="4" />,
  img: <><rect x="4" y="4" width="16" height="16" rx="3" /><path d="M5 17l5-5 3 3 3-3 4 4" /></>,
  flip: <path d="M4 11a8 8 0 0114-4l2 2M20 4v5h-5M20 13a8 8 0 01-14 4l-2-2M4 20v-5h5" />,
  down: <path d="M12 4v11M7 11l5 5 5-5M5 20h14" />,
  prev: <path d="M15 5l-7 7 7 7" />,
  next: <path d="M9 5l7 7-7 7" />,
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
  trash: <path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13" />,
  more: <path d="M5 12h.01M12 12h.01M19 12h.01" strokeWidth="4" />,
  flag: <path d="M6 21V4h12l-3 4.5L18 13H6" />,
  block: <><circle cx="12" cy="12" r="8.5" /><path d="M6 6l12 12" /></>,
  undo: <path d="M9 7L4 12l5 5M4 12h11a5 5 0 010 10" transform="translate(0 -2)" />,
  sound: <path d="M4 10v4h4l5 4V6L8 10zM16.5 9a4 4 0 010 6M19 6.5a8 8 0 010 11" />,
  mute: <path d="M4 10v4h4l5 4V6L8 10zM17 10l4 4M21 10l-4 4" />,
};
export const Icon = ({ n }) => (
  <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{PATHS[n]}</svg>
);

export const Avatar = ({ i, name }) => <span className="av" style={{ background: COLORS[i % 5] }} aria-hidden="true">{name[0].toUpperCase()}</span>;

/* A photo: one of yours, or a stock photo for the sample group. */
export const Photo = memo(function Photo({ p, w = 360, alt = "" }) {
  // crossOrigin matches the video's request, so each photo is only fetched once.
  return p.img
    ? <img className="photo" src={p.img.src} alt={alt} draggable="false" />
    : <img className="photo" src={w > 700 ? large(p.url) : p.url} alt={alt} draggable="false" crossOrigin="anonymous" decoding="async" />;
}, (a, b) => a.p.id === b.p.id && a.p.img === b.p.img && a.p.url === b.p.url && a.w === b.w);

export function StickerArt({ id }) {
  const s = stickerById(id);
  return (
    <svg className="art" viewBox="-6 -6 132 136" aria-hidden="true">
      <path d={s.path} transform="translate(0 4)" fill="none" stroke="#0004" strokeWidth="11" strokeLinejoin="round" />
      <path d={s.path} fill={s.bg} stroke="#fff" strokeWidth="11" strokeLinejoin="round" paintOrder="stroke" />
      {s.lines.map((l, i) => <text key={l} x="60" y={lineY(s, i) + 1} fontSize={s.size} fill={INK} textAnchor="middle" dominantBaseline="central">{l}</text>)}
    </svg>
  );
}

/* A sticker stuck on a photo. Your own can be dragged around. */
function Slapped({ r, box, onMove, still }) {
  const x = useMotionValue(0), y = useMotionValue(0);
  const end = (_, info) => {
    const b = box.current.getBoundingClientRect(), lim = (v) => Math.min(0.92, Math.max(0.08, v));
    onMove(lim(r.x + info.offset.x / b.width), lim(r.y + info.offset.y / b.height));
    x.set(0); y.set(0);
  };
  return (
    <div className="slap" style={{ left: `${r.x * 100}%`, top: `${r.y * 100}%` }}>
      <motion.div
        drag={!!onMove} dragMomentum={false} onDragEnd={end}
        style={{ x, y, cursor: onMove ? "grab" : undefined, touchAction: onMove ? "none" : undefined }}
        initial={still ? false : { scale: 2.4, opacity: 0, rotate: r.r * 57 - 25 }}
        animate={{ scale: 1, opacity: 1, rotate: r.r * 57 }}
        whileDrag={{ scale: 1.15 }}
        transition={{ type: "spring", stiffness: 620, damping: 22 }}
      ><StickerArt id={r.s} /></motion.div>
    </div>
  );
}
export function Slaps({ list, box, onMove, still }) {
  return list.map((r, i) => <Slapped key={r.k || "b" + i} r={r} box={box} still={still} onMove={r.k && onMove ? (x, y) => onMove(r.k, x, y) : null} />);
}

const MAX = 4;
/* Photo plus sticker tray. `mine` is your list; `onChange` replaces it. */
export function StickerPad({ p, base = [], mine, onChange, children, w = 720 }) {
  const box = useRef(null);
  const slap = (s) => {
    if (mine.length >= MAX) return;
    const spots = [[0.7, 0.24], [0.3, 0.42], [0.68, 0.58], [0.3, 0.17]], [x, y] = spots[mine.length];
    const j = () => Math.random() * 0.1 - 0.05;
    onChange([...mine, { k: Date.now() + "" + Math.random(), s, by: 0, x: x + j(), y: y + j(), r: Math.random() * 0.6 - 0.3 }]);
    if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(12);
  };
  return (
    <div className="pad">
      <motion.div className="stage" ref={box} key={p.id} animate={mine.length ? { scale: [1, 0.975, 1] } : { scale: 1 }} transition={{ duration: 0.22 }} custom={mine.length}>
        <Photo p={p} w={w} alt={`${p.name}'s photo`} />
        {children}
        <Slaps list={[...base, ...mine]} box={box} onMove={(k, x, y) => onChange(mine.map((r) => (r.k === k ? { ...r, x, y } : r)))} />
      </motion.div>
      <div className="tray" role="group" aria-label="Stickers">
        {STICKERS.map((s) => (
          <motion.button key={s.id} type="button" aria-label={`Slap ${s.lines.join(" ")}`} disabled={mine.length >= MAX} onClick={() => slap(s.id)} whileHover={{ y: -6, rotate: -6 }} whileTap={{ scale: 0.82 }}><StickerArt id={s.id} /></motion.button>
        ))}
        <button type="button" className="round" aria-label="Peel off your last sticker" disabled={!mine.length} onClick={() => onChange(mine.slice(0, -1))}><Icon n="undo" /></button>
      </div>
    </div>
  );
}

export function Modal({ onClose, className, label, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const d = ref.current;
    if (!d.open) d.showModal();
    return () => d.close();
  }, []);
  return (
    <motion.dialog ref={ref} className={className} aria-label={label}
      onCancel={(e) => { if (e.target === ref.current) { e.preventDefault(); onClose(); } }}
      onClick={(e) => e.target === ref.current && className.includes("sheet") && onClose()}
      initial={{ opacity: 0, y: 60 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 60 }}
      transition={{ type: "spring", stiffness: 380, damping: 34 }}>{children}</motion.dialog>
  );
}
