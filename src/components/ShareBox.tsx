"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { motion, AnimatePresence } from "motion/react";
import type { Report, View } from "@/lib/types";

// Share link, score card image, and weekly re-check sign-up.
export default function ShareBox({ report, view, after, shareId }: { report: Report; view: View; after: number; shareId?: string }) {
  const [id, setId] = useState(shareId ?? "");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [copied, setCopied] = useState(false);
  const origin = useSyncExternalStore(() => () => {}, () => location.origin, () => "");
  const link = id && origin ? `${origin}/r/${id}` : "";

  async function makeLink() {
    if (id) return `${location.origin}/r/${id}`;
    setBusy(true);
    setMsg("");
    try {
      const r = await fetch("/api/share", { method: "POST", body: JSON.stringify(report) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      setId(j.id);
      return `${location.origin}/r/${j.id}`;
    } catch (e) {
      setMsg(e instanceof Error && e.message ? e.message : "Couldn't make a link. Try again.");
      return "";
    } finally {
      setBusy(false);
    }
  }
  async function copyLink() {
    const l = await makeLink();
    if (!l) return;
    try {
      await navigator.clipboard.writeText(l);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  }
  async function post(where: "x" | "li") {
    const tab = window.open("", "_blank"); // open now so pop-up blockers allow it
    const l = await makeLink();
    if (!l) return tab?.close();
    const text = after > view.score
      ? `My website ${report.host} scores ${view.score}/100 on Explain My Screen. With the fixes it reaches ${after}.`
      : `My website ${report.host} scores ${view.score}/100 on Explain My Screen. See where it went wrong:`;
    const url = where === "x"
      ? `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(l)}`
      : `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(l)}`;
    if (tab) tab.location.href = url;
  }

  return (
    <div className="wrap share">
      <div className="share-card">
        <h3>Share it</h3>
        <p>A link opens this full report: replay, fixed view and receipt. Saved only when you press the button.</p>
        <div className="share-row">
          <button className="btn" onClick={copyLink} disabled={busy}>{copied ? "Link copied" : busy ? "Saving…" : id ? "Copy link" : "Make a share link"}</button>
          <button className="btn ghost" onClick={() => post("li")} disabled={busy}>Post on LinkedIn</button>
          <button className="btn ghost" onClick={() => post("x")} disabled={busy}>Post on X</button>
        </div>
        <AnimatePresence>{link && <motion.p className="share-link" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }}>{link}</motion.p>}</AnimatePresence>
        {msg && <p className="err">{msg}</p>}
        <ScoreCard host={report.host} score={view.score} after={after} device={view.device} />
      </div>
      <Watch url={report.url} score={report.score} />
    </div>
  );
}

function ScoreCard({ host, score, after, device }: { host: string; score: number; after: number; device: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [href, setHref] = useState("");
  useEffect(() => {
    const c = ref.current!;
    const g = c.getContext("2d")!;
    const draw = () => {
      const W = 1200, H = 630;
      g.fillStyle = "#ffffff"; g.fillRect(0, 0, W, H);
      g.fillStyle = "#0b0b0b"; g.fillRect(0, H - 90, W, 90);
      g.fillStyle = "#0b0b0b";
      g.font = "600 34px Inter, sans-serif";
      g.fillText(`${host} on a ${device === "mobile" ? "phone" : "laptop"}`, 64, 96);
      g.font = "700 300px 'Space Grotesk', sans-serif";
      g.fillText(String(score), 52, 390);
      const sw = g.measureText(String(score)).width;
      if (after > score) {
        g.fillStyle = "#ff3b1f";
        g.font = "700 90px 'Space Grotesk', sans-serif";
        g.fillText(`→ ${after}`, 52 + sw + 40, 390);
        g.font = "500 34px Inter, sans-serif";
        g.fillStyle = "#0b0b0b";
        g.fillText(`with ${after - score} points of fixes planned`, 64, 460);
      } else {
        g.font = "500 34px Inter, sans-serif";
        g.fillText("out of 100", 64, 460);
      }
      // a pin
      g.fillStyle = "#ff3b1f";
      g.beginPath(); g.arc(1080, 110, 34, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#fff"; g.font = "700 34px Inter, sans-serif"; g.textAlign = "center"; g.fillText("1", 1080, 122); g.textAlign = "left";
      g.fillStyle = "#fff"; g.font = "700 36px 'Space Grotesk', sans-serif";
      g.fillText("Explain My Screen", 64, H - 32);
      setHref(c.toDataURL("image/png"));
    };
    document.fonts.ready.then(draw);
  }, [host, score, after, device]);
  return (
    <div className="card-wrap">
      <canvas ref={ref} width={1200} height={630} className="card" aria-label={`Score card: ${host} scores ${score}`} />
      <a className="btn ghost" href={href} download={`${host}-score.png`}>Download the score card</a>
    </div>
  );
}

function Watch({ url, score }: { url: string; score: number }) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "ok" | "err">("idle");
  const [msg, setMsg] = useState("");
  async function go(e: React.FormEvent) {
    e.preventDefault();
    setState("busy");
    try {
      const r = await fetch("/api/watch", { method: "POST", body: JSON.stringify({ url, email, score }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      setState("ok");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Something went wrong.");
      setState("err");
    }
  }
  return (
    <div className="watch">
      <h3>Get a weekly check</h3>
      <p>We re-check this page every Monday and email you only if the score changes. Unsubscribe with one click.</p>
      <AnimatePresence mode="wait">
        {state === "ok" ? (
          <motion.p key="ok" className="watch-ok" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }}>
            Done. We&apos;ll write to {email} when the score moves from {score}.
          </motion.p>
        ) : (
          <motion.form key="f" onSubmit={go} exit={{ opacity: 0 }}>
            <label htmlFor="watch-email">Your email</label>
            <div className="field light">
              <input id="watch-email" type="email" required autoComplete="email" placeholder="you@company.com" value={email} onChange={(e) => setEmail(e.target.value)} />
              <button className="btn red" disabled={state === "busy"}>{state === "busy" ? "Saving" : "Watch it"}</button>
            </div>
            {state === "err" && <p className="err">{msg}</p>}
          </motion.form>
        )}
      </AnimatePresence>
    </div>
  );
}
