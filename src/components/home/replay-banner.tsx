'use client';

import { useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { ReplayBackdrop } from '@/components/replay/petals';
import { useAuth } from '@/core/auth';
import { useAppStore } from '@/core/store';
import { replaySeed, replayStyle } from '@/lib/replay-style';
import { inYear, openReplayYear, watchedEpisodes } from '@/lib/watch-stats';

const noop = () => () => {};

/** Home page, 20 December to 1 January: the way into the yearly replay (viewers who watched something). */
export function ReplayBanner() {
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  return mounted ? <Banner /> : null;
}

function Banner() {
  const [year] = useState(() => openReplayYear());
  const progress = useAppStore((s) => s.progress);
  const { user } = useAuth();
  const list = year == null ? [] : inYear(watchedEpisodes(progress), year);
  if (year == null || list.length === 0) return null;
  // Same colors as the replay it opens.
  const c = replayStyle(replaySeed(user?.id, year, list[0]), { seconds: 0, bestDay: null }, 'soir').ground(0);
  return (
    <section className="px-6 md:pl-32 md:pr-10 mb-10">
      <Link
        href={`/replay?annee=${year}`}
        className="relative block overflow-hidden rounded-3xl p-6 md:p-8 active:scale-[0.99] transition-transform"
        style={{ backgroundColor: c.bg, color: c.ink }}
      >
        <ReplayBackdrop screen={0} direction={1} color={c.accent} />
        <span className="relative block text-[34px] md:text-[48px] leading-none" style={{ fontFamily: 'var(--font-impact)' }}>
          Votre replay {year} est prêt
        </span>
        <span className="relative mt-1.5 block text-[15px] md:text-[17px] font-medium">Votre année d’animes, à voir et à partager.</span>
      </Link>
    </section>
  );
}
