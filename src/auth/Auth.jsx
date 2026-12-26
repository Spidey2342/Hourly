import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { COLORS, label, layout } from "../lib/core.js";
import { photoUrl } from "../lib/photos.js";
import { saveDraft, useStore } from "../lib/store.js";
import { Icon, Photo, StickerArt } from "../ui/ui.jsx";
import SignIn from "./SignIn.jsx";
import "./auth.css";

const spring = { type: "spring", stiffness: 260, damping: 22 };
// Four hours in a group. The fourth tile is yours.
const HOURS = [
  [9, "coffee", "train", "shoes", "plant", "ten"],
  [13, "ramen", "desk", "pet", "snack", "cooked"],
  [18, "road", "pool", "city", "train", "iconic"],
  [22, "gig", "night", "bed", "city", "noway"],
];
const FRIENDS = [["Maya", 1], ["Theo", 2], ["Priya", 3]];
const SPOT = [2, 0, 1]; // friends take the tiles around yours

function Wall({ joining, name, color }) {
  const [n, setN] = useState(0), still = useReducedMotion();
  useEffect(() => {
    if (still) return;
    const t = setInterval(() => setN((v) => (v + 1) % HOURS.length), 3200);
    return () => clearInterval(t);
  }, [still]);
  const [x, ...sets] = HOURS[n], cells = layout(4);
  const at = (i) => ({ left: `${cells[i][0] * 100}%`, top: `${cells[i][1] * 100}%`, width: `${cells[i][2] * 100}%`, height: `${cells[i][3] * 100}%` });
  const photo = (set, id) => (
    <AnimatePresence initial={false}>
      <motion.div key={set + n} className="fill" initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ opacity: 0.99 }} transition={{ duration: 0.55, ease: [0.76, 0, 0.24, 1], delay: id * 0.07 }}>
        <Photo p={{ id: "auth" + set, url: photoUrl(set, n) }} w={480} />
      </motion.div>
    </AnimatePresence>
  );
  return (
    <motion.div className="wall" aria-hidden="true" initial={{ opacity: 0, y: 60, rotate: -6 }} animate={{ opacity: 1, y: 0, rotate: -1.5 }} transition={{ ...spring, delay: 0.3 }}>
      <div className="mosaic">
        {FRIENDS.map(([who, c], i) => (
          <div className="cell" key={who} style={at(SPOT[i])}>{photo(sets[i], i)}<span className="name" style={{ background: COLORS[c] }}>{who}</span></div>
        ))}
        <motion.div className="cell you" style={at(3)} animate={{ backgroundColor: COLORS[color] }}>
          {joining
            ? <motion.b key={color} initial={{ scale: 0.5, rotate: -12 }} animate={{ scale: 1, rotate: -4 }} transition={{ type: "spring", stiffness: 420, damping: 15 }} style={{ fontSize: `min(${Math.max(12, 100 / Math.max(3, name.length || 3))}cqw, 40cqh)` }}>{name || "You"}</motion.b>
            : <>{photo(sets[3], 3)}<span className="name" style={{ background: COLORS[0] }}>You</span></>}
        </motion.div>
      </div>
      <div className="when">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span key={x} className="sticker" initial={{ y: 40, scale: 0.5, opacity: 0, rotate: 8 }} animate={{ y: 0, scale: 1, opacity: 1, rotate: -6 }} exit={{ y: -40, scale: 0.6, opacity: 0 }} transition={{ type: "spring", stiffness: 480, damping: 24 }}>{label(x)}</motion.span>
        </AnimatePresence>
      </div>
      <motion.div key={n} className="stuck" initial={{ scale: 2.4, opacity: 0, rotate: -10 }} animate={{ scale: 1, opacity: 1, rotate: 10 }} transition={{ type: "spring", stiffness: 500, damping: 20, delay: 0.7 }}><StickerArt id={HOURS[n][5]} /></motion.div>
    </motion.div>
  );
}

export default function Auth({ mode }) {
  const st = useStore(), joining = mode === "signup";
  const [name, setName] = useState(""), [color, setColor] = useState(0), [miss, setMiss] = useState(false);
  const field = useRef(null);
  const trimmed = name.trim();

  useEffect(() => { if (st.auth === "in") location.replace("#/app"); }, [st.auth]);
  useEffect(() => {
    document.title = (joining ? "Sign up" : "Sign in") + " | Hourly";
    return () => { document.title = "Hourly"; };
  }, [joining]);

  // Your name and color wait in this tab while you're at Google.
  const before = () => {
    if (!joining) { saveDraft(null); return true; }
    if (!trimmed) { setMiss(true); field.current.focus(); return false; }
    saveDraft({ name: trimmed, color });
    return true;
  };
  const wall = useMemo(() => <Wall joining={joining} name={trimmed} color={color} />, [joining, trimmed, color]);

  return (
    <main className="auth">
      <nav><a className="sticker" href="#/" aria-label="Hourly home">Hourly</a><a className="round" href="#/" aria-label="Close"><Icon n="x" /></a></nav>
      <div className="split">
        {wall}
        <AnimatePresence mode="wait" initial={false}>
          <motion.section key={mode} initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40, transition: { duration: 0.14 } }} transition={spring}>
            <h1>{joining ? "Save your spot" : "Welcome back"}</h1>
            <p className="lead">{joining ? "Pick a name and a color. That's how friends spot your photos." : "Your groups are right where you left them."}</p>
            {joining && <>
              <label htmlFor="who">Your name</label>
              <input id="who" ref={field} value={name} onChange={(e) => { setName(e.target.value); setMiss(false); }} maxLength={20} autoComplete="given-name" aria-invalid={miss} aria-describedby={miss ? "who-err" : undefined} />
              {miss && <p className="err" id="who-err" role="alert">Add your name first.</p>}
              <div className="colors" role="group" aria-label="Your color">
                {COLORS.map((c, i) => <motion.button type="button" key={c} style={{ background: c }} aria-label={["Yellow", "Blue", "Coral", "Purple", "Green"][i]} aria-pressed={i === color} onClick={() => setColor(i)} whileTap={{ scale: 0.85 }}>{(trimmed[0] || "Y").toUpperCase()}</motion.button>)}
              </div>
            </>}
            <SignIn google={joining ? "Sign up with Google" : "Sign in with Google"} before={before} />
            <p className="swap">{joining ? "Already have an account?" : "New here?"} <a href={joining ? "#/signin" : "#/signup"}>{joining ? "Sign in" : "Sign up"}</a></p>
            <p className="fine"><a href="/privacy/">How Hourly handles your photos and data</a></p>
          </motion.section>
        </AnimatePresence>
      </div>
    </main>
  );
}
