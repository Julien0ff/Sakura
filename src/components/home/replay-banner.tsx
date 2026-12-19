'use client';

import { useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { Sparkles } from '@/components/ui/icons';
import { useAppStore } from '@/core/store';
import { inYear, replayOnHome, watchedEpisodes } from '@/lib/watch-stats';

const noop = () => () => {};

/** Home page, 20 December to 15 January: the way into the yearly replay (viewers who watched something). */
export function ReplayBanner() {
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  return mounted ? <Banner /> : null;
}

function Banner() {
  const [year] = useState(() => replayOnHome());
  const show = useAppStore((s) => year != null && inYear(watchedEpisodes(s.progress), year).length > 0);
  if (!show) return null;
  return (
    <section className="px-6 md:pl-32 md:pr-10 mb-10">
      <Link
        href={`/replay?annee=${year}`}
        className="flex items-center gap-4 md:gap-5 rounded-3xl p-5 md:p-7 bg-gradient-to-r from-[#C23B70] to-[#5A1735] hover:brightness-110 transition"
      >
        <Sparkles className="w-8 h-8 shrink-0 text-white" />
        <span className="min-w-0 flex-1">
          <span className="block text-[28px] md:text-[38px] leading-none text-white" style={{ fontFamily: 'var(--font-impact)' }}>
            Votre replay {year} est prêt
          </span>
          <span className="mt-1 block text-[14px] md:text-[16px] text-white/85">Temps de visionnage, animes préférés, records : votre année sur SAKURA.</span>
        </span>
      </Link>
    </section>
  );
}
