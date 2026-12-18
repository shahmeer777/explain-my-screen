"use client";
import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { useLenis } from "lenis/react";
import Hero from "./Hero";
import ReportView from "./ReportView";
import type { Report } from "@/lib/types";

// Calls the API and reads its progress lines as they arrive.
async function runAudit(url: string, onStep: (s: string) => void): Promise<Report> {
  const res = await fetch("/api/audit", { method: "POST", body: JSON.stringify({ url }) });
  if (!res.ok || !res.body) throw new Error("Our checker had a problem. Please try again in a minute.");
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    const lines = buf.split("\n");
    buf = lines.pop()!;
    for (const l of lines) {
      if (!l) continue;
      const m = JSON.parse(l);
      if (m.step) onStep(m.step);
      if (m.error) throw new Error(m.error);
      if (m.report) return m.report;
    }
  }
  throw new Error("The check stopped early. Please try again.");
}

const clean = (u: string) => u.trim().replace(/^https?:\/\//, "").replace(/\/$/, "");


export default function Home() {
  const [url, setUrl] = useState("");
  const [phase, setPhase] = useState<"idle" | "loading" | "done">("idle");
  const [steps, setSteps] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [report, setReport] = useState<Report | null>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const lenis = useLenis();

  const glide = (el: HTMLElement | null) => {
    if (lenis) lenis.scrollTo(el ?? 0, { offset: -16, duration: 1.2 });
    else window.scrollTo({ top: el ? el.getBoundingClientRect().top + scrollY - 16 : 0 });
  };

  async function run(e: React.FormEvent) {
    e.preventDefault();
    if (!url.trim() || phase === "loading") return;
    setError("");
    setSteps([]);
    setReport(null);
    setPhase("loading");
    setTimeout(() => glide(resultRef.current), 50);
    try {
      setReport(await runAudit(url, (s) => setSteps((st) => [...st, s])));
      setPhase("done");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setPhase("idle");
      glide(null);
    }
  }

  useEffect(() => {
    if (phase === "done") setTimeout(() => glide(resultRef.current), 80);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const again = () => {
    setUrl("");
    glide(null);
    setTimeout(() => inputRef.current?.focus(), 700);
  };


  return (
    <main>
      <Hero url={url} setUrl={setUrl} onSubmit={run} busy={phase === "loading"} error={error} inputRef={inputRef} />

      <div ref={resultRef}>
        <AnimatePresence mode="wait">
          {phase === "loading" && (
            <motion.section key="load" className="result wrap" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <div className="loading">
                <div className="scan" />
                <h2>Checking {clean(url)}</h2>
                <ul>
                  {steps.map((s, j) => (
                    <motion.li key={s} initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }}>
                      <span className={j === steps.length - 1 ? "dot live" : "dot"} />
                      {s}
                    </motion.li>
                  ))}
                </ul>
                <p className="small">This takes 15 to 40 seconds. We open the whole page on a laptop and a phone, like a visitor would.</p>
              </div>
            </motion.section>
          )}
        </AnimatePresence>
        {phase === "done" && report && <ReportView key={report.date + report.host} report={report} onAgain={again} />}
      </div>

      <section className="checks wrap" id="checks">
        <h2>More than a checklist</h2>
        <dl>
          {checks.map(([t, d], i) => (
            <motion.div key={t} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.5 }} transition={{ delay: (i % 3) * 0.07 }}>
              <dt>{t}</dt>
              <dd>{d}</dd>
            </motion.div>
          ))}
        </dl>
      </section>

      <section className="how" id="how">
        <div className="wrap how-grid">
          <h2>No guessing. We open it like a visitor would.</h2>
          <div className="how-text">
            <p>We load your page in a real Chrome browser twice, at laptop size and as an iPhone, scroll it top to bottom so every image loads, and take one long screenshot of each.</p>
            <p>Then we run the same accessibility rules big companies use (axe-core), weigh every image, time the load, read your words and look for things that seem clickable but aren&apos;t.</p>
            <p>Finally we apply the fixes we can to your real page and take a second screenshot, so you see the result before you change a line.</p>
          </div>
        </div>
      </section>

      <footer className="foot">
        <div className="wrap">
          <p className="foot-word">Explain My Screen</p>
          <div className="foot-row">
            <span>Free website check. Nothing is stored unless you share it.</span>
            <button className="btn red" onClick={again}>Mark my site</button>
          </div>
          <p className="credits">
            Sample sites are made up; their photos are real. Bread: <a href="https://commons.wikimedia.org/w/index.php?curid=174398221">“Sourdough bread with decorative scores”</a> by SueRostvold, <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. Flowers, pottery and living room: rawpixel, <a href="https://creativecommons.org/publicdomain/zero/1.0/">CC0</a>.
          </p>
        </div>
      </footer>
    </main>
  );
}

const checks: [string, string][] = [
  ["See it fixed", "Drag a slider across your real page and see it after our fixes. Not a mock-up."],
  ["Through their eyes", "Your page as a colour-blind visitor, someone with blurry vision, or a slow phone signal sees it."],
  ["Hear it", "Press play and hear your page the way a screen reader reads it to a blind visitor."],
  ["First 5 seconds", "Can a stranger tell what it is, why to care and what to click before they leave?"],
  ["Rage clicks", "Things that look clickable but aren't, and buttons too small for thumbs."],
  ["Laptop and phone", "Every check runs twice, once at laptop size and once as an iPhone, with its own score."],
  ["Contrast and text", "Text that blends in, text that's too small, and walls of words nobody finishes."],
  ["Images and speed", "Every image weighed and the load timed for real, with what each one costs."],
  ["Share and watch", "A link for your developer, a score card for LinkedIn, and a weekly email if the score moves."],
];
