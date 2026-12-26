import { useState } from "react";
import { motion } from "motion/react";
import { COLORS } from "../lib/core.js";
import { explain } from "../lib/cloud.js";
import { createGroup } from "../lib/store.js";

// What you see when you're signed in but not in a group yet.
export default function Start({ profile, say, onNeedName, onCreated }) {
  const [name, setName] = useState(""), [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    if (!profile) return onNeedName();
    setBusy(true);
    try { await createGroup(name.trim()); onCreated(); } catch (err) { say(explain(err)); setBusy(false); }
  };
  const mine = COLORS[profile?.color ?? 0];
  return (
    <div className="start">
      <div className="spots" aria-hidden="true">
        {[...Array(4)].map((_, i) => (
          <motion.div key={i} className={i ? "spot" : "spot mine"} style={i ? undefined : { background: mine }} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 260, damping: 18, delay: i * 0.07 }}>{!i && <b>{profile?.name || "You"}</b>}</motion.div>
        ))}
      </div>
      <h1>Start your group</h1>
      <p>Name it, then send your friends the invite link. Their photos fill the empty spots.</p>
      <form onSubmit={submit}>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Group name" aria-label="Group name" maxLength={24} required />
        <button className="btn main" disabled={busy || !name.trim()}>{busy ? "Creating…" : "Create"}</button>
      </form>
      <p className="hintline">Got an invite from a friend? Just open their link.</p>
    </div>
  );
}
