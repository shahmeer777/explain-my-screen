"use client";
import { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import Frame from "./Frame";
import Eyes from "./Eyes";
import FiveSeconds from "./FiveSeconds";
import Receipt from "./Receipt";
import { useReplay } from "./hooks";
import type { Device, Report, View } from "@/lib/types";

const TABS = [
  ["replay", "Replay"],
  ["fixed", "See it fixed"],
  ["eyes", "Through their eyes"],
  ["five", "First 5 seconds"],
] as const;
type Tab = (typeof TABS)[number][0];

export default function ReportView({ report, shareId, onAgain }: { report: Report; shareId?: string; onAgain?: () => void }) {
  const [device, setDevice] = useState<Device>("desktop");
  const [tab, setTab] = useState<Tab>("replay");
  const view = report[device];

  return (
    <>
      <section className="result wrap">
        <div className="result-head">
          <h2>{view.issues.length ? `${view.issues.length} things to fix on ${report.host}` : `Nothing to fix on ${report.host}`}</h2>
          <div className="seg" role="group" aria-label="Device">
            {(["desktop", "mobile"] as const).map((d) => (
              <button key={d} className={device === d ? "on" : ""} onClick={() => setDevice(d)} aria-pressed={device === d}>
                {device === d && <motion.span layoutId="seg" className="seg-bg" transition={{ type: "spring", stiffness: 500, damping: 36 }} />}
                <span>{d === "desktop" ? "Laptop" : "Phone"}</span>
                <b>{report[d].score}</b>
              </button>
            ))}
          </div>
        </div>

        <nav className="tabs" aria-label="Report views">
          {TABS.map(([id, label]) => (
            <button key={id} className={tab === id ? "on" : ""} onClick={() => setTab(id)} aria-current={tab === id}>
              {label}
              {tab === id && <motion.span layoutId="tab" className="tab-line" transition={{ type: "spring", stiffness: 500, damping: 36 }} />}
            </button>
          ))}
        </nav>

        <AnimatePresence mode="wait">
          <motion.div key={tab + device} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.25 }}>
            {tab === "replay" && <Replay view={view} host={report.host} />}
            {tab === "fixed" && <Fixed view={view} host={report.host} />}
            {tab === "eyes" && <Eyes view={view} host={report.host} />}
            {tab === "five" && <FiveSeconds view={view} host={report.host} />}
          </motion.div>
        </AnimatePresence>
      </section>
      <Receipt key={device} report={report} view={view} shareId={shareId} onAgain={onAgain} />
    </>
  );
}

const frameCls = (v: View) => (v.device === "mobile" ? "grid-phone" : "result-grid");

// Says plainly when a long page was cut, and how many problems sit below the cut.
function CutNote({ view }: { view: View }) {
  const full = view.fullHeight ?? view.height;
  if (full <= view.height + 40) return null;
  const vh = view.fold.height;
  const shown = Math.max(1, Math.round(view.height / vh));
  const total = Math.max(shown + 1, Math.round(full / vh));
  const below = view.issues.filter((i) => i.below).length;
  return (
    <p className="cut-note">
      Long page: the picture shows the first {shown} screens of {total}. Every check still covered the whole page
      {below ? `, and ${below} problem${below > 1 ? "s" : ""} further down ${below > 1 ? "are" : "is"} listed without a pin.` : "."}
    </p>
  );
}

function Replay({ view, host }: { view: View; host: string }) {
  const r = useReplay(view.issues);
  const cur = r.active >= 0 ? view.issues[r.active] : null;
  const n = view.issues.length;
  return (
    <div className={frameCls(view)}>
      <div className="frame-col">
        <Frame host={host} width={view.width} pageHeight={view.height} issues={view.issues} shown={r.shown} active={r.active} onPick={r.pick} score={r.score} viewH={view.device === "mobile" ? 700 : 680}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={view.shot} alt={`Screenshot of ${host}`} width={view.width} />
        </Frame>
        <CutNote view={view} />
      </div>
      <aside className="side">
        <AnimatePresence mode="wait">
          <motion.div key={r.active} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }} transition={{ duration: 0.25 }} className="side-now">
            {cur ? (
              <>
                <p className="side-count">
                  {cur.below ? `Further down the page · costs ${cur.points} points` : `Pin ${cur.id} of ${n} · costs ${cur.points} points`}
                </p>
                <h3>{cur.title}</h3>
                <p>{cur.note}</p>
                <p className="side-fix"><b>Fix:</b> {cur.fix}</p>
              </>
            ) : (
              <h3>{n ? "Starting the replay" : "Nothing to pin. Nice work."}</h3>
            )}
          </motion.div>
        </AnimatePresence>
        {n > 0 && (
          <div className="side-ctrl">
            <button className="btn ghost" onClick={() => r.pick(Math.max(0, r.active - 1))} disabled={r.active <= 0}>Back</button>
            {r.done && !r.playing ? (
              <button className="btn" onClick={r.restart}>Replay</button>
            ) : (
              <button className="btn" onClick={() => r.setPlaying(!r.playing)}>{r.playing ? "Pause" : "Play"}</button>
            )}
            <button className="btn ghost" onClick={() => r.pick(Math.min(n - 1, r.active + 1))} disabled={r.active >= n - 1}>Next</button>
          </div>
        )}
        <ul className="side-list">
          {view.issues.map((it, i) => (
            <li key={it.id}>
              <button className={i === r.active ? "on" : ""} onClick={() => r.pick(i)} disabled={i >= r.shown && r.playing}>
                <span className={"mini-pin" + (it.below ? " below" : "")}>{it.id}</span>
                <span className="side-title">
                  {it.title}
                  {it.below && <em>Further down the page</em>}
                </span>
                <span className="pts">−{it.points}</span>
              </button>
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}

function Fixed({ view, host }: { view: View; host: string }) {
  if (!view.fixedShot)
    return (
      <div className="empty">
        <h3>Nothing we can show fixed here</h3>
        <p>The problems on this page (like image weight, speed or missing descriptions) don&apos;t change how it looks. The receipt below lists them.</p>
      </div>
    );
  const visual = view.issues.filter((i) => i.fixed).reduce((a, i) => a + i.points, 0);
  return (
    <div className={frameCls(view)}>
      <div className="frame-col">
        <Frame host={host} width={view.width} pageHeight={view.height} after={{ src: view.fixedShot, height: view.fixedHeight }} scroll viewH={view.device === "mobile" ? 700 : 680} score={Math.min(100, view.score + visual)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={view.shot} alt={`Screenshot of ${host} before fixes`} width={view.width} />
        </Frame>
      </div>
      <aside className="side">
        <p className="side-count">Drag the handle. Scroll to see more.</p>
        <h3>Your page, fixed</h3>
        <p>This is your real page with our fixes applied, not a mock-up. These changes alone are worth {visual} points.</p>
        <ul className="fix-list">
          {view.fixes.map((f, i) => (
            <motion.li key={f} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 + i * 0.1 }}>
              {f}
            </motion.li>
          ))}
        </ul>
        <p className="small">Speed, image weight and missing descriptions aren&apos;t visible, so they aren&apos;t in the picture.</p>
      </aside>
    </div>
  );
}
