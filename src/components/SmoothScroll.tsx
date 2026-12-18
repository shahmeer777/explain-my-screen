"use client";
import { ReactLenis } from "lenis/react";
import "lenis/dist/lenis.css";

// Smooth, weighted page scrolling. Inner scroll areas opt out with data-lenis-prevent.
export default function SmoothScroll({ children }: { children: React.ReactNode }) {
  return (
    <ReactLenis root options={{ lerp: 0.1, wheelMultiplier: 1, anchors: { offset: -72 } }}>
      {children}
    </ReactLenis>
  );
}
