'use client';

import { useState } from 'react';
import { formatWatchTime, type Bucket, type Period } from '@/lib/watch-stats';

const weekday = new Intl.DateTimeFormat('fr-FR', { weekday: 'short' });
const dayMonth = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' });
const fullDay = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
const month = new Intl.DateTimeFormat('fr-FR', { month: 'short' });
const fullMonth = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' });

/** Round top of the axis: 1, 2, 3, 5, 10… hours (or 30 min). */
function niceMax(seconds: number): number {
  const steps = [0.5, 1, 2, 3, 4, 6, 8, 10, 12, 16, 20, 24, 30, 40, 50, 60, 80, 100, 150, 200, 300, 400, 500];
  return (steps.find((h) => h * 3600 >= seconds) ?? Math.ceil(seconds / 3600 / 100) * 100) * 3600;
}

/** Time watched per day or month. One series: the title names it, no legend. */
export function WatchChart({ data, period }: { data: Bucket[]; period: Period }) {
  const [active, setActive] = useState<number | null>(null);
  const max = niceMax(Math.max(...data.map((b) => b.seconds), 1));
  const daily = period === 'week' || period === 'month';
  const long = daily ? fullDay : fullMonth;
  // Labels only where they fit; the last bar always has one.
  const every = Math.max(1, Math.ceil(data.length / (period === 'month' ? 6 : 12)));
  const label = (b: Bucket) => (period === 'week' ? weekday : daily ? dayMonth : month).format(b.start).replace('.', '');
  const shown = active != null ? data[active] : null;

  return (
    <figure>
      <div className="relative h-52 md:h-64 pr-12" onMouseLeave={() => setActive(null)}>
        {[1, 0.5, 0].map((k) => (
          <div key={k} aria-hidden className="absolute left-0 right-0 flex items-center" style={{ bottom: `${k * 100}%` }}>
            <div className="flex-1 h-px bg-white/[0.08]" />
            <span className="w-12 pl-2 text-[11px] tabular-nums text-[#8E8E93]">{k === 0 ? '0' : formatWatchTime(max * k)}</span>
          </div>
        ))}
        <ul className="absolute inset-y-0 left-0 right-12 flex items-stretch" aria-label={`Temps de visionnage par ${daily ? 'jour' : 'mois'}`}>
          {data.map((b, i) => (
            <li
              key={b.start}
              className="relative flex-1 min-w-0 flex items-end justify-center px-px"
              onMouseEnter={() => setActive(i)}
              onClick={() => setActive(i)}
            >
              <span className="sr-only">
                {long.format(b.start)} : {formatWatchTime(b.seconds)}, {b.episodes} épisode{b.episodes > 1 ? 's' : ''}
              </span>
              <span
                aria-hidden
                className="w-full max-w-6 rounded-t-[4px] bg-sakura transition-[height,opacity] duration-500"
                style={{ height: `${(b.seconds / max) * 100}%`, minHeight: b.seconds ? 3 : 0, opacity: active == null || active === i ? 1 : 0.4 }}
              />
            </li>
          ))}
        </ul>
        {shown && active != null && (
          <div
            aria-hidden
            className="pointer-events-none absolute top-0 z-10 rounded-xl bg-[#2C2C2E] border border-white/10 px-3 py-2 shadow-xl whitespace-nowrap"
            style={{
              left: `calc((100% - 48px) * ${(active + 0.5) / data.length})`,
              transform: `translateX(${active < data.length / 4 ? '0' : active > (data.length * 3) / 4 ? '-100%' : '-50%'})`,
            }}
          >
            <div className="text-[15px] font-bold text-white tabular-nums">{formatWatchTime(shown.seconds)}</div>
            <div className="text-[12px] text-[#AEAEB2] first-letter:uppercase">
              {long.format(shown.start)} · {shown.episodes} ép.
            </div>
          </div>
        )}
      </div>
      <div aria-hidden className="mt-2 mr-12 flex">
        {data.map((b, i) => (
          <span key={b.start} className="flex-1 min-w-0 flex justify-center text-[11px] text-[#8E8E93] whitespace-nowrap">
            {(data.length - 1 - i) % every === 0 ? <span>{label(b)}</span> : null}
          </span>
        ))}
      </div>
    </figure>
  );
}
