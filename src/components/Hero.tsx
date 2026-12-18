"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { motion, AnimatePresence, useMotionValue, useSpring, useTransform, useReducedMotion } from "motion/react";
import Frame from "./Frame";
import SamplePage, { SAMPLE_H, SITES, sampleIssues } from "./SamplePage";
import { useReplay } from "./hooks";

// A different sample site on every visit: remember the last one and move on.
let firstSite: number | null = null;
function pickFirstSite() {
  if (firstSite === null) {
    let last = -1;
    try { last = Number(localStorage.getItem("ems-sample") ?? -1); } catch {}
    firstSite = (last + 1) % SITES.length;
    try { localStorage.setItem("ems-sample", String(firstSite)); } catch {}
  }
  return firstSite;
}
const noSub = () => () => {};

type Props = {
  url: string;
  setUrl: (v: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  busy: boolean;
  error: string;
  inputRef: React.RefObject<HTMLInputElement | null>;
};

export default function Hero({ url, setUrl, onSubmit, busy, error, inputRef }: Props) {
  const first = useSyncExternalStore(noSub, pickFirstSite, () => -1);
  const [shift, setShift] = useState(0);
  const idx = first < 0 ? -1 : (first + shift) % SITES.length;

  // mouse tilt
  const reduce = useReducedMotion();
  const mx = useMotionValue(0), my = useMotionValue(0);
  const sx = useSpring(mx, { stiffness: 60, damping: 16 }), sy = useSpring(my, { stiffness: 60, damping: 16 });
  const ry = useTransform(sx, (v) => -14 + v * 10);
  const rx = useTransform(sy, (v) => 8 - v * 6);
  const box = useRef<HTMLDivElement>(null);
  const move = (e: React.PointerEvent) => {
    if (reduce || e.pointerType !== "mouse") return;
    const b = box.current!.getBoundingClientRect();
    mx.set((e.clientX - b.left) / b.width - 0.5);
    my.set((e.clientY - b.top) / b.height - 0.5);
  };

  return (
    <header className="h3" onPointerMove={move} onPointerLeave={() => { mx.set(0); my.set(0); }}>
      <nav className="h3-nav wrap">
        <a href="#" className="h3-mark"><i aria-hidden>1</i>Explain My Screen</a>
        <span className="nav-links">
          <a href="#checks" className="link">What we check</a>
          <a href="#how" className="link">How it works</a>
        </span>
      </nav>

      <div className="h3-grid wrap">
        <motion.div className="h3-copy" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: [0.2, 0.8, 0.2, 1] }}>
          <h1>See what&apos;s wrong with your website.</h1>
          <p>We pin every problem on your real page, on a laptop and a phone, then show it fixed.</p>
          <form onSubmit={onSubmit} className="form">
            <label htmlFor="url" className="sr">Your website</label>
            <div className="field">
              <input id="url" ref={inputRef} inputMode="url" autoComplete="url" placeholder="yourwebsite.com" value={url} onChange={(e) => setUrl(e.target.value)} />
              <button className="btn red" disabled={busy}>{busy ? "Checking" : "Check my site"}</button>
            </div>
            <AnimatePresence>
              {error && (
                <motion.p className="err" role="alert" initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: [0, -6, 6, -3, 0] }} exit={{ opacity: 0 }}>
                  {error}
                </motion.p>
              )}
            </AnimatePresence>
            <p className="small">Free · No sign up · Results in about 30 seconds</p>
          </form>
        </motion.div>

        <div className="h3-stage" ref={box}>
          <AnimatePresence mode="wait">
            {idx >= 0 && <Scene key={idx} idx={idx} rx={rx} ry={ry} onNext={() => setShift((s) => s + 1)} />}
          </AnimatePresence>
        </div>
      </div>
    </header>
  );
}

type MV = ReturnType<typeof useTransform<number, number>>;

function Scene({ idx, rx, ry, onNext }: { idx: number; rx: MV; ry: MV; onNext: () => void }) {
  const site = SITES[idx];
  const [issues] = useState(() => sampleIssues(site));
  const r = useReplay(issues);
  useEffect(() => {
    if (!r.done || r.playing) return;
    const t = setTimeout(onNext, 3500);
    return () => clearTimeout(t);
  }, [r.done, r.playing, onNext]);
  const cur = r.active >= 0 ? issues[r.active] : null;

  return (
    <motion.div
      className="rig"
      style={{ rotateX: rx, rotateY: ry }}
      initial={{ opacity: 0, y: 40, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -20, scale: 0.97 }}
      transition={{ duration: 0.7, ease: [0.2, 0.8, 0.2, 1] }}
    >
      {/* laptop */}
      <div className="laptop">
        <div className="lid">
          <div className="screen">
            <Frame host={site.host} width={1280} pageHeight={SAMPLE_H} issues={issues} shown={r.shown} active={r.active} onPick={r.pick} viewH={340}>
              <SamplePage site={site} />
            </Frame>
          </div>
        </div>
        <div className="deck"><i /></div>
      </div>

      {/* phone */}
      <div className="phone">
        <div className="ph-screen" style={{ background: site.bg, color: site.ink, fontFamily: site.font }}>
          <div className="ph-bar"><b>{site.name}</b><span>☰</span></div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={site.photo} alt="" />
          <p className="ph-head">{site.headline}</p>
          <span className="ph-btn" style={{ background: site.ctaBg, color: site.ctaInk }}>{site.cta}</span>
          <span className={"ph-pin" + (r.shown > 1 ? " on" : "")} style={{ top: "26%" }}>2</span>
          <span className={"ph-pin" + (r.shown > 2 ? " on" : "")} style={{ top: "80%", left: "62%" }}>3</span>
        </div>
      </div>

      {/* floating cards */}
      <motion.div className="float score-card" animate={{ y: [0, -6, 0] }} transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}>
        <span>Score</span>
        <b>{r.score}</b>
      </motion.div>
      <div className="float issue-slot">
        <AnimatePresence mode="wait">
          {cur && (
            <motion.div key={cur.id} className="issue-card" initial={{ opacity: 0, y: 14, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.35 }}>
              <span className="mini-pin">{cur.id}</span>
              <div><b>{cur.title}</b><span>−{cur.points} points</span></div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <button className="float next-site" onClick={onNext} aria-label="Show another sample site">
        <span className="demo-dots" aria-hidden>{SITES.map((s, i) => <i key={s.host} className={i === idx ? "on" : ""} />)}</span>
        Another site
      </button>
    </motion.div>
  );
}
