"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Issue } from "@/lib/types";

const STEP_MS = 1700;

// Drops pins one at a time. Score = 100 minus the points of pins shown so far.
export function useReplay(issues: Issue[], { loop = false, auto = true } = {}) {
  const [active, setActive] = useState(-1);
  const [shown, setShown] = useState(0);
  const [playing, setPlaying] = useState(auto);
  const n = issues.length;

  useEffect(() => {
    if (!playing) return;
    const t = setTimeout(
      () => {
        if (active < n - 1) {
          setActive(active + 1);
          setShown((s) => Math.max(s, active + 2));
        } else if (loop) {
          setActive(-1);
          setShown(0);
        } else setPlaying(false);
      },
      active === -1 ? 700 : active === n - 1 && loop ? 4000 : STEP_MS,
    );
    return () => clearTimeout(t);
  }, [playing, active, n, loop]);

  const pick = (i: number) => {
    setPlaying(false);
    setActive(i);
    setShown((s) => Math.max(s, i + 1));
  };
  const restart = useCallback(() => {
    setActive(-1);
    setShown(0);
    setPlaying(true);
  }, []);
  const lost = issues.slice(0, shown).reduce((a, i) => a + i.points, 0);
  return { active, shown, playing, setPlaying, pick, restart, score: Math.max(0, 100 - lost), done: shown >= n };
}

export function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}
