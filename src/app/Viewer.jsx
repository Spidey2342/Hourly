import { useEffect, useState } from "react";
import { label } from "../lib/core.js";
import { photosAt, removePhoto, setReacts } from "../lib/store.js";
import { explain } from "../lib/cloud.js";
import { Avatar, Icon, Modal, StickerPad } from "../ui/ui.jsx";
import Safety from "./Safety.jsx";

export default function Viewer({ st, g, id, setId, say }) {
  const [, day, x] = id.split("|");
  const list = photosAt(st, g, day, +x), i = list.findIndex((p) => p.id === id), p = list[i];
  const [who, setWho] = useState(null);
  const go = (n) => setId(list[(i + n + list.length) % list.length].id);
  useEffect(() => {
    const key = (e) => { if (who) return; if (e.key === "ArrowLeft") go(-1); if (e.key === "ArrowRight") go(1); };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  });
  if (!p) return null;
  return (
    <Modal className="full" label={`${p.name}'s photo`} onClose={() => setId(null)}>
      <div className="top">
        <span className="who"><Avatar i={p.color ?? p.i} name={p.name} /><span><strong>{p.name}</strong>{p.gallery && <small>From gallery</small>}</span></span>
        {p.mine && <button className="round" aria-label="Remove your photo" onClick={() => { setId(null); removePhoto(p).then(() => say("Photo removed"), (e) => say(explain(e))); }}><Icon n="trash" /></button>}
        {!p.mine && p.pid && st.safety && <button className="round" aria-label={`Report or block ${p.name}`} onClick={() => setWho({ id: g.ids[p.i], name: p.name, photo: p.pid })}><Icon n="more" /></button>}
        <button className="round" aria-label="Close" onClick={() => setId(null)}><Icon n="x" /></button>
      </div>
      <StickerPad p={p} base={p.base} mine={p.own} onChange={(l) => setReacts(p, l)} w={900}>
        <span className="sticker corner">{label(p.x)}</span>
        {list.length > 1 && <><button className="round edge l" aria-label="Previous photo" onClick={() => go(-1)}><Icon n="prev" /></button><button className="round edge r" aria-label="Next photo" onClick={() => go(1)}><Icon n="next" /></button></>}
      </StickerPad>
      {who && <Safety who={who} group={g.id} say={say} onClose={() => setWho(null)} onBlocked={() => setId(null)} />}
    </Modal>
  );
}
