import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { dismiss, install, useOffer } from "../lib/install.js";

// Android only: offers Hourly as an app. Shown on the landing page and in the app, never during sign-in.
export default function Install({ inApp }) {
  const offer = useOffer(), [ready, setReady] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setReady(true), 3000); // let people see the page first
    return () => clearTimeout(t);
  }, []);
  return (
    <AnimatePresence>
      {offer && ready && (
        <motion.aside className={"install" + (inApp ? " above" : "")} aria-label="Install Hourly" initial={{ y: 160, opacity: 0, rotate: 4 }} animate={{ y: 0, opacity: 1, rotate: 0 }} exit={{ y: 160, opacity: 0 }} transition={{ type: "spring", stiffness: 320, damping: 26 }}>
          <img src="/icon-192.png" alt="" width="60" height="60" />
          <div><h2>Get the app</h2><p>Hourly on your home screen. It updates by itself.</p></div>
          <p className="only">For Android phones only</p>
          <div className="acts"><button className="btn" onClick={dismiss}>Not now</button><button className="btn main" onClick={() => install().catch(() => {})}>Install</button></div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
