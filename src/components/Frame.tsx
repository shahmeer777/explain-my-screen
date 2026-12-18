"use client";
import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import type { Issue, Rect } from "@/lib/types";

const spring = { type: "spring", stiffness: 520, damping: 22 } as const;

type Props = {
  host: string;
  width: number; // page width in CSS px (1280 laptop, 390 phone)
  pageHeight: number;
  viewH?: number;
  issues?: Issue[];
  shown?: number;
  active?: number;
  onPick?: (i: number) => void;
  score?: number | null;
  scanning?: boolean;
  after?: { src: string; height: number } | null; // before/after slider
  filter?: string; // CSS filter for "through their eyes"
  focus?: Rect | null; // scroll here (overrides the active pin)
  highlight?: Rect | null;
  reveal?: number | null; // 0..1, top-down loading curtain
  scroll?: boolean; // let the visitor scroll the page freely
  children: React.ReactNode;
};

export default function Frame(p: Props) {
  const { host, width, pageHeight, viewH = 620, issues = [], shown = 0, active = -1, onPick = () => {}, score = null } = p;
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(width / 2);
  const [pos, setPos] = useState(0.5);
  const drag = useRef(false);
  useEffect(() => {
    const el = box.current!;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const s = w / width;
  const fullH = Math.max(pageHeight, p.after?.height ?? 0);
  const H = Math.min(viewH, fullH * s);
  const target = p.focus !== undefined ? p.focus : issues[active]?.rect;
  const max = Math.max(0, fullH * s - H);
  const ty = p.scroll ? 0 : target ? -Math.min(max, Math.max(0, (target.y + target.h / 2) * s - H / 2.4)) : 0;

  const wide = issues.map((it, i) => ({ it, i })).filter((x) => !x.it.rect && !x.it.below);
  const nudge = issues.map((it, i) =>
    it.rect ? issues.slice(0, i).filter((o) => o.rect && Math.abs(o.rect.x - it.rect!.x) < 24 && Math.abs(o.rect.y - it.rect!.y) < 24).length * 34 : 0,
  );

  const move = (e: React.PointerEvent) => {
    if (!drag.current) return;
    const r = box.current!.getBoundingClientRect();
    setPos(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)));
  };

  return (
    <div className="frame">
      <div className="frame-bar">
        <span className="frame-host">{host}</span>
        <span className="frame-wide">
          <AnimatePresence>
            {wide.filter((x) => x.i < shown).map(({ it, i }) => (
              <motion.button key={it.id + host} className={"chip" + (i === active ? " on" : "")} initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0, opacity: 0 }} transition={spring} onClick={() => onPick(i)}>
                {it.id} · {it.title}
              </motion.button>
            ))}
          </AnimatePresence>
        </span>
      </div>
      <div
        className="frame-view"
        ref={box}
        style={{ height: H }}
        onPointerMove={move}
        onPointerUp={() => (drag.current = false)}
        onPointerLeave={() => (drag.current = false)}
      >
        <div className={"frame-scroll" + (p.scroll ? " on" : "")} data-lenis-prevent={p.scroll ? "" : undefined}>
        <motion.div className="frame-layer" style={{ height: fullH * s }} animate={{ y: ty }} transition={{ type: "spring", stiffness: 70, damping: 18 }}>
          <div className="frame-page" style={{ width, height: pageHeight, transform: `scale(${s})`, filter: p.filter }}>
            {p.children}
          </div>
          {p.after && (
            <div className="frame-page after" style={{ width, height: p.after.height, transform: `scale(${s})`, clipPath: `inset(0 0 0 ${pos * 100}%)` }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.after.src} alt="The same page with the fixes applied" width={width} />
            </div>
          )}
          <AnimatePresence>
            {issues.map((it, i) =>
              it.rect && i < shown ? <Pin key={it.id + host} it={it} s={s} dx={nudge[i]} on={i === active} dim={active >= 0 && i !== active} onClick={() => onPick(i)} /> : null,
            )}
          </AnimatePresence>
          <AnimatePresence>
            {p.highlight && (
              <motion.div
                className="mark on hl"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1, left: p.highlight.x * s - 6, top: p.highlight.y * s - 6, width: p.highlight.w * s + 12, height: p.highlight.h * s + 12 }}
                exit={{ opacity: 0 }}
                transition={{ type: "spring", stiffness: 260, damping: 28 }}
              />
            )}
          </AnimatePresence>
        </motion.div>
        </div>

        {p.after && (
          <div className="slider" style={{ left: `${pos * 100}%` }}>
            <span className="slider-tag l">Before</span>
            <span className="slider-tag r">After</span>
            <button
              className="knob"
              role="slider"
              aria-label="Drag to compare before and after"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(pos * 100)}
              onPointerDown={(e) => { drag.current = true; (e.target as HTMLElement).setPointerCapture?.(e.pointerId); }}
              onPointerMove={move}
              onPointerUp={() => (drag.current = false)}
              onKeyDown={(e) => {
                if (e.key === "ArrowLeft") setPos((v) => Math.max(0, v - 0.05));
                if (e.key === "ArrowRight") setPos((v) => Math.min(1, v + 0.05));
              }}
            >
              <span aria-hidden>‹ ›</span>
            </button>
          </div>
        )}
        {p.reveal != null && p.reveal < 1 && (
          <div className="curtain" style={{ top: `${p.reveal * 100}%` }}>
            <span>Still loading…</span>
          </div>
        )}
        {p.scanning && <div className="scan" />}
        {score != null && (
          <motion.div className="frame-score" key={host} initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>
            <span>Score</span>
            <b>{score}</b>
          </motion.div>
        )}
      </div>
    </div>
  );
}

function Pin({ it, s, dx, on, dim, onClick }: { it: Issue; s: number; dx: number; on: boolean; dim: boolean; onClick: () => void }) {
  const r = it.rect!;
  const pad = 6;
  return (
    <>
      <motion.div
        className={"mark" + (on ? " on" : "")}
        style={{ left: r.x * s - pad, top: r.y * s - pad, width: r.w * s + pad * 2, height: r.h * s + pad * 2 }}
        initial={{ opacity: 0, scale: 1.08 }}
        animate={{ opacity: dim ? 0.25 : 1, scale: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.35 }}
      />
      <motion.button
        className={"pin" + (on ? " on" : "")}
        aria-label={`Issue ${it.id}: ${it.title}`}
        style={{ left: Math.max(2, r.x * s - pad - 15) + dx, top: Math.max(2, r.y * s - pad - 15) }}
        initial={{ scale: 0, y: -24 }}
        animate={{ scale: on ? 1.2 : dim ? 0.85 : 1, y: 0 }}
        exit={{ scale: 0 }}
        whileHover={{ scale: 1.25 }}
        whileTap={{ scale: 0.9 }}
        transition={spring}
        onClick={onClick}
      >
        {it.id}
      </motion.button>
    </>
  );
}
