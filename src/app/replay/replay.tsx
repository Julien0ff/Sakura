'use client';

/* eslint-disable @next/next/no-img-element -- AniList / TMDB covers */
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from 'framer-motion';
import { Bar, CountUp, Letters, Rise, posterDrop, screenMotion } from '@/components/replay/motion';
import { ReplayBackdrop } from '@/components/replay/petals';
import { ShareSheet } from '@/components/replay/share-sheet';
import { ArrowLeft, Share2, X } from '@/components/ui/icons';
import { useAuth } from '@/core/auth';
import { useAnimeInfo, useWatchStats, type AnimeInfo } from '@/core/use-watch-stats';
import { haptic } from '@/lib/haptics';
import { hashSeed, persona, replaySeed, replayStyle, type Ground } from '@/lib/replay-style';
import { REPLAY_VIEWED_KEY, dayPart, formatWatchTime, inYear, openReplayYear, replayOpensAt, summarize, type Summary } from '@/lib/watch-stats';

const dayFmt = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
const dateFmt = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? 's' : ''}`;

const PART_NAME = { matin: 'Le matin', 'après-midi': 'L’après-midi', soir: 'Le soir', nuit: 'La nuit' } as const;

/** Genres weighted by the time spent on each anime. */
function topGenres(s: Summary, info: Record<number, AnimeInfo>): string[] {
  const score = new Map<string, number>();
  for (const a of s.anime) for (const g of info[a.animeId]?.genres ?? []) score.set(g, (score.get(g) ?? 0) + a.seconds);
  return [...score].sort((a, b) => b[1] - a[1]).map(([g]) => g).slice(0, 3);
}

export function Replay() {
  const [now] = useState(() => new Date());
  // Only the current year's replay, from 20 December to 1 January included.
  const open = openReplayYear(now);
  const { ready, episodes } = useWatchStats();
  const { user } = useAuth();

  if (open == null) {
    // 2 January → 19 December: the next one opens on 20 December of this year.
    const next = now.getFullYear();
    return <Message title="Le replay est terminé." text={`Le replay ${next} arrive le ${dateFmt.format(replayOpensAt(next))}.`} />;
  }
  if (!ready) return <div className="fixed inset-0 bg-black" />;
  const list = inYear(episodes, open);
  if (list.length === 0) {
    return <Message title={`Pas de replay ${open}.`} text="Aucun épisode regardé cette année. Connectez-vous si vous regardez sur un autre appareil." />;
  }
  return (
    <MotionConfig reducedMotion="user">
      <Seen year={open} />
      <Story year={open} summary={summarize(list)} seed={replaySeed(user?.id, open, list[0])} />
    </MotionConfig>
  );
}

/** Remembers the replay was opened, so its reminder popups stay quiet. */
function Seen({ year }: { year: number }) {
  useEffect(() => {
    localStorage.setItem(REPLAY_VIEWED_KEY, String(year));
  }, [year]);
  return null;
}

function Message({ title, text }: { title: string; text: string }) {
  return (
    <main className="fixed inset-0 flex flex-col items-center justify-center gap-2 px-6 text-center bg-[#5C1636] text-[#FFE9F0]">
      <ReplayBackdrop screen={0} direction={1} color="#FF9DBF" />
      <h1 className="relative text-[26px] font-bold text-balance">{title}</h1>
      <p className="relative text-balance">{text}</p>
      <Link href="/stats" data-tv-autofocus className="relative mt-5 h-11 px-5 inline-flex items-center rounded-full bg-[#FFE9F0] text-[#5C1636] font-semibold">
        Voir mes statistiques
      </Link>
    </main>
  );
}

const big = 'text-[clamp(72px,21vw,210px)] leading-[0.9]';
/** Words (« Science-fiction ») are longer than figures. */
const bigWord = 'text-[clamp(52px,15vw,160px)] leading-[0.9]';
const lead = 'text-[20px] md:text-[28px] font-semibold text-balance';

function Story({ year, summary: s, seed }: { year: number; summary: Summary; seed: string }) {
  const router = useRouter();
  const { profile } = useAuth();
  const reduced = useReducedMotion();
  const [{ index, from, direction, origin }, setPlace] = useState({ index: 0, from: 0, direction: 1 as 1 | -1, origin: '50% 100%' });
  const [sharing, setSharing] = useState(false);
  const { info, loading } = useAnimeInfo(s.anime.map((a) => a.animeId));
  const top = s.anime.slice(0, 5);
  const first = info[top[0].animeId];
  const genres = topGenres(s, info);
  const part = dayPart(s.hours);
  const style = replayStyle(seed, s, part);
  const who = persona(s, part);
  const t = style.text;

  const slides: { key: string; body: (c: Ground) => React.ReactNode }[] = [
    {
      key: 'intro',
      body: (c) => (
        <>
          <Rise className={lead}>{t.intro}</Rise>
          <h1 style={{ color: c.accent }}>
            <Letters text={`Replay ${year}`} className={big} />
          </h1>
          {profile?.username && <Rise className={lead}>@{profile.username}</Rise>}
        </>
      ),
    },
    {
      key: 'time',
      body: (c) => (
        <>
          <Rise className={lead}>{t.timeBefore}</Rise>
          <p style={{ color: c.accent }}>
            <CountUp value={s.seconds} format={formatWatchTime} className={big} />
          </p>
          <Rise className={lead}>
            {plural(s.episodes, 'épisode')}. {t.timeAfter}
          </Rise>
        </>
      ),
    },
    {
      key: 'first',
      body: (c) => (
        <>
          <Rise className={lead}>{t.first}</Rise>
          <motion.div variants={posterDrop} className="h-[40vh] max-h-[480px] aspect-[2/3] rounded-3xl overflow-hidden shadow-2xl shadow-black/40" style={{ backgroundColor: c.accent }}>
            {first?.cover && <img src={first.cover} alt="" className="w-full h-full object-cover" />}
          </motion.div>
          <Rise>
            <h2 className="text-[32px] md:text-[52px] font-bold leading-tight text-balance line-clamp-3">{first?.title ?? '…'}</h2>
          </Rise>
          <Rise className={lead}>
            {formatWatchTime(top[0].seconds)} · {plural(top[0].episodes, 'épisode')}
          </Rise>
        </>
      ),
    },
    ...(top.length > 1
      ? [
          {
            key: 'top',
            body: (c: Ground) => (
              <>
                <Rise>
                  <h2 className={lead}>{t.top}</h2>
                </Rise>
                <ol className="w-full max-w-xl space-y-3 md:space-y-4 text-left">
                  {top.map((a, i) => (
                    <motion.li
                      key={a.animeId}
                      className="flex items-center gap-4"
                      variants={{ hidden: { opacity: 0, x: 60 }, shown: { opacity: 1, x: 0, transition: { duration: 0.7, ease: [0.22, 1, 0.36, 1] } } }}
                    >
                      <span className="w-8 text-[44px] leading-none" style={{ fontFamily: 'var(--font-impact)', color: c.accent }}>
                        {i + 1}
                      </span>
                      <span className="w-12 md:w-14 aspect-[2/3] shrink-0 rounded-lg overflow-hidden" style={{ backgroundColor: c.accent }}>
                        {info[a.animeId]?.cover && <img src={info[a.animeId].cover!} alt="" className="w-full h-full object-cover" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline justify-between gap-3">
                          <span className="text-[17px] md:text-[20px] font-semibold truncate">{info[a.animeId]?.title ?? '…'}</span>
                          <span className="shrink-0 text-[14px] md:text-[16px] tabular-nums">{formatWatchTime(a.seconds)}</span>
                        </span>
                        <span className="mt-2 block">
                          <Bar ratio={a.seconds / top[0].seconds} color={c.accent} />
                        </span>
                      </span>
                    </motion.li>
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
            body: (c: Ground) => (
              <>
                <Rise className={lead}>{t.genre}</Rise>
                <p style={{ color: c.accent }}>
                  <Letters text={genres[0]} className={bigWord} />
                </p>
                {genres.length > 1 && <Rise className={lead}>puis {genres.slice(1).join(' et ')}.</Rise>}
              </>
            ),
          },
        ]
      : []),
    {
      key: 'moment',
      body: (c) => (
        <>
          <Rise className={lead}>Votre moment préféré</Rise>
          <p style={{ color: c.accent }}>
            <Letters text={PART_NAME[part]} className={bigWord} />
          </p>
          <HoursChart hours={s.hours} ground={c} />
          <Rise className={lead}>{t.moment}</Rise>
        </>
      ),
    },
    {
      key: 'record',
      body: (c) => (
        <>
          <Rise className={lead}>{t.record}</Rise>
          <p style={{ color: c.accent }}>
            <CountUp value={s.bestDay!.seconds} format={formatWatchTime} className={big} />
          </p>
          <Rise className={lead}>
            Le {dayFmt.format(s.bestDay!.at)}, avec {plural(s.bestDay!.episodes, 'épisode')}.
          </Rise>
          {s.streak > 1 && <Rise className={lead}>Votre plus longue série : {s.streak} jours d’affilée.</Rise>}
        </>
      ),
    },
    {
      key: 'persona',
      body: (c) => (
        <>
          <Rise className={lead}>Votre profil {year}</Rise>
          <p style={{ color: c.accent }}>
            <Letters text={who.name} className={bigWord} />
          </p>
          <Rise className={lead}>{who.why}</Rise>
        </>
      ),
    },
    {
      key: 'end',
      body: (c) => (
        <>
          <h2 style={{ color: c.accent }}>
            <Letters text={`${t.end} ${year}`.replace(/^(À l’année prochaine|Générique de fin) \d+$/, '$1')} className="text-[clamp(48px,12vw,110px)] leading-none" />
          </h2>
          <dl className="w-full max-w-lg grid grid-cols-2 gap-x-8 gap-y-5 text-left">
            {[
              [formatWatchTime(s.seconds), 'devant des animes'],
              [String(s.episodes), s.episodes > 1 ? 'épisodes' : 'épisode'],
              [String(s.anime.length), s.anime.length > 1 ? 'animes différents' : 'anime'],
              [plural(s.activeDays, 'jour'), 'avec au moins un épisode'],
            ].map(([v, l]) => (
              <Rise key={l} className="flex flex-col-reverse justify-end">
                <dt className="text-[14px] md:text-[16px]">{l}</dt>
                <dd className="text-[28px] md:text-[36px] font-bold leading-tight">{v}</dd>
              </Rise>
            ))}
          </dl>
          <Rise className="tv:hidden!">
            <button
              type="button"
              disabled={loading}
              onClick={() => {
                haptic('selection');
                setSharing(true);
              }}
              className="h-12 px-6 rounded-full font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60 active:scale-95 transition-transform"
              style={{ backgroundColor: c.accent, color: c.bg }}
            >
              <Share2 className="w-4 h-4" /> Partager en image
            </button>
          </Rise>
        </>
      ),
    },
  ];
  // Genres arrive after the first render and add a screen.
  const at = Math.min(index, slides.length - 1);
  const last = at === slides.length - 1;
  const slide = slides[at];
  const ground = style.ground(at);

  /** The next color spreads from where the viewer pressed. */
  const go = (d: 1 | -1, press?: { x: number; y: number }) => {
    const to = at + d;
    if (to < 0 || to >= slides.length) return;
    haptic('light');
    setPlace({ index: to, from: at, direction: d, origin: press ? `${press.x}px ${press.y}px` : d > 0 ? '100% 100%' : '0% 100%' });
  };
  const centerOf = (el: Element) => {
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  };
  const close = () => (window.history.length > 1 ? router.back() : router.push('/stats'));

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    // The share sheet is open: its keys are its own.
    if (sharing) return;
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

  const nextRef = useRef<HTMLButtonElement>(null);
  useEffect(() => nextRef.current?.focus({ preventScroll: true }), []);

  const round = 'w-11 h-11 rounded-full flex items-center justify-center cursor-pointer transition-transform active:scale-90 bg-current/15';

  return (
    <>
      <main
        className="fixed inset-0 overflow-hidden select-none transition-[color] duration-500"
        // The previous color stays underneath until the new one has covered it.
        style={{ color: ground.ink, backgroundColor: style.ground(from).bg }}
        onClick={(e) => {
          // Press right / left like a story; the buttons keep their own click.
          if ((e.target as Element).closest('button, a')) return;
          go(e.clientX > window.innerWidth * 0.35 ? 1 : -1, { x: e.clientX, y: e.clientY });
        }}
      >
        <motion.div
          key={slide.key}
          aria-hidden
          className="absolute inset-0"
          style={{ backgroundColor: ground.bg }}
          initial={reduced ? { opacity: 0 } : { clipPath: `circle(0% at ${origin})` }}
          animate={reduced ? { opacity: 1 } : { clipPath: `circle(150% at ${origin})` }}
          transition={{ duration: reduced ? 0.3 : 0.9, ease: [0.65, 0, 0.35, 1] }}
        />
        <ReplayBackdrop screen={at} direction={direction} color={ground.accent} />

        <div className="relative z-10 h-full flex flex-col">
          <header className="px-4 md:px-8 pt-[max(env(safe-area-inset-top),16px)]">
            <div aria-hidden className="flex gap-1.5">
              {slides.map((x, i) => (
                <span key={x.key} className="h-1 flex-1 rounded-full overflow-hidden bg-current/25">
                  <span className={`block h-full rounded-full bg-current origin-left transition-transform duration-500 ${i <= at ? 'scale-x-100' : 'scale-x-0'}`} />
                </span>
              ))}
            </div>
            <div className="mt-3 flex items-center justify-between">
              <span className="flex items-center gap-2.5 text-[15px] font-semibold">
                <img src="/icon.png" alt="SAKURA" className="w-8 h-8 rounded-[9px]" /> Replay {year}
                <span className="sr-only">
                  , écran {at + 1} sur {slides.length}
                </span>
              </span>
              <button type="button" onClick={close} aria-label="Fermer le replay" className={round}>
                <X className="w-5 h-5" />
              </button>
            </div>
          </header>

          <div aria-live="polite" className="flex-1 min-h-0">
            <AnimatePresence mode="wait" initial>
              <motion.div key={slide.key} variants={screenMotion} initial="hidden" animate="shown" exit="gone" className="h-full overflow-y-auto overflow-x-hidden scrollbar-none">
                <div className="min-h-full flex flex-col items-center justify-center gap-5 md:gap-7 px-6 py-6 text-center">{slide.body(ground)}</div>
              </motion.div>
            </AnimatePresence>
          </div>

          <footer className="flex items-center justify-between gap-3 px-4 md:px-8 pb-[max(env(safe-area-inset-bottom),20px)]">
            <button type="button" onClick={(e) => go(-1, centerOf(e.currentTarget))} aria-label="Écran précédent" className={`${round} ${at === 0 ? 'invisible' : ''}`}>
              <ArrowLeft className="w-5 h-5" />
            </button>
            <button
              ref={nextRef}
              type="button"
              data-tv-autofocus
              onClick={(e) => (last ? close() : go(1, centerOf(e.currentTarget)))}
              className="h-12 px-7 rounded-full font-semibold cursor-pointer active:scale-95 transition-[background-color,color,transform] duration-500"
              style={{ backgroundColor: ground.ink, color: ground.bg }}
            >
              {last ? 'Terminer' : at === 0 ? 'Commencer' : t.next}
            </button>
          </footer>
        </div>
      </main>

      {sharing && (
        <ShareSheet
          onClose={() => setSharing(false)}
          card={{
            year,
            time: formatWatchTime(s.seconds),
            episodes: s.episodes,
            streak: s.streak,
            genre: genres[0] ?? null,
            persona: who.name,
            username: profile?.username ?? null,
            top: top.map((a) => ({ title: info[a.animeId]?.title ?? '', cover: info[a.animeId]?.cover ?? null })),
            ground: style.ground(0),
            seed: hashSeed(seed),
          }}
        />
      )}
    </>
  );
}

/** Time watched per hour of the day. Decorative detail of the screen: the text above says it. */
function HoursChart({ hours, ground }: { hours: number[]; ground: Ground }) {
  const max = Math.max(...hours);
  return (
    <Rise className="w-full max-w-md">
      <div aria-hidden>
        <div className="h-20 md:h-28 flex items-end gap-[3px]">
          {hours.map((v, i) => (
            <motion.span
              key={i}
              className="flex-1 rounded-t-[3px] origin-bottom"
              style={{ height: `${Math.max((v / max) * 100, 3)}%`, backgroundColor: v ? ground.accent : 'currentColor', opacity: v ? 1 : 0.2 }}
              initial={{ scaleY: 0 }}
              animate={{ scaleY: 1 }}
              transition={{ duration: 0.6, delay: 0.6 + i * 0.025, ease: [0.22, 1, 0.36, 1] }}
            />
          ))}
        </div>
        <div className="mt-1.5 flex justify-between text-[12px] font-medium">
          {['0 h', '6 h', '12 h', '18 h', '24 h'].map((l) => (
            <span key={l}>{l}</span>
          ))}
        </div>
      </div>
    </Rise>
  );
}
