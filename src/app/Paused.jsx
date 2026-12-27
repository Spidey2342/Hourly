// Shown when the person who runs Hourly has paused this account.
import { useState } from "react";
import { explain, sb } from "../lib/cloud.js";
import { deleteAccount } from "../lib/store.js";

export default function Paused({ say }) {
  const [sure, setSure] = useState(false), [busy, setBusy] = useState(false);
  const run = (fn) => async () => { setBusy(true); try { await fn(); } catch (e) { say(explain(e)); } setBusy(false); };
  return (
    <section className="start">
      <h1>Your account is paused</h1>
      <p>Someone reported you or a photo you posted, and it broke the rules. You can't use groups for now.</p>
      <p>Think it's a mistake? Use the contact address on the <a href="/privacy/">privacy page</a>.</p>
      <button className="btn wide" disabled={busy} onClick={run(() => sb.auth.signOut({ scope: "local" }))}>Sign out</button>
      {!sure ? <button className="link" onClick={() => setSure(true)}>Delete account</button>
        : <div className="danger"><p>This deletes your account, photos and stickers for good.</p><div className="row"><button className="btn" onClick={() => setSure(false)}>Keep it</button><button className="btn red" disabled={busy} onClick={run(deleteAccount)}>Delete for good</button></div></div>}
    </section>
  );
}
