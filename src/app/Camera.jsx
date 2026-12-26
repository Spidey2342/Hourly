import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { label } from "../lib/core.js";
import { Icon, Modal } from "../ui/ui.jsx";

/* Crop to 3:4 and shrink before saving. */
export function shrink(src, w, h, mirror) {
  const W = 900, H = 1200, c = document.createElement("canvas"), x = c.getContext("2d"), s = Math.max(W / w, H / h);
  c.width = W; c.height = H;
  if (mirror) { x.translate(W, 0); x.scale(-1, 1); }
  x.drawImage(src, (W - w * s) / 2, (H - h * s) / 2, w * s, h * s);
  return c.toDataURL("image/jpeg", 0.82);
}

export default function Camera({ cam, group, onClose, onPick, onRetry, onPost }) {
  const video = useRef(null);
  const [facing, setFacing] = useState("user"), [status, setStatus] = useState("wait"); // wait | on | off
  const [shot, setShot] = useState(null), [posting, setPosting] = useState(false);
  const draft = cam.draft || shot, mirror = facing === "user";

  useEffect(() => {
    if (draft) return;
    let stream, live = true;
    setStatus("wait");
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false });
        if (!live) return stream.getTracks().forEach((t) => t.stop());
        video.current.srcObject = stream;
        await video.current.play();
        if (live) setStatus("on");
      } catch { if (live) setStatus("off"); }
    })();
    return () => { live = false; stream?.getTracks().forEach((t) => t.stop()); };
  }, [facing, !!draft]);

  const snap = () => { const v = video.current; setShot(shrink(v, v.videoWidth, v.videoHeight, mirror)); };
  return (
    <Modal className="full" label="Add a photo" onClose={onClose}>
      <div className="top"><button className="round" aria-label="Close" onClick={onClose}><Icon n="x" /></button><strong>{group}</strong><span className="gap" /></div>
      <div className="stage">
        {draft ? <img className="photo" src={draft} alt="Your photo" /> : <>
          <video ref={video} className="photo" playsInline muted style={{ transform: mirror ? "scaleX(-1)" : undefined, visibility: status === "on" ? "visible" : "hidden" }} />
          {status !== "on" && <p className="hint">{status === "wait" ? "Starting your camera…" : "Your camera isn't available. Allow camera access and reopen this, or choose a photo from your gallery."}</p>}
        </>}
        {shot && <motion.div className="flash" initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ duration: 0.45 }} />}
        <span className="sticker corner">{label(cam.x)}</span>
      </div>
      {draft ? (
        <div className="ctl">
          <button className="btn grow" onClick={() => (cam.gallery ? onPick() : (setShot(null), onRetry()))}>{cam.gallery ? "Choose another" : "Retake"}</button>
          <motion.button className="btn main grow" whileTap={{ scale: 0.94 }} disabled={posting} onClick={async () => { setPosting(true); if ((await onPost(draft, !!cam.gallery)) === false) setPosting(false); }}>{posting ? "Posting…" : "Post"}</motion.button>
        </div>
      ) : (
        <div className="ctl">
          <button className="side" onClick={onPick}><Icon n="img" />Gallery</button>
          <motion.button className="shutter" aria-label="Take photo" disabled={status !== "on"} onClick={snap} whileTap={{ scale: 0.85 }} />
          <button className="side" onClick={() => setFacing(mirror ? "environment" : "user")}><Icon n="flip" />Flip</button>
        </div>
      )}
    </Modal>
  );
}
