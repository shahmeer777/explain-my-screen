"use client";
import { useState } from "react";
import { motion } from "motion/react";
import Odometer from "./Odometer";
import ShareBox from "./ShareBox";
import type { Report, View } from "@/lib/types";

export default function Receipt({ report, view, shareId, onAgain }: { report: Report; view: View; shareId?: string; onAgain?: () => void }) {
  const [done, setDone] = useState<Set<string>>(new Set());
  const [copied, setCopied] = useState(false);
  const gained = view.issues.filter((i) => done.has(i.id)).reduce((a, i) => a + i.points, 0);
  const best = Math.min(100, view.score + view.issues.reduce((a, i) => a + i.points, 0));
  const now = Math.min(100, view.score + gained);
  const date = new Date(report.date).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  const label = view.device === "mobile" ? "on a phone" : "on a laptop";

  const toggle = (id: string) =>
    setDone((d) => {
      const n = new Set(d);
      if (n.has(id)) n.delete(id); else n.add(id);
      return n;
    });

  async function copy() {
    const lines = [
      `Explain My Screen report for ${report.host} ${label} (${date})`,
      `Score: ${view.score}/100. Fix everything below to reach ${best}.`,
      "",
      ...view.issues.map((i) => `${i.id}. ${i.title} (+${i.points})\n   ${i.note}\n   Fix: ${i.fix}`),
      "",
      view.good.length ? `Already good: ${view.good.join(", ")}.` : "",
    ];
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  }

  const verdict = now >= 90 ? "In great shape." : now >= 75 ? "Good, with a few things to fix." : now >= 50 ? "Needs work, but nothing scary." : "Visitors are struggling here.";

  return (
    <section className="rc" id="receipt">
      <div className="wrap rc-grid">
        <div className="rc-score">
          <p className="rc-host">{report.host} {label}</p>
          <Odometer value={now} className="rc-num" />
          <p className="rc-verdict">{verdict}</p>
          <p className="rc-sub">Tick the fixes you plan to make and watch the score climb. Fix everything and it reaches {best}.</p>
          <div className="rc-actions">
            <button className="btn" onClick={copy}>{copied ? "Copied" : "Copy the report"}</button>
            {onAgain && <button className="btn ghost" onClick={onAgain}>Check another site</button>}
          </div>
          {view.good.length > 0 && (
            <div className="rc-good">
              <h3>Already good</h3>
              <ul>{view.good.map((g) => <li key={g}>{g}</li>)}</ul>
            </div>
          )}
        </div>

        <motion.div className="paper" initial={{ y: -40, opacity: 0 }} whileInView={{ y: 0, opacity: 1 }} viewport={{ once: true, amount: 0.2 }} transition={{ type: "spring", stiffness: 120, damping: 16 }}>
          <div className="paper-head">
            <h3>Fix receipt</h3>
            <p>{report.host} · {date}</p>
          </div>
          <ul className="paper-list">
            {view.issues.map((i, n) => (
              <motion.li key={i.id} initial={{ opacity: 0, y: -8 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: 0.15 + n * 0.08 }}>
                <label className={done.has(i.id) ? "done" : ""}>
                  <input type="checkbox" checked={done.has(i.id)} onChange={() => toggle(i.id)} />
                  <span className="tick" aria-hidden />
                  <span className="paper-txt">
                    <b>{i.title}</b>
                    <span>{i.fix}</span>
                  </span>
                  <span className="pts">+{i.points}</span>
                </label>
              </motion.li>
            ))}
          </ul>
          <div className="paper-sum">
            <span>Score today</span><span>{view.score}</span>
            <span>Points ticked</span><span>+{gained}</span>
            <b>Score after fixes</b><b>{now}</b>
          </div>
          <p className="paper-foot">Load {(view.stats.loadMs / 1000).toFixed(1)} s · {(view.stats.bytes / 1048576).toFixed(1)} MB · {view.stats.requests} files</p>
        </motion.div>
      </div>
      <ShareBox report={report} view={view} after={now} shareId={shareId} />
    </section>
  );
}
