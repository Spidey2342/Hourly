import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { Reports } from "./Safety.jsx";
import { COLORS } from "../lib/core.js";
import { explain, rpc, sb } from "../lib/cloud.js";
import { deleteAccount, joinGroup, saveProfile, unblockPerson } from "../lib/store.js";
import SignIn from "../auth/SignIn.jsx";
import "../auth/auth.css";
import { Avatar, Icon, Modal } from "../ui/ui.jsx";

export default function Account({ st, invite, say, onClose, onJoined }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  const [name, setName] = useState(st.profile?.name || ""), [color, setColor] = useState(st.profile?.color ?? 0);
  const [group, setGroup] = useState(undefined); // undefined: looking, null: no such invite
  const [sure, setSure] = useState(false), [reports, setReports] = useState(false);

  useEffect(() => { if (invite) rpc("preview_invite", { p_code: invite }).then(setGroup, () => setGroup(null)); }, [invite]);

  const run = (fn) => async (e) => {
    e?.preventDefault();
    setBusy(true); setError("");
    try { await fn(); } catch (err) { setError(explain(err)); }
    setBusy(false);
  };
  const check = ({ error: err }) => { if (err) throw err; };
  const save = run(async () => { await saveProfile(name.trim(), color); if (!invite) { onClose(); say("Saved"); } });
  const join = run(async () => { await joinGroup(invite); onJoined(); say(`You're in ${group.name}`); });
  const out = run(async () => { check(await sb.auth.signOut({ scope: "local" })); onClose(); say("Signed out"); });
  const unblock = (p) => run(async () => { await unblockPerson(p.id); say(`${p.name} is unblocked`); });
  const erase = run(async () => { await deleteAccount(); onClose(); say("Your account and photos are deleted"); });

  const dead = invite && group === null, step = dead ? "dead" : st.auth !== "in" ? "in" : !st.profile ? "name" : invite ? "join" : "me";
  const title = { dead: "This invite has ended", in: invite && group ? `Join ${group.name}` : "Sign in", name: "What do they call you?", join: `Join ${group?.name || "group"}`, me: "Your account" }[step];

  return (
    <Modal className="sheet" label={title} onClose={onClose}>
      <motion.div className="inner account" key={step} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }}>
        <div className="top"><h2>{title}</h2><button className="round" aria-label="Close" onClick={onClose}><Icon n="x" /></button></div>

        {step === "dead" && <><p>Ask your friend to send a new link.</p><button className="btn main wide" onClick={onClose}>Got it</button></>}

        {step === "in" && <>
          <p>{group ? `${group.count} ${group.count === 1 ? "person is" : "people are"} already posting. Sign in to join them.` : "Sign in to start a group and invite your friends."}</p>
          <SignIn />
        </>}

        {(step === "name" || step === "me") && <form className="who-form" onSubmit={save}>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" aria-label="Your name" maxLength={20} autoComplete="given-name" required />
          <div className="colors" role="group" aria-label="Your color">
            {COLORS.map((c, i) => <motion.button type="button" key={c} style={{ background: c }} aria-label={`Color ${i + 1}`} aria-pressed={i === color} onClick={() => setColor(i)} whileTap={{ scale: 0.85 }}>{(name.trim()[0] || "?").toUpperCase()}</motion.button>)}
          </div>
          <button className="btn main wide" disabled={busy || !name.trim()}>{step === "name" ? "Continue" : "Save"}</button>
        </form>}

        {step === "me" && st.safety?.blocked.length > 0 && <div className="people"><h3>Blocked</h3>{st.safety.blocked.map((p) => <div className="person" key={p.id}><Avatar i={p.color} name={p.name} /><span>{p.name}</span><button className="link" disabled={busy} onClick={unblock(p)}>Unblock</button></div>)}</div>}
        {step === "me" && st.safety?.admin && <button className="btn wide" onClick={() => setReports(true)}><Icon n="flag" />Reports ({st.safety.reports})</button>}
        {reports && <Reports say={say} onClose={() => setReports(false)} />}

        {step === "join" && <><p>Everyone in the group will see the photos you post there.</p><button className="btn main wide" disabled={busy || !group} onClick={join}>Join group</button></>}

        {(step === "in" || step === "join") && <a className="link" href="/privacy/">Privacy</a>}
        {step === "me" && <div className="foot">
          <a className="link" href="/privacy/">Privacy</a>
          <button className="link" disabled={busy} onClick={out}>Sign out</button>
          {!sure ? <button className="link" onClick={() => setSure(true)}>Delete account</button>
            : <div className="danger"><p>This deletes your account, photos and stickers for good.</p><div className="row"><button className="btn" onClick={() => setSure(false)}>Keep it</button><button className="btn red" disabled={busy} onClick={erase}>Delete for good</button></div></div>}
        </div>}
        <p className="err" role="alert">{error}</p>
      </motion.div>
    </Modal>
  );
}
