"use client";
import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import Frame from "./Frame";
import type { View } from "@/lib/types";

const MODES = [
  { id: "normal", label: "Normal", who: "How you see it." },
  { id: "deut", label: "Red-green colour blind", who: "About 1 in 12 men. Reds and greens look alike, so red error text and green buttons can vanish." },
  { id: "trit", label: "Blue-yellow colour blind", who: "Rare, but blues and yellows blur together." },
  { id: "blur", label: "Blurry vision", who: "Older visitors, or anyone without their glasses. Small, light text disappears first." },
  { id: "slow", label: "Slow phone signal", who: "Your page on a 3G connection, timed from its real size. Many people leave after 3 seconds." },
  { id: "reader", label: "Screen reader", who: "How a blind visitor hears your page, in the order it's read out." },
] as const;
type Mode = (typeof MODES)[number]["id"];

export default function Eyes({ view, host }: { view: View; host: string }) {
  const [mode, setMode] = useState<Mode>("normal");
  const m = MODES.find((x) => x.id === mode)!;
  const phone = view.device === "mobile";
  const filter =
    mode === "deut" ? "url(#ems-deut)" : mode === "trit" ? "url(#ems-trit)" : mode === "blur" ? `blur(${phone ? 1.6 : 3}px) contrast(0.85)` : undefined;

  // slow signal
  const [t, setT] = useState(0);
  const est = Math.max(0.6, view.stats.est3g);
  useEffect(() => {
    if (mode !== "slow") return;
    const start = performance.now();
    let raf = 0;
    const tick = () => {
      const s = (performance.now() - start) / 1000;
      setT(Math.min(s, est));
      if (s < est) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [mode, est]);

  // screen reader
  const [ri, setRi] = useState(-1);
  const [playing, setReading] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const items = view.reading;
  const reading = playing && mode === "reader" && ri < items.length;
  useEffect(() => {
    if (!reading) return;
    const it = items[ri];
    if (!it) return;
    const next = () => setRi((i) => i + 1);
    const synth = typeof window !== "undefined" ? window.speechSynthesis : undefined;
    if (synth) {
      synth.cancel();
      const u = new SpeechSynthesisUtterance(it.text + (it.problem ? `. ${it.problem}` : ""));
      u.rate = 1.15;
      u.onend = next;
      u.onerror = next;
      synth.speak(u);
    } else timer.current = setTimeout(next, 2200);
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [reading, ri, items]);
  useEffect(() => () => window.speechSynthesis?.cancel(), []);

  const cur = mode === "reader" && ri >= 0 ? items[ri] : null;
  const problems = items.filter((i) => i.problem).length;

  return (
    <div className={phone ? "grid-phone" : "result-grid"}>
      <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden>
        <filter id="ems-deut"><feColorMatrix type="matrix" values="0.625 0.375 0 0 0 0.7 0.3 0 0 0 0 0.3 0.7 0 0 0 0 0 1 0" /></filter>
        <filter id="ems-trit"><feColorMatrix type="matrix" values="0.95 0.05 0 0 0 0 0.433 0.567 0 0 0 0.475 0.525 0 0 0 0 0 1 0" /></filter>
      </svg>
      <div className="frame-col">
        <Frame
          host={host}
          width={view.width}
          pageHeight={view.height}
          filter={filter}
          focus={cur ? cur.rect : null}
          highlight={cur ? cur.rect : null}
          reveal={mode === "slow" ? t / est : null}
          scroll={mode !== "reader"}
          viewH={phone ? 700 : 680}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={view.shot} alt={`Screenshot of ${host}`} width={view.width} />
        </Frame>
        {mode === "slow" && (
          <div className="timer">
            <b>{t.toFixed(1)} s</b>
            <div className="timer-bar">
              <motion.i style={{ width: `${(t / Math.max(est, 3.5)) * 100}%` }} className={t > 3 ? "late" : ""} />
              <span className="timer-mark" style={{ left: `${(3 / Math.max(est, 3.5)) * 100}%` }}>3 s</span>
            </div>
            <span>{t >= est ? (est > 3 ? `Fully loaded after ${est} s. Many visitors were gone at 3 s.` : `Loaded in ${est} s. Under 3 seconds, well done.`) : "Loading on 3G…"}</span>
          </div>
        )}
      </div>
      <aside className="side">
        <div className="modes" role="radiogroup" aria-label="Who is looking">
          {MODES.map((x) => (
            <button key={x.id} role="radio" aria-checked={mode === x.id} className={mode === x.id ? "on" : ""} onClick={() => { setMode(x.id); setRi(-1); setReading(false); window.speechSynthesis?.cancel(); }}>
              {x.label}
            </button>
          ))}
        </div>
        <AnimatePresence mode="wait">
          <motion.p key={mode} className="who" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            {m.who}
          </motion.p>
        </AnimatePresence>
        {mode === "slow" && <button className="btn" onClick={() => { setMode("normal"); setTimeout(() => setMode("slow"), 30); }}>Load it again</button>}
        {mode === "reader" && (
          <>
            <div className="side-ctrl">
              <button className="btn" onClick={() => { if (reading) { setReading(false); window.speechSynthesis?.cancel(); } else { setRi((i) => (i < 0 || i >= items.length ? 0 : i)); setReading(true); } }}>
                {reading ? "Stop" : ri > 0 ? "Keep listening" : "Listen"}
              </button>
              <span className="small">{problems ? `${problems} things the reader stumbles on` : "No stumbles found"}</span>
            </div>
            <ol className="read-list" data-lenis-prevent>
              {items.map((it, i) => (
                <li key={i} className={(i === ri ? "on " : "") + (it.problem ? "bad" : "")}>
                  <button onClick={() => { setReading(false); window.speechSynthesis?.cancel(); setRi(i); }}>
                    <span>{it.text}</span>
                    {it.problem && <em>{it.problem}</em>}
                  </button>
                </li>
              ))}
            </ol>
          </>
        )}
      </aside>
    </div>
  );
}
