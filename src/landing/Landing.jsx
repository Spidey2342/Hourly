import { useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useMotionTemplate, useMotionValueEvent, useScroll, useTransform } from "motion/react";
import { COLORS, label, layout, sky, week } from "../lib/core.js";
import { SAMPLE, photosAt, samplePhoto, useStore, weekOf } from "../lib/store.js";
import { sb } from "../lib/cloud.js";
import { photoUrl } from "../lib/photos.js";
import { awardsFor } from "../lib/awards.js";
import { buildFrames } from "../lib/video.js";
import { Avatar, Icon, Photo, StickerArt, StickerPad, Slaps } from "../ui/ui.jsx";
import Film, { Vibes } from "../ui/Film.jsx";
import "./landing.css";

const EMPTY = { posts: new Map(), reacts: {} };
const DAY = week()[4];
const spring = { type: "spring", stiffness: 260, damping: 20 };
const rise = { initial: { opacity: 0, y: 40 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, amount: 0.4 }, transition: spring };

const Cta = ({ children, dark }) => (
  <motion.a className={"btn big " + (dark ? "ink" : "main")} href="#/app" whileHover={{ scale: 1.04, rotate: -1 }} whileTap={{ scale: 0.95 }}>{children}<Icon n="arrow" /></motion.a>
);

/* ---------- hero ---------- */
const PILE = [["shoes", "Maya", 9, -9], ["ramen", "Theo", 13, 7], ["pool", "Priya", 14, -5], ["road", "Jonah", 18, 8], ["gig", "Maya", 22, -7], ["coffee", "Priya", 8, 6]];
const ON = { 1: "ten", 3: "iconic", 4: "noway" };
function Hero() {
  const signedIn = useStore().auth === "in";
  const area = useRef(null);
  return (
    <section className="hero" ref={area}>
      <nav className="lnav"><span className="sticker">Hourly</span>{sb && !signedIn ? <div className="enter"><a href="#/signin">Sign in</a><a className="btn ink" href="#/signup">Sign up</a></div> : <a className="btn ink" href="#/app">Open the app</a>}</nav>
      <div className="copy">
        <h1 aria-label="Your day, by the hour">
          {["Your day,", "by the hour"].map((l, i) => (
            <motion.span key={l} aria-hidden="true" className="sticker" initial={{ scale: 0.3, opacity: 0, rotate: i ? 10 : -14 }} animate={{ scale: 1, opacity: 1, rotate: i ? 1.5 : -3 }} transition={{ ...spring, delay: 0.45 + i * 0.13 }}>{l}</motion.span>
          ))}
        </h1>
        <motion.p initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.8 }}>You and your friends post one photo an hour. No captions. Every week it turns into a video.</motion.p>
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.9 }}><Cta dark>Start posting</Cta></motion.div>
      </div>
      <div className="pile">
        {PILE.map(([scene, name, x, rot], i) => (
          <motion.div key={i} className={"snap s" + i} drag dragConstraints={area} dragElastic={0.12}
            initial={{ y: 700, rotate: rot * 5, opacity: 0 }} animate={{ y: 0, rotate: rot, opacity: 1 }} transition={{ type: "spring", stiffness: 90, damping: 14, delay: 0.55 + i * 0.09 }}
            whileHover={{ scale: 1.05, rotate: rot / 3 }} whileDrag={{ scale: 1.1, zIndex: 9 }}>
            <Photo p={{ ...samplePhoto(name, i, DAY, x, "hero" + i), url: photoUrl(scene, 0) }} w={420} />
            <span className="name" style={{ background: COLORS[SAMPLE.members.indexOf(name)] }}>{label(x)}</span>
            {ON[i] && <motion.div className="on" initial={{ scale: 3, opacity: 0 }} animate={{ scale: 1, opacity: 1, rotate: 12 }} transition={{ type: "spring", stiffness: 500, damping: 20, delay: 1.5 + i * 0.12 }}><StickerArt id={ON[i]} /></motion.div>}
          </motion.div>
        ))}
      </div>
    </section>
  );
}

/* ---------- scroll through a day ---------- */
const FROM = 7, TO = 23, HOURS = TO - FROM;
const LINES = [[0, "Mornings are honest"], [12, "Afternoons get random"], [18, "Nights get loud"]];
function DayScroll() {
  const ref = useRef(null), box = useRef(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const [x, setX] = useState(FROM);
  const hour = useTransform(scrollYProgress, [0, 1], [FROM, TO + 0.99]);
  useMotionValueEvent(hour, "change", (v) => setX(Math.min(TO, Math.floor(v))));
  const a = useTransform(hour, (v) => sky(Math.min(24, v))[0]), b = useTransform(hour, (v) => sky(Math.min(24, v))[1]);
  const background = useMotionTemplate`linear-gradient(160deg, ${a}, ${b})`;
  const turn = useTransform(hour, (v) => v * 30);
  const photos = useMemo(() => {
    const got = photosAt(EMPTY, SAMPLE, DAY, x);
    return got.length > 1 ? got : ["Maya", "Priya", "Jonah"].map((n) => ({ ...samplePhoto(n, SAMPLE.members.indexOf(n), DAY, x, `fill${n}${x}`), reacts: [] }));
  }, [x]);
  const cells = layout(photos.length), line = LINES.filter(([h]) => x >= h).at(-1)[1];
  return (
    <section className="day" ref={ref} aria-label="A day in one group">
      <motion.div className="pin" style={{ background }}>
        <div className="daycopy">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.h2 key={line} initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -40 }} transition={spring}>{line}</motion.h2>
          </AnimatePresence>
          <p>Everyone's photo from the same hour lands side by side. Miss one and nothing happens. There are no streaks here.</p>
        </div>
        <div className="daybox">
          <div className="mosaic" ref={box}>
            <AnimatePresence initial={false}>
              {photos.map((p, i) => (
                <motion.div className="cell" key={p.id} style={{ left: `${cells[i][0] * 100}%`, top: `${cells[i][1] * 100}%`, width: `${cells[i][2] * 100}%`, height: `${cells[i][3] * 100}%` }}
                  initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1, transition: { ...spring, delay: i * 0.035 } }} exit={{ opacity: 0, transition: { duration: 0.15 } }}>
                  <Photo p={p} w={480} /><Slaps list={i ? p.reacts : p.reacts.map((r) => ({ ...r, y: 0.64 }))} box={box} /><span className="name" style={{ background: COLORS[p.i] }}>{p.name}</span>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
          <div className="clock" aria-hidden="true">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.div key={x} className="sticker" initial={{ y: 50, scale: 0.5, opacity: 0, rotate: 8 }} animate={{ y: 0, scale: 1, opacity: 1, rotate: -6 }} exit={{ y: -50, scale: 0.6, opacity: 0 }} transition={{ type: "spring", stiffness: 480, damping: 24 }}>{label(x)}</motion.div>
            </AnimatePresence>
          </div>
        </div>
        <svg className="dial" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44" /><motion.path d="M50 50V18" style={{ rotate: turn, transformOrigin: "50px 50px", transformBox: "view-box" }} /></svg>
      </motion.div>
    </section>
  );
}

/* ---------- the video ---------- */
function Week({ hours, awards }) {
  const [vibe, setVibe] = useState("hype");
  // A short cut of the week keeps the preview quick.
  const frames = useMemo(() => {
    const short = hours.filter((h) => h.x > 7 && h.photos.length > 2).filter((_, i) => i % 3 === 0);
    return buildFrames(SAMPLE, short, awards.slice(0, 2), vibe);
  }, [hours, awards, vibe]);
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const rotate = useTransform(scrollYProgress, [0, 0.5, 1], [9, 2, -5]);
  return (
    <section className="weekly" ref={ref}>
      <motion.div className="txt" {...rise}>
        <h2>The week cuts itself to the beat</h2>
        <p>Pick a vibe and every photo lands on the drum. When it's done, export it and send it to the group chat.</p>
        <Vibes value={vibe} onChange={setVibe} id="v-land" />
      </motion.div>
      <motion.div className="tilt" style={{ rotate }}><Film frames={frames} silentLoop /></motion.div>
    </section>
  );
}

/* ---------- stickers ---------- */
function Slap() {
  const [mine, setMine] = useState([]);
  const p = useMemo(() => ({ ...samplePhoto("Theo", 2, DAY, 13, "slap"), url: photoUrl("ramen", 2) }), []);
  return (
    <section className="slapper">
      <motion.div className="txt" {...rise}>
        <h2>Don't comment. Slap it.</h2>
        <p>Go on, stick a few on Theo's lunch. Drag them where you want. They show up in the video too.</p>
      </motion.div>
      <motion.div className="padwrap" {...rise}><StickerPad p={p} mine={mine} onChange={setMine} /></motion.div>
    </section>
  );
}

/* ---------- awards ---------- */
function Awards({ awards }) {
  return (
    <section className="prizes">
      <motion.h2 {...rise}>Somebody gets called out</motion.h2>
      <ul>
        {awards.map((a, i) => (
          <motion.li key={a.id} initial={{ opacity: 0, x: i % 2 ? 90 : -90 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true, amount: 0.6 }} transition={spring}>
            <Avatar i={a.i} name={a.name} /><b>{a.title}</b><span>{a.name}, {a.stat}</span>
          </motion.li>
        ))}
      </ul>
    </section>
  );
}

export default function Landing() {
  const hours = useMemo(() => weekOf(EMPTY, SAMPLE), []);
  const awards = useMemo(() => awardsFor(SAMPLE, hours), [hours]);
  const now = label(new Date().getHours());
  return (
    <main className="landing">
      <Hero /><DayScroll /><Week hours={hours} awards={awards} /><Slap /><Awards awards={awards} />
      <section className="last">
        <motion.div className="sticker" initial={{ scale: 0.2, rotate: -30 }} whileInView={{ scale: 1, rotate: -4 }} viewport={{ once: true }} transition={{ type: "spring", stiffness: 200, damping: 11 }}>It's {now}</motion.div>
        <h2>What are you looking at?</h2>
        <Cta>Post this hour</Cta>
        <footer>Hourly is an early version.{sb ? "" : " Your groups and photos stay in this browser for now."} Sample photos from <a href="https://unsplash.com" target="_blank" rel="noreferrer">Unsplash</a>. <a href="/privacy/">Privacy</a></footer>
      </section>
    </main>
  );
}
