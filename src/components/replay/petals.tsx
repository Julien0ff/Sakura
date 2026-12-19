'use client';

import { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { ANGLES, PETAL_D } from '@/components/ui/sakura-flower';

const COUNT = 14;
/** Where the big blossom rests on each screen (% of the viewport, always partly off it). */
const SPOTS = [
  { x: 88, y: 14, size: 110, rotate: 0 },
  { x: 8, y: 92, size: 120, rotate: 70 },
  { x: 96, y: 78, size: 95, rotate: 130 },
  { x: 4, y: 10, size: 105, rotate: 200 },
  { x: 60, y: 104, size: 130, rotate: 265 },
];

/** Flat silhouette of the logo's flower. */
function Blossom({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" fill="currentColor" className={className} aria-hidden>
      {ANGLES.map((a) => (
        <path key={a} d={PETAL_D} transform={`rotate(${a} 50 50) translate(0 -1)`} />
      ))}
    </svg>
  );
}

/**
 * Behind every screen: one large blossom that travels from screen to screen, and a few petals
 * falling slowly. `screen` changes send a gust through them.
 */
export function ReplayBackdrop({ screen, direction, color }: { screen: number; direction: 1 | -1; color: string }) {
  const spot = SPOTS[screen % SPOTS.length];
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden transition-colors duration-700" style={{ color }}>
      <motion.div
        className="absolute w-[1vmax] h-[1vmax] -translate-x-1/2 -translate-y-1/2 opacity-[0.1]"
        initial={false}
        animate={{ left: `${spot.x}%`, top: `${spot.y}%`, rotate: spot.rotate, scale: spot.size }}
        transition={{ duration: 1.5, ease: [0.22, 1, 0.36, 1] }}
      >
        <Blossom className="w-full h-full" />
      </motion.div>
      <FallingPetals screen={screen} direction={direction} color={color} />
    </div>
  );
}

type Petal = { x: number; y: number; size: number; fall: number; sway: number; phase: number; angle: number; spin: number };

function FallingPetals({ screen, direction, color }: { screen: number; direction: 1 | -1; color: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const live = useRef({ color, wind: 0 });

  useEffect(() => {
    live.current.color = color;
  }, [color]);
  useEffect(() => {
    if (screen > 0 || direction < 0) live.current.wind = -direction * 420;
  }, [screen, direction]);

  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext('2d');
    if (!el || !ctx) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const shape = new Path2D(PETAL_D);
    let w = 0;
    let h = 0;
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = el.clientWidth;
      h = el.clientHeight;
      el.width = w * dpr;
      el.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (still) draw(0);
    };
    const petals: Petal[] = Array.from({ length: COUNT }, (_, i) => ({
      x: Math.random(),
      y: (i + Math.random()) / COUNT,
      size: 12 + Math.random() * 16,
      fall: 18 + Math.random() * 22,
      sway: 14 + Math.random() * 22,
      phase: Math.random() * Math.PI * 2,
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.7,
    }));
    const draw = (t: number) => {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = live.current.color;
      ctx.globalAlpha = 0.24;
      for (const p of petals) {
        ctx.save();
        ctx.translate(p.x * w + Math.sin(t * 0.6 + p.phase) * p.sway, p.y * h);
        ctx.rotate(p.angle);
        // Turning over as it falls.
        const k = p.size / 45;
        ctx.scale(k * (0.55 + 0.45 * Math.abs(Math.cos(t * 0.5 + p.phase))), k);
        ctx.translate(-50, -30);
        ctx.fill(shape);
        ctx.restore();
      }
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    if (still) return () => observer.disconnect();

    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const wind = live.current.wind;
      live.current.wind = wind * Math.exp(-dt * 2.2);
      for (const p of petals) {
        p.y += (p.fall * dt) / Math.max(h, 1);
        p.x += (wind * dt * (p.size / 22)) / Math.max(w, 1);
        p.angle += (p.spin + wind * 0.004) * dt;
        if (p.y > 1.06) {
          p.y = -0.06;
          p.x = Math.random();
        }
        if (p.x < -0.1) p.x = 1.1;
        else if (p.x > 1.1) p.x = -0.1;
      }
      draw(now / 1000);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);

  return <canvas ref={canvas} className="absolute inset-0 w-full h-full" />;
}
