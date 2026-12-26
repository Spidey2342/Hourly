import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import { weekOf } from "../lib/store.js";
import { awardsFor } from "../lib/awards.js";
import { buildFrames } from "../lib/video.js";
import { Icon, Photo } from "../ui/ui.jsx";
import Film, { Vibes } from "../ui/Film.jsx";

export default function Week({ st, g, hour, busy, setBusy, say }) {
  const [vibe, setVibe] = useState(() => localStorage.getItem("hourly-vibe") || "hype");
  const [pct, setPct] = useState(0), [done, setDone] = useState(null), [error, setError] = useState("");
  const film = useRef(null), abort = useRef(null);
  const hours = useMemo(() => weekOf(st, g), [st.posts, st.reacts, st.shared, st.own, g, hour]);
  const awards = useMemo(() => awardsFor(g, hours), [g, hours]);
  const frames = useMemo(() => buildFrames(g, hours, awards, vibe), [g, hours, awards, vibe]);

  useEffect(() => { setDone(null); setError(""); }, [frames]);
  useEffect(() => () => abort.current?.abort(), []);
  useEffect(() => () => { if (done) URL.revokeObjectURL(done.url); }, [done]);

  const save = ({ url, file }) => { const a = document.createElement("a"); a.href = url; a.download = file.name; a.click(); };
  const make = async () => {
    abort.current = new AbortController();
    setBusy(true); setPct(0); setError("");
    try {
      const file = await film.current.record((t) => setPct(Math.floor(t * 100)), abort.current.signal);
      if (file) { const d = { file, url: URL.createObjectURL(file) }; setDone(d); save(d); }
      else say("Export cancelled");
    } catch { setError("This browser can't export the video. Try the latest Chrome, Edge or Safari."); }
    film.current?.reset();
    setBusy(false);
  };
  const canShare = done && navigator.canShare?.({ files: [done.file] });

  return (
    <section className="week">
      <h1><span className="sticker">Our week</span></h1>
      <Film frames={frames} handle={film} locked={busy} />
      <Vibes value={vibe} disabled={busy} id="v-app" onChange={(v) => { setVibe(v); localStorage.setItem("hourly-vibe", v); }} />
      {busy ? <button className="btn wide prog" onClick={() => abort.current.abort()}><i style={{ transform: `scaleX(${pct / 100})` }} /><Icon n="x" /><span>Cancel export, {pct}%</span></button>
        : done ? <div className="row"><button className="btn main" onClick={() => save(done)}><Icon n="down" />Save again</button>{canShare && <button className="btn" onClick={() => navigator.share({ files: [done.file] }).catch(() => {})}>Share</button>}</div>
        : <motion.button className="btn main wide" whileTap={{ scale: 0.96 }} disabled={!frames.photos} onClick={make}><Icon n="down" />Export video</motion.button>}
      <p className="note" role="status">
        {error || (busy ? "Recording your week. Keep this page open." : done ? `Saved as ${done.file.name} (${(done.file.size / 1e6).toFixed(1)} MB)` : frames.photos ? `${frames.trimmed ? "The best hours of" : "Last 7 days,"} ${frames.photos} photos, ${Math.round(frames.total)} seconds` : "Post a photo and your video starts here.")}
      </p>
      {awards.length > 0 && <>
        <h2>This week's awards</h2>
        <div className="awards">
          {awards.map((a, i) => (
            <motion.article key={a.id} initial={{ opacity: 0, rotateY: 90 }} whileInView={{ opacity: 1, rotateY: 0 }} viewport={{ once: true, amount: 0.3 }} transition={{ type: "spring", stiffness: 160, damping: 16, delay: (i % 2) * 0.12 }}>
              {a.photo && <Photo p={a.photo} />}
              <div className="lbl" style={{ background: a.color }}><b>{a.title}</b><strong>{a.name}</strong><span>{a.stat}</span></div>
            </motion.article>
          ))}
        </div>
      </>}
    </section>
  );
}
