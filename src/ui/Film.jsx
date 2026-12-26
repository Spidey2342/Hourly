// The weekly video on a canvas, with play, sound and vibe controls. Used on both the landing page and in the app.
import { useEffect, useImperativeHandle, useRef, useState } from "react";
import { motion } from "motion/react";
import { Player, VW, VH } from "../lib/video.js";
import { VIBES } from "../lib/music.js";
import { Icon } from "./ui.jsx";

export function Vibes({ value, onChange, disabled, id }) {
  return (
    <div className="vibes" role="group" aria-label="Music vibe">
      {Object.entries(VIBES).map(([k, v]) => (
        <button key={k} type="button" disabled={disabled} aria-pressed={k === value} onClick={() => onChange(k)}>
          {k === value && <motion.i layoutId={id} transition={{ type: "spring", stiffness: 500, damping: 32 }} />}
          <span>{v.name}</span>
        </button>
      ))}
    </div>
  );
}

export default function Film({ frames, silentLoop = false, locked = false, handle }) {
  const canvas = useRef(null), player = useRef(null), wants = useRef(false);
  const [mode, setMode] = useState("idle"); // idle | silent | sound

  const start = (sound) => {
    wants.current = sound;
    setMode(sound ? "sound" : "silent");
    const loop = silentLoop && !sound;
    player.current.play({ sound, onEnd: () => (loop ? start(false) : (wants.current = false, setMode("idle"), player.current.draw(frames[0].dur * 0.9))) })
      .catch(() => setMode("idle"));
  };
  const pause = () => { wants.current = false; player.current.stop(); setMode("idle"); };

  useEffect(() => {
    const p = (player.current = new Player(canvas.current));
    p.load(frames);
    let live = true, io;
    const poster = () => { if (live && !p.playing) { p.layer = null; p.draw(frames[0].dur * 0.9); } };
    poster();
    document.fonts.load('40px "Bagel Fat One"').then(poster);
    p.ready.then(poster);
    if (wants.current) start(true);
    else setMode("idle");
    if (silentLoop && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      // Only animate while it is on screen, and never leave music playing off screen.
      io = new IntersectionObserver(([e]) => {
        if (e.isIntersecting) { if (!p.playing) start(false); } else { wants.current = false; p.stop(); setMode("idle"); }
      }, { threshold: 0.25 });
      io.observe(canvas.current);
    }
    return () => { live = false; io?.disconnect(); p.stop(); };
  }, [frames]);

  useImperativeHandle(handle, () => ({
    record: (tick, signal) => { wants.current = false; setMode("idle"); return player.current.record(tick, signal); },
    reset: () => { player.current.t = 0; player.current.draw(frames[0].dur * 0.9); },
  }), [frames]);

  const on = mode === "sound";
  return (
    <div className="film">
      <canvas ref={canvas} width={VW} height={VH} role="img" aria-label="Weekly video preview" />
      {!locked && (
        <button type="button" className={"play" + (on ? " on" : "")} aria-label={on ? "Pause" : "Play with music"} onClick={() => (on ? pause() : start(true))}>
          <motion.i whileHover={{ scale: 1.08 }} whileTap={{ scale: 0.9 }}><Icon n={on ? "pause" : silentLoop ? "sound" : "play"} /></motion.i>
        </button>
      )}
    </div>
  );
}
