"use client";
import { motion } from "motion/react";

// Each digit is a column 0–9 that rolls to its place, like a petrol pump.
export default function Odometer({ value, className }: { value: number; className?: string }) {
  const digits = String(Math.max(0, Math.round(value))).split("");
  return (
    <span className={"odo " + (className ?? "")} aria-label={String(value)} role="img">
      {digits.map((d, i) => (
        <span className="odo-d" key={digits.length - i} aria-hidden>
          <motion.span
            className="odo-col"
            animate={{ y: `${-Number(d) * 10}%` }}
            transition={{ type: "spring", stiffness: 90, damping: 16, delay: (digits.length - i) * 0.05 }}
          >
            {"0123456789".split("").map((n) => (
              <span key={n}>{n}</span>
            ))}
          </motion.span>
        </span>
      ))}
    </span>
  );
}
