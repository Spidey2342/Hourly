import { useEffect, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import Landing from "./landing/Landing.jsx";
import App from "./app/App.jsx";
import Auth from "./auth/Auth.jsx";
import Install from "./ui/Install.jsx";

const auth = () => location.hash.match(/^#\/(signup|signin)$/)?.[1];
// Invite links and the return trip from Google both open the app.
const read = () => auth() || (/^#\/(app|join)/.test(location.hash) || /[?&](code|error)=/.test(location.search) ? "app" : "home");

export default function Root() {
  const [page, setPage] = useState(read);
  useEffect(() => {
    const go = () => setPage(read());
    addEventListener("hashchange", go);
    return () => removeEventListener("hashchange", go);
  }, []);
  const signing = page === "signup" || page === "signin", scene = signing ? "auth" : page; // the two sign-in pages share one scene
  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence mode="wait" onExitComplete={() => scrollTo({ top: 0, behavior: "instant" })}>
        <motion.div key={scene} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
          {signing ? <Auth mode={page} /> : page === "app" ? <App /> : <Landing />}
        </motion.div>
      </AnimatePresence>
      {!signing && <Install inApp={page === "app"} />}
      {/* A curtain in the brand colour sweeps up on every page change. */}
      <motion.div key={scene + "-wipe"} className="wipe" initial={{ y: "0%" }} animate={{ y: "-105%" }} transition={{ duration: 0.65, ease: [0.76, 0, 0.24, 1], delay: 0.12 }} aria-hidden="true" />
    </MotionConfig>
  );
}
