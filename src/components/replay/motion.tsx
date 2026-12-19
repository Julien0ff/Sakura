'use client';

import { useEffect, useRef } from 'react';
import { animate, motion, useReducedMotion, type Variants } from 'framer-motion';

const EASE = [0.22, 1, 0.36, 1] as const;

/** A screen: its `Rise` / `Letters` children come in one after the other, and leave together. */
export const screenMotion: Variants = {
  hidden: {},
  shown: { transition: { staggerChildren: 0.13, delayChildren: 0.22 } },
  gone: { opacity: 0, transition: { duration: 0.2 } },
};

const rise: Variants = {
  hidden: { opacity: 0, y: 28 },
  shown: { opacity: 1, y: 0, transition: { duration: 0.75, ease: EASE } },
};

export function Rise({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <motion.div variants={rise} className={className}>
      {children}
    </motion.div>
  );
}

const line: Variants = { hidden: {}, shown: { transition: { staggerChildren: 0.035 } } };
const letter: Variants = {
  hidden: { y: '105%' },
  shown: { y: 0, transition: { duration: 0.7, ease: EASE } },
};

/** Big word whose letters come up from behind its baseline. Wraps between words only. */
export function Letters({ text, className }: { text: string; className?: string }) {
  return (
    <motion.span variants={line} className={`block ${className ?? ''}`} style={{ fontFamily: 'var(--font-impact)' }}>
      <span className="sr-only">{text}</span>
      {text.split(' ').map((word, w) => (
        <span key={w} aria-hidden className="inline-block whitespace-nowrap mx-[0.12em]">
          {[...word].map((c, i) => (
            <span key={i} className="inline-block overflow-hidden align-bottom pt-[0.12em]">
              <motion.span variants={letter} className="inline-block">
                {c}
              </motion.span>
            </span>
          ))}
        </span>
      ))}
    </motion.span>
  );
}

/** Counts up to `value`. The final text keeps the width, so nothing around it moves. */
export function CountUp({ value, format, className }: { value: number; format: (n: number) => string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduced = useReducedMotion();
  const final = format(value);
  // `format` is an inline function: only the value restarts the count.
  const latest = useRef(format);
  useEffect(() => {
    latest.current = format;
  });
  useEffect(() => {
    const el = ref.current;
    if (!el || reduced) return;
    el.textContent = latest.current(0);
    const run = animate(0, value, { duration: 1.5, delay: 0.3, ease: [0.16, 1, 0.3, 1], onUpdate: (n) => (el.textContent = latest.current(n)) });
    return () => run.stop();
  }, [value, reduced]);
  return (
    <motion.span variants={rise} className={`relative inline-block ${className ?? ''}`} style={{ fontFamily: 'var(--font-impact)' }}>
      <span className="opacity-0">{final}</span>
      <span ref={ref} aria-hidden className="absolute inset-0 text-center whitespace-nowrap">
        {final}
      </span>
    </motion.span>
  );
}

/** Horizontal bar drawn from the left. */
export function Bar({ ratio, color }: { ratio: number; color: string }) {
  return (
    <motion.span
      aria-hidden
      className="block h-1.5 rounded-full origin-left"
      style={{ width: `${Math.max(ratio * 100, 3)}%`, backgroundColor: color }}
      variants={{ hidden: { scaleX: 0 }, shown: { scaleX: 1, transition: { duration: 0.9, delay: 0.15, ease: EASE } } }}
    />
  );
}

/** Poster put down on the screen, slightly tilted. */
export const posterDrop: Variants = {
  hidden: { opacity: 0, scale: 1.25, rotate: 9 },
  shown: { opacity: 1, scale: 1, rotate: -3, transition: { type: 'spring', stiffness: 120, damping: 14 } },
};
