// The ways in: Google, and codes by email once an email service is connected. Used by the pages and the invite sheet.
import { useState } from "react";
import { emailLogin, explain, googleSignIn, sb } from "../lib/cloud.js";

const Google = () => (
  <svg className="icon" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.7 1.2 9.2 3.6l6.9-6.9C35.9 2.4 30.5 0 24 0 14.6 0 6.5 5.4 2.6 13.2l8 6.2C12.4 13.7 17.7 9.5 24 9.5z" /><path fill="#4285F4" d="M47 24.6c0-1.6-.2-3.1-.4-4.6H24v9h12.9a11 11 0 01-4.8 7.3l7.7 6C44.4 38.1 47 31.9 47 24.6z" /><path fill="#FBBC05" d="M10.5 28.6a14.500 14.500 0 010-9.200l-8-6.200a24 24 0 000 21.600z" /><path fill="#34A853" d="M24 48c6.500 0 11.900-2.100 15.900-5.800l-7.700-6c-2.200 1.400-4.900 2.300-8.200 2.300-6.300 0-11.600-4.200-13.500-9.900l-8 6.200C6.500 42.600 14.600 48 24 48z" /></svg>
);

// `before` runs first and can stop the sign-in by returning false.
export default function SignIn({ google = "Continue with Google", before = () => true }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  const [email, setEmail] = useState(""), [sent, setSent] = useState(false), [code, setCode] = useState("");
  const run = (fn) => async (e) => {
    e.preventDefault();
    if (before() === false) return;
    setBusy(true); setError("");
    try { await fn(); } catch (err) { setError(explain(err)); }
    setBusy(false);
  };
  const check = ({ error: err }) => { if (err) throw err; };
  const send = run(async () => { check(await sb.auth.signInWithOtp({ email: email.trim() })); setSent(true); });
  const verify = run(async () => check(await sb.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: "email" })));
  return (
    <div className="ways">
      <button type="button" className="btn wide white" disabled={busy || !sb} onClick={run(googleSignIn)}><Google />{google}</button>
      {emailLogin && (!sent
        ? <form onSubmit={send}><input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Your email" aria-label="Email" required /><button className="btn main" disabled={busy}>Send code</button></form>
        : <><p>We sent a code to {email}.</p><form onSubmit={verify}><input inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="Code" aria-label="Code from your email" autoFocus required /><button className="btn main" disabled={busy}>Sign in</button></form><button type="button" className="link" onClick={() => { setSent(false); setCode(""); }}>Use another email</button></>)}
      <p className="err" role="alert">{sb ? error : "Accounts aren't connected on this copy of Hourly yet."}</p>
    </div>
  );
}
