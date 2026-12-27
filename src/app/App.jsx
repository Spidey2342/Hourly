import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { sky, today, label } from "../lib/core.js";
import { addPhoto, groupOf, loadImg, refresh, useStore } from "../lib/store.js";
import { Avatar, Icon } from "../ui/ui.jsx";
import Day from "./Day.jsx";
import Week from "./Week.jsx";
import Camera, { shrink } from "./Camera.jsx";
import Viewer from "./Viewer.jsx";
import Start from "./Start.jsx";
import Groups from "./Groups.jsx";
import Paused from "./Paused.jsx";
import Account from "./Account.jsx";
import { explain, sb } from "../lib/cloud.js";
import "./app.css";

// Messages sit above any open sheet.
const lift = (el) => { if (el?.showPopover && !el.matches(":popover-open")) el.showPopover(); };

export default function App() {
  const st = useStore(), g = groupOf(st);
  const [tab, setTab] = useState("today");
  const [day, setDay] = useState(today);
  const [hour, setHour] = useState(() => new Date().getHours());
  const [cam, setCam] = useState(null); // { x, day, draft?, gallery? }
  const [view, setView] = useState(null); // photo id
  const [groups, setGroups] = useState(false);
  const [busy, setBusy] = useState(false); // exporting
  const [toast, setToast] = useState(null);
  const [account, setAccount] = useState(false);
  const [invite, setInvite] = useState(() => localStorage.getItem("hourly-invite"));
  const file = useRef(null), want = useRef(null);

  const say = useCallback((m) => setToast({ m, k: Date.now() }), []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(t);
  }, [toast]);
  useEffect(() => {
    // Roll over to the new hour while the app stays open.
    const t = setInterval(() => setHour(new Date().getHours()), 10000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    // Keep an invite through the trip to Google and back.
    const read = () => {
      const code = location.hash.match(/^#\/join\/(\w+)/)?.[1], failed = /[?&]error=/.test(location.search);
      if (code) { localStorage.setItem("hourly-invite", code); setInvite(code); }
      if (failed) say("Sign-in didn't finish. Try again.");
      if (code || failed) history.replaceState(null, "", location.pathname + "#/app");
    };
    read();
    addEventListener("hashchange", read);
    return () => removeEventListener("hashchange", read);
  }, [say]);
  useEffect(() => {
    if (st.auth !== "in") return;
    if (!location.hash) history.replaceState(null, "", location.pathname + "#/app");
    // Pick up friends' photos while the app is on screen.
    const pull = () => document.visibilityState === "visible" && !busy && refresh().catch(() => {});
    const t = setInterval(pull, 20000);
    document.addEventListener("visibilitychange", pull);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", pull); };
  }, [st.auth, busy]);
  const forget = () => { localStorage.removeItem("hourly-invite"); setInvite(null); };
  const needName = st.auth === "in" && st.loaded && !st.profile;
  const showAccount = sb && !st.safety?.paused && st.auth !== "wait" && !(st.auth === "in" && !st.loaded) && (account || invite || needName);
  const guest = st.auth === "out";
  // Signed in, the sample group never shows: first your groups load, then you're in one or starting one.
  const loading = st.auth === "wait" || (st.auth === "in" && !st.loaded), paused = st.auth === "in" && st.loaded && !!st.safety?.paused;
  const fresh = st.auth === "in" && st.loaded && !!g.sample && !paused, real = !loading && !fresh && !paused;
  const [glow, glow2] = sky(tab === "week" ? 18 : day === today() ? hour : 15);

  const openCam = () => setCam({ x: new Date().getHours(), day: today() });
  const pick = (x) => { want.current = { x, day: today() }; file.current.value = ""; file.current.click(); };
  const picked = async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    const url = URL.createObjectURL(f);
    try {
      const i = await loadImg(url);
      setCam({ ...want.current, draft: shrink(i, i.naturalWidth, i.naturalHeight), gallery: true });
    } catch { say("That file couldn't be opened. Try a JPG or PNG."); }
    URL.revokeObjectURL(url);
  };
  const post = async (src, gallery) => {
    const { x, day: d } = cam;
    let saved;
    try { saved = await addPhoto(d, x, src, gallery); } catch (e) { say(explain(e)); return false; }
    setCam(null); setTab("today"); setDay(today());
    say(saved ? `Posted to ${label(x)}` : "Posted, but this browser won't keep it after you close the page.");
  };

  return (
    <div className="app">
      <motion.div className="glow" animate={{ "--glow": glow, "--glow2": glow2 }} transition={{ duration: 0.8 }} style={{ "--glow": glow, "--glow2": glow2 }} aria-hidden="true" />
      <main>
        <header inert={busy} className={guest ? "guest" : undefined}>
          <a className="sticker" href="#/" aria-label="Hourly home">Hourly</a>
          {fresh && st.profile && <motion.button className="group" onClick={() => setAccount(true)} whileTap={{ scale: 0.95 }} aria-label="Your account"><Avatar i={st.profile.color} name={st.profile.name} /><span>{st.profile.name}</span></motion.button>}
          {real && <motion.button className="group" onClick={() => setGroups(true)} whileTap={{ scale: 0.95 }} aria-label={`${g.sample ? "Sample group" : "Group"}: ${g.name}. Switch group`}>
            <span className="avs">{g.members.slice(0, 3).map((n, i) => <Avatar key={i} i={g.colors?.[i] ?? i} name={n} />)}</span><span>{g.name}{g.sample && <small>Sample</small>}</span>
          </motion.button>}
          {guest && <motion.a className="btn main join" href="#/signup" whileTap={{ scale: 0.95 }}>Sign up</motion.a>}
        </header>
        {loading && <p className="loading" role="status">Getting your groups…</p>}
        {paused && <Paused say={say} />}
        {fresh && <Start profile={st.profile} say={say} onNeedName={() => setAccount(true)} onCreated={() => { setTab("today"); setDay(today()); setGroups(true); }} />}
        {real && <AnimatePresence mode="wait" initial={false}>
          <motion.div key={tab + g.id} initial={{ opacity: 0, x: tab === "week" ? 40 : -40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
            {tab === "today"
              ? <Day st={st} g={g} day={day} hour={hour} setDay={setDay} onCam={openCam} onPick={pick} onView={setView} />
              : <Week st={st} g={g} hour={hour} busy={busy} setBusy={setBusy} say={say} />}
          </motion.div>
        </AnimatePresence>}
      </main>
      {real && <nav className="bar" aria-label="Main" inert={busy} style={busy ? { opacity: 0.4 } : undefined}>
        {["today", "shutter", "week"].map((k) => k === "shutter"
          ? <motion.button key={k} className="shutter" aria-label="Take this hour's photo" onClick={openCam} whileHover={{ scale: 1.06 }} whileTap={{ scale: 0.88 }}><Icon n="cam" /></motion.button>
          : <button key={k} className="tab" aria-current={tab === k ? "page" : undefined} onClick={() => { setTab(k); if (k === "today") setDay(today()); scrollTo(0, 0); }}>
              {tab === k && <motion.i layoutId="tab" transition={{ type: "spring", stiffness: 480, damping: 34 }} />}<span>{k === "today" ? "Today" : "The week"}</span>
            </button>)}
      </nav>}
      <input type="file" ref={file} accept="image/*" hidden onChange={picked} />
      <AnimatePresence>
        {cam && <Camera key="cam" cam={cam} group={g.name} onClose={() => setCam(null)} onPick={() => pick(cam.x)} onRetry={() => setCam({ x: cam.x, day: cam.day })} onPost={post} />}
        {view && <Viewer key="view" st={st} g={g} id={view} setId={setView} say={say} />}
        {groups && <Groups key="groups" st={st} onClose={() => setGroups(false)} say={say} onAccount={() => { if (st.auth !== "in") location.hash = "#/signup"; else { setGroups(false); setAccount(true); } }} onSwitch={() => { setGroups(false); setTab("today"); setDay(today()); }} />}
        {showAccount && <Account key="account" st={st} invite={invite} say={say} onClose={() => { forget(); setAccount(false); }} onJoined={() => { forget(); setAccount(false); setTab("today"); setDay(today()); }} />}
        {toast && <motion.div key={toast.k} className="toast" role="status" popover="manual" ref={lift} initial={{ y: 40, scale: 0.8, opacity: 0 }} animate={{ y: 0, scale: 1, opacity: 1 }} exit={{ y: 20, opacity: 0 }} transition={{ type: "spring", stiffness: 500, damping: 28 }}>{toast.m}</motion.div>}
      </AnimatePresence>
    </div>
  );
}
