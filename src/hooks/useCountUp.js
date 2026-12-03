/**
 * useCountUp — animates a number from 0 to `target` once, when the element
 * carrying the returned ref first scrolls into view.
 *
 *   const { ref, value } = useCountUp(100, { duration: 1400, decimals: 0 });
 *   <span ref={ref}>{Math.round(value)}%</span>
 *
 * Rules: rAF-driven, transform-free (it only writes text), starts once,
 * and jumps straight to the target under prefers-reduced-motion.
 *
 * @param {number} target final value
 * @param {{ duration?: number, decimals?: number }} [options]
 * @returns {{ ref: React.RefObject<HTMLElement>, value: number }}
 */
import { useEffect, useRef, useState } from "react";

import { useReducedMotion } from "./useReducedMotion.js";

export function useCountUp(target, { duration = 1400 } = {}) {
  const ref = useRef(null);
  const [value, setValue] = useState(0);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (reduced) {
      setValue(target);
      return undefined;
    }

    const node = ref.current;
    if (!node) return undefined;

    let frame = 0;
    let started = false;

    const run = () => {
      const start = window.performance.now();
      const tick = (now) => {
        const progress = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - progress, 3); // ease-out cubic
        setValue(target * eased);
        if (progress < 1) frame = window.requestAnimationFrame(tick);
      };
      frame = window.requestAnimationFrame(tick);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !started) {
          started = true;
          observer.disconnect();
          run();
        }
      },
      { threshold: 0.4 }
    );
    observer.observe(node);

    return () => {
      observer.disconnect();
      window.cancelAnimationFrame(frame);
    };
  }, [target, duration, reduced]);

  return { ref, value };
}
