'use client';

/* eslint-disable @next/next/no-img-element -- AniList / TMDB covers */
import { useEffect, useEffectEvent, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, Share2, X } from '@/components/ui/icons';
import { toast } from '@/components/ui/toast';
import { useAnimeInfo, useWatchStats, type AnimeInfo } from '@/core/use-watch-stats';
import { haptic } from '@/lib/haptics';
import { drawReplayCard } from '@/lib/replay-card';
import { dayPart, formatWatchTime, inYear, latestReplayYear, replayOpensAt, summarize, type Summary } from '@/lib/watch-stats';

const dayFmt = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
const dateFmt = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? 's' : ''}`;

const PART = {
  matin: ['Le matin', 'Un épisode avec le petit-déjeuner.'],
  'après-midi': ['L’après-midi', 'Les meilleures pauses durent 24 minutes.'],
  soir: ['Le soir', 'La journée se finit sur un générique.'],
  nuit: ['La nuit', '« Encore un et je dors. »'],
} as const;

/** Genres weighted by the time spent on each anime. */
function topGenres(s: Summary, info: Record<number, AnimeInfo>): string[] {
  const score = new Map<string, number>();
  for (const a of s.anime) for (const g of info[a.animeId]?.genres ?? []) score.set(g, (score.get(g) ?? 0) + a.seconds);
  return [...score].sort((a, b) => b[1] - a[1]).map(([g]) => g).slice(0, 3);
}

export function Replay() {
  const params = useSearchParams();
  const [now] = useState(() => new Date());
  const latest = latestReplayYear(now);
  const asked = Number(params.get('annee')) || latest;
  const { ready, episodes } = useWatchStats();

  if (asked > latest) {
    return <Message title={`Le replay ${asked} n’est pas encore prêt.`} text={`Rendez-vous le ${dateFmt.format(replayOpensAt(asked))}.`} />;
  }
  if (!ready) return <div className="fixed inset-0 bg-black" />;
  const list = inYear(episodes, asked);
  if (list.length === 0) {
    const next = now.getFullYear();
    return next > latest ? (
      <Message title={`Votre replay ${next} arrive.`} text={`Rendez-vous le ${dateFmt.format(replayOpensAt(next))}.`} />
    ) : (
      <Message title={`Pas de replay ${asked}.`} text="Aucun épisode regardé cette année-là. Connectez-vous si vous regardez sur un autre appareil." />
    );
  }
  return <Story year={asked} summary={summarize(list)} />;
}

function Message({ title, text }: { title: string; text: string }) {
  return (
    <div className="fixed inset-0 flex flex-col items-center justify-center gap-2 px-6 text-center bg-gradient-to-b from-[#5A1735] to-black">
      <h1 className="text-[26px] font-bold text-white text-balance">{title}</h1>
      <p className="text-[#E5E5EA] text-balance">{text}</p>
      <Link href="/stats" data-tv-autofocus className="mt-5 h-11 px-5 inline-flex items-center rounded-full bg-white text-black font-semibold">
        Voir mes statistiques
      </Link>
    </div>
  );
}

const big = 'text-[clamp(64px,19vw,190px)] leading-[0.9] text-white';
/** Words (« Science-fiction ») are longer than figures. */
const bigWord = 'text-[clamp(48px,14vw,150px)] leading-[0.9] text-white';
const impact = { fontFamily: 'var(--font-impact)' };
const lead = 'text-[20px] md:text-[28px] font-semibold text-white/85 text-balance';

function Story({ year, summary: s }: { year: number; summary: Summary }) {
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const { info, loading } = useAnimeInfo(s.anime.map((a) => a.animeId));
  const top = s.anime.slice(0, 5);
  const first = info[top[0].animeId];
  const genres = topGenres(s, info);
  const part = PART[dayPart(s.hours)];

  const slides: { key: string; from: string; body: React.ReactNode }[] = [
    {
      key: 'intro',
      from: '#C23B70',
      body: (
        <>
          <p className={lead}>Votre année sur SAKURA</p>
          <h1 className={big} style={impact}>
            Replay {year}
          </h1>
        </>
      ),
    },
    {
      key: 'time',
      from: '#A8327F',
      body: (
        <>
          <p className={lead}>Vous avez passé</p>
          <p className={big} style={impact}>{formatWatchTime(s.seconds)}</p>
          <p className={lead}>devant {plural(s.episodes, 'épisode')}.</p>
        </>
      ),
    },
    {
      key: 'first',
      // Cover colors can be very light: darkened so the white text stays readable.
      from: first?.color ? `color-mix(in srgb, ${first.color} 50%, #14060D)` : '#8A3FB0',
      body: (
        <>
          <p className={lead}>L’anime de votre année</p>
          {first?.cover && <img src={first.cover} alt="" className="h-[38vh] max-h-[460px] aspect-[2/3] object-cover rounded-3xl shadow-2xl shadow-black/60" />}
          <h2 className="text-[32px] md:text-[52px] font-bold leading-tight text-white text-balance line-clamp-3">{first?.title ?? '…'}</h2>
          <p className={lead}>
            {formatWatchTime(top[0].seconds)} · {plural(top[0].episodes, 'épisode')}
          </p>
        </>
      ),
    },
    ...(top.length > 1
      ? [
          {
            key: 'top',
            from: '#5B45B8',
            body: (
              <>
                <h2 className={lead}>Vos {top.length} animes les plus regardés</h2>
                <ol className="w-full max-w-xl space-y-3 text-left">
                  {top.map((a, i) => (
                    <li key={a.animeId} className="flex items-center gap-4">
                      <span className="w-8 text-[40px] leading-none text-white" style={impact}>{i + 1}</span>
                      <span className="w-12 md:w-14 aspect-[2/3] shrink-0 rounded-lg overflow-hidden bg-white/10">
                        {info[a.animeId]?.cover && <img src={info[a.animeId].cover!} alt="" className="w-full h-full object-cover" />}
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[17px] md:text-[20px] font-semibold text-white truncate">{info[a.animeId]?.title ?? '…'}</span>
                        <span className="block text-[14px] text-white/75">{formatWatchTime(a.seconds)}</span>
                      </span>
                    </li>
                  ))}
                </ol>
              </>
            ),
          },
        ]
      : []),
    ...(genres.length
      ? [
          {
            key: 'genres',
            from: '#2F5FB3',
            body: (
              <>
                <p className={lead}>Votre genre, c’est</p>
                <p className={bigWord} style={impact}>{genres[0]}</p>
                {genres.length > 1 && <p className={lead}>puis {genres.slice(1).join(' et ')}.</p>}
              </>
            ),
          },
        ]
      : []),
    {
      key: 'moment',
      from: '#1F6F78',
      body: (
        <>
          <p className={lead}>Votre moment préféré</p>
          <p className={bigWord} style={impact}>{part[0]}</p>
          <p className={lead}>{part[1]}</p>
        </>
      ),
    },
    {
      key: 'record',
      from: '#A8552B',
      body: (
        <>
          <p className={lead}>Votre plus grosse journée</p>
          <p className={big} style={impact}>{formatWatchTime(s.bestDay!.seconds)}</p>
          <p className={lead}>
            le {dayFmt.format(s.bestDay!.at)}, avec {plural(s.bestDay!.episodes, 'épisode')}.
          </p>
          {s.streak > 1 && <p className={lead}>Votre plus longue série : {s.streak} jours d’affilée.</p>}
        </>
      ),
    },
    {
      key: 'end',
      from: '#C23B70',
      body: (
        <>
          <h2 className="text-[clamp(44px,11vw,96px)] leading-none text-white" style={impact}>Votre année {year}</h2>
          <dl className="w-full max-w-md grid grid-cols-2 gap-3 text-left">
            {[
              [formatWatchTime(s.seconds), 'devant des animes'],
              [String(s.episodes), s.episodes > 1 ? 'épisodes' : 'épisode'],
              [String(s.anime.length), s.anime.length > 1 ? 'animes différents' : 'anime'],
              [plural(s.activeDays, 'jour'), 'avec au moins un épisode'],
            ].map(([v, l]) => (
              <div key={l} className="flex flex-col-reverse rounded-2xl bg-black/25 p-4">
                <dt className="text-[13px] text-white/80">{l}</dt>
                <dd className="text-[24px] font-bold text-white">{v}</dd>
              </div>
            ))}
          </dl>
          <ShareButton
            getCard={() => ({
              year,
              time: formatWatchTime(s.seconds),
              episodes: s.episodes,
              streak: s.streak,
              genre: genres[0] ?? null,
              top: top.map((a) => info[a.animeId]?.title).filter((t): t is string => !!t),
            })}
            disabled={loading}
          />
        </>
      ),
    },
  ];
  // Genres arrive after the first render and add a screen.
  const at = Math.min(index, slides.length - 1);
  const last = at === slides.length - 1;

  const go = (d: 1 | -1) => {
    const to = at + d;
    if (to < 0 || to >= slides.length) return;
    haptic('light');
    setIndex(to);
  };
  const close = () => (window.history.length > 1 ? router.back() : router.push('/stats'));

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    // Mode TV moves the focus between the buttons itself.
    if (e.defaultPrevented || document.documentElement.classList.contains('tv')) {
      if (e.key === 'Escape') close();
      return;
    }
    if (e.key === 'ArrowRight') go(1);
    else if (e.key === 'ArrowLeft') go(-1);
    else if (e.key === 'Escape') close();
  });
  useEffect(() => {
    const h = (e: KeyboardEvent) => onKey(e);
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  const slide = slides[at];
  const round = 'w-11 h-11 rounded-full bg-black/30 hover:bg-black/50 text-white flex items-center justify-center cursor-pointer transition-colors';

  return (
    <main
      className="fixed inset-0 flex flex-col overflow-hidden bg-black transition-[background] duration-700 select-none"
      style={{ background: `radial-gradient(120% 90% at 20% 0%, ${slide.from} 0%, color-mix(in srgb, ${slide.from} 35%, #000) 55%, #000 100%)` }}
      onClick={(e) => {
        // Tap right / left like a story; the buttons keep their own click.
        if ((e.target as Element).closest('button, a')) return;
        go(e.clientX > window.innerWidth * 0.35 ? 1 : -1);
      }}
    >
      <header className="relative z-10 px-4 md:px-8 pt-[max(env(safe-area-inset-top),16px)]">
        <div aria-hidden className="flex gap-1.5">
          {slides.map((x, i) => (
            <span key={x.key} className={`h-1 flex-1 rounded-full transition-colors duration-500 ${i <= at ? 'bg-white' : 'bg-white/30'}`} />
          ))}
        </div>
        <div className="mt-3 flex items-center justify-between">
          <span className="text-[15px] font-semibold text-white">
            SAKURA · Replay {year}
            <span className="sr-only">
              , écran {at + 1} sur {slides.length}
            </span>
          </span>
          <button type="button" onClick={close} aria-label="Fermer le replay" className={round}>
            <X className="w-5 h-5" />
          </button>
        </div>
      </header>

      <div
        key={slide.key}
        aria-live="polite"
        className="flex-1 min-h-0 overflow-y-auto scrollbar-none animate-in fade-in slide-in-from-bottom-6 duration-700 motion-reduce:animate-none"
      >
        <div className="min-h-full flex flex-col items-center justify-center gap-5 md:gap-7 px-6 py-6 text-center">{slide.body}</div>
      </div>

      <footer className="relative z-10 flex items-center justify-between gap-3 px-4 md:px-8 pb-[max(env(safe-area-inset-bottom),20px)]">
        <button type="button" onClick={() => go(-1)} aria-label="Écran précédent" className={`${round} ${at === 0 ? 'invisible' : ''}`}>
          <ArrowLeft className="w-5 h-5" />
        </button>
        <button
          type="button"
          data-tv-autofocus
          autoFocus
          onClick={() => (last ? close() : go(1))}
          className="h-12 px-7 rounded-full bg-white text-black font-semibold cursor-pointer active:scale-95 transition-transform"
        >
          {last ? 'Terminer' : at === 0 ? 'Commencer' : 'Suivant'}
        </button>
      </footer>
    </main>
  );
}

function ShareButton({ getCard, disabled }: { getCard: () => Parameters<typeof drawReplayCard>[0]; disabled: boolean }) {
  const [busy, setBusy] = useState(false);
  const share = async () => {
    setBusy(true);
    haptic('selection');
    try {
      const card = getCard();
      const file = new File([await drawReplayCard(card)], `sakura-replay-${card.year}.png`, { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: `Mon replay SAKURA ${card.year}` });
        return;
      }
      const url = URL.createObjectURL(file);
      const a = document.createElement('a');
      a.href = url;
      a.download = file.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      toast('Image du replay téléchargée');
    } catch (e) {
      if ((e as Error).name !== 'AbortError') toast('Image impossible à créer pour le moment');
    } finally {
      setBusy(false);
    }
  };
  return (
    <button
      type="button"
      onClick={() => void share()}
      disabled={busy || disabled}
      className="tv:hidden! h-12 px-6 rounded-full bg-black/30 hover:bg-black/50 disabled:opacity-60 text-white font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
    >
      <Share2 className="w-4 h-4" /> {busy ? 'Création…' : 'Partager l’image'}
    </button>
  );
}
