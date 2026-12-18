"use client";
import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { useWidth } from "./hooks";
import type { View } from "@/lib/types";

// Shows the first screen for 5 seconds, then blurs everything that didn't help
// a visitor answer: what is it, why should I care, what do I click?
export default function FiveSeconds({ view, host }: { view: View; host: string }) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const [left, setLeft] = useState(5);
  const [run, setRun] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setLeft((v) => (v > 0 ? v - 1 : 0)), 1000);
    return () => clearInterval(t);
  }, [run]);

  const s = w / view.width || 0;
  const H = view.fold.height * s;
  const done = left === 0;
  const checks = view.fold.checks;
  const passed = checks.filter((c) => c.pass).length;
  const phone = view.device === "mobile";

  return (
    <div className={phone ? "grid-phone" : "result-grid"}>
      <div className="frame-col">
        <div className="frame">
          <div className="frame-bar"><span className="frame-host">{host}</span><span className="small" style={{ margin: 0 }}>First screen only</span></div>
          <div className="fold" ref={ref} style={{ height: H || 400 }}>
            {s > 0 && (
              <>
                <div className="fold-img" style={{ backgroundImage: `url(${view.shot})`, backgroundSize: `${w}px auto`, filter: done ? "blur(7px) grayscale(0.6)" : "none", opacity: done ? 0.55 : 1 }} />
                <AnimatePresence>
                  {done &&
                    checks.filter((c) => c.rect && c.rect.y < view.fold.height).map((c, i) => (
                      <motion.div
                        key={c.q}
                        className={"fold-win" + (c.pass ? "" : " bad") + (i % 2 ? " under" : "")}
                        initial={{ opacity: 0, scale: 0.94 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: 0.3 + i * 0.5, type: "spring", stiffness: 200, damping: 20 }}
                        style={{
                          left: c.rect!.x * s - 4, top: c.rect!.y * s - 4, width: c.rect!.w * s + 8, height: c.rect!.h * s + 8,
                          backgroundImage: `url(${view.shot})`, backgroundSize: `${w}px auto`, backgroundPosition: `${-c.rect!.x * s + 4}px ${-c.rect!.y * s + 4}px`,
                        }}
                      >
                        <span className="fold-tag">{c.q}</span>
                      </motion.div>
                    ))}
                </AnimatePresence>
                <AnimatePresence>
                  {!done && (
                    <motion.div className="count" key={left} initial={{ scale: 1.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.6, opacity: 0 }} transition={{ duration: 0.35 }}>
                      {left}
                    </motion.div>
                  )}
                </AnimatePresence>
              </>
            )}
          </div>
        </div>
      </div>
      <aside className="side">
        {!done ? (
          <>
            <p className="side-count">Look at the page. You have {left} seconds.</p>
            <h3>Could a stranger tell what this is?</h3>
            <p>Most visitors decide in a few seconds whether to stay. After the countdown, everything that didn&apos;t help them blurs out.</p>
          </>
        ) : (
          <>
            <p className="side-count">{passed} of 3 answered on the first screen</p>
            <h3>{passed === 3 ? "A stranger gets it." : passed === 2 ? "Almost there." : "Visitors are left guessing."}</h3>
            <ul className="answers">
              {checks.map((c, i) => (
                <motion.li key={c.q} className={c.pass ? "ok" : "bad"} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.3 + i * 0.5 }}>
                  <b>{c.q}</b>
                  <span className="ans">{c.answer}</span>
                  <span>{c.tip}</span>
                </motion.li>
              ))}
            </ul>
            <button className="btn ghost" onClick={() => { setLeft(5); setRun((r) => r + 1); }}>Try the 5 seconds again</button>
          </>
        )}
      </aside>
    </div>
  );
}
