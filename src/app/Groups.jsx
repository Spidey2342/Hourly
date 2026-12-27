import { useState } from "react";
import { motion } from "motion/react";
import { explain, rpc, sb } from "../lib/cloud.js";
import { createGroup, leaveGroup, switchGroup } from "../lib/store.js";
import { Avatar, Icon, Modal } from "../ui/ui.jsx";
import Safety from "./Safety.jsx";

const about = (g) => g.sample ? "Sample group: " + g.members.join(", ") : g.members.length > 1 ? g.members.join(", ") : g.shared ? "Just you so far. Invite someone." : "Only on this device";

function Invite({ g, say }) {
  const [link, setLink] = useState(""), [busy, setBusy] = useState(false), [leaving, setLeaving] = useState(false);
  const get = async (fresh) => {
    setBusy(true);
    try {
      const url = `${location.origin}${location.pathname}#/join/${await rpc("invite_code", { p_group: g.id, p_fresh: fresh })}`;
      const text = `Join ${g.name} on Hourly! We each post one photo an hour, and every week it turns into a video.`;
      setLink(url);
      if (fresh) say("New link made. The old one is off.");
      else if (navigator.share && matchMedia("(pointer: coarse)").matches) await navigator.share({ title: `Join ${g.name} on Hourly`, text, url }).catch(() => {});
      else await navigator.clipboard.writeText(`${text}\n${url}`).then(() => say("Invite copied. Paste it in your chat."), () => {});
    } catch (e) { say(explain(e)); }
    setBusy(false);
  };
  const leave = async () => {
    setBusy(true);
    try { await leaveGroup(g.id); say(`You left ${g.name}`); } catch (e) { say(explain(e)); setBusy(false); }
  };
  return (
    <div className="invite">
      <button className="btn main wide" disabled={busy} onClick={() => get(false)}>Invite friends to {g.name}</button>
      {link && <><input readOnly value={link} aria-label="Invite link" onFocus={(e) => e.target.select()} /><p>Anyone with this link can join for 14 days.</p><button className="link" disabled={busy} onClick={() => get(true)}>Turn off this link and make a new one</button></>}
      {!leaving ? <button className="link" onClick={() => setLeaving(true)}>Leave group</button>
        : <div className="danger"><p>Your photos leave the group with you.</p><div className="row"><button className="btn" onClick={() => setLeaving(false)}>Stay</button><button className="btn red" disabled={busy} onClick={leave}>Leave</button></div></div>}
    </div>
  );
}

function People({ g, say }) {
  const [who, setWho] = useState(null);
  return (
    <div className="people">
      {g.members.map((name, i) => i > 0 && <div className="person" key={g.ids[i]}><Avatar i={g.colors[i]} name={name} /><span>{name}</span><button className="round" aria-label={`Report or block ${name}`} onClick={() => setWho({ id: g.ids[i], name })}><Icon n="more" /></button></div>)}
      {who && <Safety who={who} group={g.id} say={say} onClose={() => setWho(null)} onBlocked={() => setWho(null)} />}
    </div>
  );
}

export default function Groups({ st, say, onClose, onSwitch, onAccount }) {
  const [name, setName] = useState(""), [busy, setBusy] = useState(false);
  const cur = st.groups.find((g) => g.id === st.cur), signedIn = st.auth === "in";
  const submit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    if (sb && !st.profile) return onAccount();
    setBusy(true);
    try { await createGroup(name.trim()); setName(""); onSwitch(); } catch (err) { say(explain(err)); }
    setBusy(false);
  };
  return (
    <Modal className="sheet" label="Your groups" onClose={onClose}>
      <div className="inner">
        <div className="top"><h2>Your groups</h2><button className="round" aria-label="Close" onClick={onClose}><Icon n="x" /></button></div>
        {st.groups.filter((g) => !g.sample || !signedIn).map((g, i) => (
          <motion.button key={g.id} className="g" aria-pressed={g.id === st.cur} onClick={() => { switchGroup(g.id); onSwitch(); }} whileTap={{ scale: 0.97 }} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.05 * i }}>
            <Avatar i={i} name={g.name} /><span>{g.name}<small>{about(g)}</small></span>
          </motion.button>
        ))}
        {cur.shared && st.safety && cur.members.length > 1 && <People key={"p" + cur.id} g={cur} say={say} />}
        {cur.shared && <Invite key={cur.id} g={cur} say={say} />}
        <form onSubmit={submit}><input value={name} onChange={(e) => setName(e.target.value)} placeholder="New group name" aria-label="New group name" maxLength={24} required /><button className="btn main" disabled={busy}>Create</button></form>
        {sb ? <button className="g" onClick={onAccount}>{st.profile ? <Avatar i={st.profile.color} name={st.profile.name} /> : <span className="av blank" />}<span>{st.profile?.name || (signedIn ? "Finish signing up" : "Sign up or sign in")}<small>{st.profile ? "Your account" : "To share groups with friends"}</small></span></button>
          : <p>Groups live on this device for now, so friends can't join yet. Invite links come with the online version.</p>}
      </div>
    </Modal>
  );
}
