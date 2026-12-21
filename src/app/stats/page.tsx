'use client';

/* eslint-disable @next/next/no-img-element -- AniList / TMDB covers */
import { useState } from 'react';
import Link from 'next/link';
import { AppLayout } from '@/components/layout/app-layout';
import { WatchChart } from '@/components/stats/watch-chart';
import { Segmented } from '@/components/settings/grouped-list';
import { Clock, Sparkles } from '@/components/ui/icons';
import { useAnimeInfo, useWatchStats } from '@/core/use-watch-stats';
import { between, buckets, dayPart, formatWatchTime, inYear, openReplayYear, replayOpensAt, summarize, type Period } from '@/lib/watch-stats';

const PERIODS: [Period, string][] = [
  ['week', '7 jours'],
  ['month', '30 jours'],
  ['year', 'Année'],
  ['all', 'Tout'],
];
const dayFmt = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long' });

const PART_LABEL = { matin: 'Le matin', 'après-midi': 'L’après-midi', soir: 'Le soir', nuit: 'La nuit' } as const;

function Tile({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-2xl bg-white/[0.05] border border-white/[0.06] p-4 md:p-5">
      <div className="text-[22px] md:text-[28px] font-bold leading-tight text-white">{value}</div>
      <div className="mt-0.5 text-[13px] text-[#8E8E93]">{label}</div>
    </div>
  );
}

export default function StatsPage() {
  const { ready, partial, episodes } = useWatchStats();
  const [period, setPeriod] = useState<Period>('month');
  const [now] = useState(() => new Date());

  const bars = buckets(episodes, period, now);
  const s = summarize(between(episodes, bars[0].start, bars[bars.length - 1].end));
  const top = s.anime.slice(0, 10);
  const { info } = useAnimeInfo(top.map((a) => a.animeId));

  const replayYear = openReplayYear(now);
  const replayReady = replayYear != null && inYear(episodes, replayYear).length > 0;

  return (
    <AppLayout>
      <div className="animate-in fade-in slide-in-from-bottom-4 duration-700 px-5 md:pl-32 md:pr-10 pt-page pb-16">
        <h1 className="text-4xl md:text-5xl font-bold text-sakura flex items-center gap-4 pr-14 md:pr-0" style={{ fontFamily: 'var(--font-impact)' }}>
          <Clock className="w-8 h-8 shrink-0" /> Statistiques
        </h1>

        {!ready ? (
          <div className="min-h-[60vh]" />
        ) : episodes.length === 0 ? (
          <div className="py-24 text-center">
            <p className="text-lg text-white font-semibold">Pas encore de statistiques.</p>
            <p className="mt-1 text-[#8E8E93]">Regardez un épisode : votre temps de visionnage apparaîtra ici.</p>
            <Link href="/discover" className="mt-6 h-11 px-5 inline-flex items-center rounded-full bg-white text-black font-semibold">
              Trouver un anime
            </Link>
          </div>
        ) : (
          <div className="mt-7 max-w-[1100px] space-y-8">
            {partial && (
              <p className="text-[13px] text-[#8E8E93] bg-white/5 rounded-xl px-3 py-2">
                Votre compte n’a pas pu être lu : seuls les épisodes connus de cet appareil sont comptés.
              </p>
            )}

            <Segmented<Period> label="Période" value={period} options={PERIODS} onChange={setPeriod} />

            <section className="rounded-3xl bg-white/[0.04] border border-white/[0.06] p-5 md:p-7">
              <h2 className="text-[15px] font-semibold text-[#AEAEB2]">Temps de visionnage</h2>
              <p className="mt-1 mb-8 text-[44px] md:text-[60px] font-bold leading-none tracking-tight text-white">{formatWatchTime(s.seconds)}</p>
              <WatchChart data={bars} period={period} />
            </section>

            <section aria-label="Chiffres de la période" className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <Tile value={String(s.episodes)} label={`Épisode${s.episodes > 1 ? 's' : ''}, dont ${s.finished} terminé${s.finished > 1 ? 's' : ''}`} />
              <Tile value={`${s.streak} jour${s.streak > 1 ? 's' : ''}`} label="D’affilée, au mieux" />
              <Tile value={s.bestDay ? formatWatchTime(s.bestDay.seconds) : '–'} label={s.bestDay ? `Record, le ${dayFmt.format(s.bestDay.at)}` : 'Record sur un jour'} />
              <Tile value={s.episodes ? PART_LABEL[dayPart(s.hours)] : '–'} label="Votre moment préféré" />
            </section>

            {top.length > 0 && (
              <section>
                <h2 className="mb-4 text-[22px] font-bold text-white">Les plus regardés</h2>
                <ol className="space-y-2">
                  {top.map((a, i) => {
                    const it = info[a.animeId];
                    return (
                      <li key={a.animeId}>
                        <Link href={`/anime?id=${a.animeId}`} className="flex items-center gap-4 p-2.5 pr-4 rounded-2xl bg-white/[0.04] hover:bg-white/[0.08] transition-colors">
                          <span className="w-6 text-center text-[17px] font-bold text-[#8E8E93] tabular-nums">{i + 1}</span>
                          <span className="w-11 aspect-[2/3] shrink-0 rounded-lg overflow-hidden bg-white/5">
                            {it?.cover && <img src={it.cover} alt="" loading="lazy" className="w-full h-full object-cover" />}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-semibold text-white">{it?.title ?? '…'}</span>
                            <span className="block text-[13px] text-[#8E8E93]">
                              {a.episodes} épisode{a.episodes > 1 ? 's' : ''}
                            </span>
                          </span>
                          <span className="shrink-0 font-semibold text-white tabular-nums">{formatWatchTime(a.seconds)}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ol>
              </section>
            )}

            <ReplayCard year={replayReady ? replayYear : null} now={now} />

            <p className="text-[12px] leading-relaxed text-[#8E8E93]">
              Chaque épisode compte une fois, jusqu’où vous l’avez regardé, au jour de sa dernière lecture. Vous seul voyez cette page.
            </p>
          </div>
        )}
      </div>
    </AppLayout>
  );
}

/** Link to the open replay, or the date of the next one. */
function ReplayCard({ year, now }: { year: number | null; now: Date }) {
  const body = (
    <>
      <Sparkles className="w-7 h-7 shrink-0 text-sakura" />
      <span className="min-w-0">
        <span className="block text-[17px] font-bold text-white">{year ? `Votre replay ${year}` : `Replay ${now.getFullYear()}`}</span>
        <span className="block text-[14px] text-[#AEAEB2]">
          {year ? 'Votre année sur SAKURA, en quelques écrans.' : `Votre année en quelques écrans, à partir du ${dayFmt.format(replayOpensAt(now.getFullYear()))}.`}
        </span>
      </span>
    </>
  );
  const cls = 'flex items-center gap-4 rounded-3xl p-5 border border-sakura/25 bg-sakura/10';
  return year ? (
    <Link href={`/replay?annee=${year}`} className={`${cls} hover:bg-sakura/15 transition-colors`}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}
