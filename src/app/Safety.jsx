// Report and block, plus the screen where the person who runs Hourly deals with reports.
import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { explain, linksFor, removeFiles, rpc } from "../lib/cloud.js";
import { blockPerson, refresh, sendReport } from "../lib/store.js";
import { Avatar, Icon, Modal } from "../ui/ui.jsx";

const WHY = [
  ["sexual", "Nudity or sexual content"],
  ["bully", "Bullying or hate"],
  ["danger", "Violence or danger"],
  ["minor", "Someone under 18 is at risk"],
  ["consent", "It shows me and I'm not OK with it"],
  ["other", "Something else"],
];

/* who: { id, name, photo? }. With a photo, the report is about that photo. */
export default function Safety({ who, group, say, onClose, onBlocked }) {
  const [step, setStep] = useState("menu"), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const run = async (fn) => {
    setBusy(true); setError("");
    try { await fn(); } catch (e) { setError(explain(e)); }
    setBusy(false);
  };
  const report = (why) => run(async () => { await sendReport(why, who, group); setStep("sent"); });
  const block = () => run(async () => { await blockPerson(who.id); onBlocked(); say(`${who.name} is blocked`); });
  const title = { menu: who.name, why: who.photo ? "What's wrong with this photo?" : `What's wrong with ${who.name}?`, sent: "Report sent", block: `Block ${who.name}?` }[step];
  return (
    <Modal className="sheet" label={title} onClose={onClose}>
      <motion.div className="inner safety" key={step} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }}>
        <div className="top"><h2>{title}</h2><button className="round" aria-label="Close" onClick={onClose}><Icon n="x" /></button></div>
        {step === "menu" && <>
          <button className="g" onClick={() => setStep("why")}><Icon n="flag" /><span>{who.photo ? "Report this photo" : `Report ${who.name}`}<small>{who.name} won't be told it was you</small></span></button>
          <button className="g" onClick={() => setStep("block")}><Icon n="block" /><span>Block {who.name}<small>You stop seeing each other</small></span></button>
        </>}
        {step === "why" && WHY.filter(([k]) => who.photo || k !== "consent").map(([k, t]) => <button key={k} className="g" disabled={busy} onClick={() => report(k)}><span>{t}</span></button>)}
        {step === "sent" && <>
          <p>The person who runs Hourly will look at it. If anyone is in danger right now, call your local emergency number.</p>
          <div className="row"><button className="btn" onClick={() => setStep("block")}>Block {who.name}</button><button className="btn main" onClick={onClose}>Done</button></div>
        </>}
        {step === "block" && <>
          <p>You won't see each other's photos, stickers or names in any group. {who.name} won't get a message about it. You can undo this from your account.</p>
          <div className="row"><button className="btn" onClick={onClose}>Cancel</button><button className="btn red" disabled={busy} onClick={block}>Block</button></div>
        </>}
        <p className="err" role="alert">{error}</p>
      </motion.div>
    </Modal>
  );
}

function Report({ r, url, busy, act }) {
  const [sure, setSure] = useState(false);
  return (
    <article className="report">
      {url && <img src={url} alt={`Reported photo by ${r.who}`} />}
      <h3>{WHY.find(([k]) => k === r.reason)[1]}</h3>
      <p>{r.path ? `Photo by ${r.who}` : `About ${r.who}`} in {r.group}. Reported by {r.by || "a deleted account"}, {new Date(r.at).toLocaleDateString("en", { month: "short", day: "numeric" })}.</p>
      {r.path && !r.here && <p>The photo has already been deleted.</p>}
      {sure ? <div className="danger"><p>{r.who} can't use any group until you restore them. Their photos are hidden from everyone.</p><div className="row"><button className="btn" onClick={() => setSure(false)}>Cancel</button><button className="btn red" disabled={busy} onClick={() => act(r, "pause")}>Pause {r.who}</button></div></div>
        : <><div className="row"><button className="btn" disabled={busy} onClick={() => act(r, "keep")}>It's fine</button>{r.here && <button className="btn red" disabled={busy} onClick={() => act(r, "remove")}>Delete it</button>}</div>
          {!r.self && <button className="link" onClick={() => setSure(true)}>Pause {r.who}'s account</button>}</>}
    </article>
  );
}

export function Reports({ say, onClose }) {
  const [data, setData] = useState(null), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const load = async () => {
    const d = await rpc("review_list"), link = await linksFor(d.reports.filter((r) => r.here).map((r) => r.path));
    setData({ ...d, link });
  };
  useEffect(() => { load().catch((e) => setError(explain(e))); }, []);
  const run = async (fn, done) => {
    setBusy(true); setError("");
    try { await fn(); say(done); await load(); refresh().catch(() => {}); } catch (e) { setError(explain(e)); }
    setBusy(false);
  };
  const act = (r, how) => run(async () => {
    if (how === "remove") await removeFiles([r.path]); // the file can only be removed while its report is open
    await rpc("review", { p_report: r.id, p_action: how });
  }, { keep: "Report closed", remove: "Photo deleted", pause: `${r.who} is paused` }[how]);
  return (
    <Modal className="sheet" label="Reports" onClose={onClose}>
      <div className="inner safety">
        <div className="top"><h2>Reports</h2><button className="round" aria-label="Close" onClick={onClose}><Icon n="x" /></button></div>
        <p className="err" role="alert">{error}</p>
        {!data ? !error && <p>Loading…</p> : <>
          {!data.reports.length && <p>Nothing to look at.</p>}
          {data.reports.map((r) => <Report key={r.id} r={r} url={r.here && data.link(r.path)} busy={busy} act={act} />)}
          {data.paused.length > 0 && <><h3>Paused accounts</h3>{data.paused.map((p) => <div className="person" key={p.id}><Avatar i={p.color} name={p.name} /><span>{p.name}</span><button className="link" disabled={busy} onClick={() => run(() => rpc("restore_person", { p_user: p.id }), `${p.name} is back`)}>Restore</button></div>)}</>}
        </>}
      </div>
    </Modal>
  );
}
