'use client';

/* eslint-disable @next/next/no-img-element -- AniList art + local poster */
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Play, X } from '@/components/ui/icons';
import { Sheet } from '@/components/ui/sheet';
import { haptic } from '@/lib/haptics';

/**
 * Time-boxed spotlight on one anime, shown once per visitor while the window is open.
 * To run a new one: change `id` (so everyone sees it again), the dates and the anime fields.
 */
const PROMO = {
  id: 'fool-night-2026-11',
  from: '2026-11-30T00:00:00+01:00',
  until: '2026-12-07T23:59:59+01:00',
  untilLabel: '7 déc.',
  video: '/promo/fool-night-trailer.mp4',
  poster: '/promo/fool-night-trailer-poster.jpg',
  anilistId: 213457,
  title: 'Fool Night',
  banner: 'https://s4.anilist.co/file/anilistcdn/media/anime/banner/213457-xUUdWSFdK8At.jpg',
  cover: 'https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/bx213457-gN5p1GZjK3zi.jpg',
  meta: ['2026', '12 épisodes'],
  genres: ['Drame', 'Psychologique', 'Science-fiction', 'Thriller'],
  synopsis:
    "Le soleil a disparu derrière d'épais nuages et l'oxygène se raréfie. Pour survivre, l'humanité transforme des volontaires en plantes : la « transfloraison ». Sans le sou et avec une mère malade, Toshiro Kamiya s'apprête à vendre son corps…",
};

const SEEN_KEY = 'promoSeen';

function SoundIcon({ muted, className }: { muted: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M11.2 4.4a1 1 0 0 1 1.8.6v14a1 1 0 0 1-1.8.6L7.5 16H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h2.5z" />
      {muted ? (
        <path d="M16.3 9.3a1 1 0 0 1 1.4 0l1.3 1.3 1.3-1.3a1 1 0 1 1 1.4 1.4L20.4 12l1.3 1.3a1 1 0 0 1-1.4 1.4L19 13.4l-1.3 1.3a1 1 0 0 1-1.4-1.4l1.3-1.3-1.3-1.3a1 1 0 0 1 0-1.4" />
      ) : (
        <path d="M15.5 8.5a1 1 0 0 1 1.4.1 5.2 5.2 0 0 1 0 6.8 1 1 0 1 1-1.5-1.3 3.2 3.2 0 0 0 0-4.2 1 1 0 0 1 .1-1.4m2.8-2.6a1 1 0 0 1 1.4 0 8.8 8.8 0 0 1 0 12.2 1 1 0 1 1-1.4-1.4 6.8 6.8 0 0 0 0-9.4 1 1 0 0 1 0-1.4" />
      )}
    </svg>
  );
}

export function PromoPopup() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const now = Date.now();
    if (now < Date.parse(PROMO.from) || now > Date.parse(PROMO.until)) return;
    if (localStorage.getItem(SEEN_KEY) === PROMO.id) return;
    // First visit: the welcome popup takes the stage; the spotlight waits for the next visit.
    if (!localStorage.getItem('hasSeenWelcome')) return;
    // Never stack on another dialog (e.g. « Quoi de neuf ») — wait for it to close.
    let iv: ReturnType<typeof setInterval> | undefined;
    const t = setTimeout(() => {
      iv = setInterval(() => {
        if (document.querySelector('dialog[open]')) return;
        clearInterval(iv);
        setOpen(true);
      }, 400);
    }, 1200);
    return () => {
      clearTimeout(t);
      clearInterval(iv);
    };
  }, []);

  if (!open) return null;
  return (
    <Sheet
      width="lg"
      label={`À découvrir : ${PROMO.title}`}
      onClose={() => {
        localStorage.setItem(SEEN_KEY, PROMO.id);
        setOpen(false);
      }}
    >
      {(close) => <PromoContent close={close} />}
    </Sheet>
  );
}

function PromoContent({ close }: { close: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(true);
  const [paused, setPaused] = useState(true);

  useEffect(() => {
    const v = videoRef.current;
    if (!v || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    // Muted autoplay is allowed everywhere; sound is one tap away.
    v.play().catch(() => {});
  }, []);

  const toggleSound = () => {
    const v = videoRef.current;
    if (!v) return;
    haptic('selection');
    v.muted = !v.muted;
    setMuted(v.muted);
    if (!v.muted) {
      // Unmuting restarts the spot so the sound lines up with the reveal.
      v.currentTime = 0;
      void v.play().catch(() => {});
    }
  };

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) void v.play().catch(() => {});
    else v.pause();
  };

  return (
    <>
      {/* Spot vidéo, bord à bord */}
      <div className="relative -mx-4 -mt-4 md:-mx-7 md:-mt-6 aspect-video overflow-hidden bg-black">
        <video
          ref={videoRef}
          src={PROMO.video}
          poster={PROMO.poster}
          muted
          loop
          playsInline
          preload="metadata"
          onPlay={() => setPaused(false)}
          onPause={() => setPaused(true)}
          onClick={togglePlay}
          className="absolute inset-0 w-full h-full object-cover cursor-pointer"
        />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-b from-transparent to-[#141416]" />

        {paused && (
          <button
            type="button"
            onClick={togglePlay}
            aria-label="Lire la vidéo"
            className="absolute inset-0 m-auto w-16 h-16 flex items-center justify-center rounded-full bg-black/45 backdrop-blur-md text-white hover:bg-black/65 transition-colors cursor-pointer"
          >
            <Play className="w-7 h-7 translate-x-[1px]" />
          </button>
        )}

        <button
          type="button"
          onClick={close}
          aria-label="Fermer"
          className="absolute top-3 right-3 w-10 h-10 flex items-center justify-center rounded-full bg-black/45 backdrop-blur-md text-white hover:bg-black/65 transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
        <button
          type="button"
          onClick={toggleSound}
          aria-label={muted ? 'Activer le son' : 'Couper le son'}
          aria-pressed={!muted}
          className="absolute top-3 left-3 h-10 pl-3 pr-3.5 flex items-center gap-2 rounded-full bg-black/45 backdrop-blur-md text-white text-[13px] font-semibold hover:bg-black/65 transition-colors cursor-pointer"
        >
          <SoundIcon muted={muted} className="w-5 h-5" />
          <span className="hidden sm:inline">{muted ? 'Activer le son' : 'Son activé'}</span>
        </button>
      </div>

      {/* Fiche : bannière de l'anime en fond, jaquette qui chevauche la vidéo */}
      <div className="relative -mx-4 md:-mx-7 px-4 md:px-7 -mb-1">
        <div className="absolute inset-0 overflow-hidden" aria-hidden>
          <img src={PROMO.banner} alt="" className="w-full h-full object-cover opacity-45 scale-105" />
          <div className="absolute inset-0 bg-gradient-to-b from-[#141416] via-[#141416]/55 to-[#141416]" />
        </div>

        <div className="relative flex gap-4 md:gap-6">
          <img
            src={PROMO.cover}
            alt={`Affiche de ${PROMO.title}`}
            className="shrink-0 w-24 md:w-36 aspect-[2/3] object-cover rounded-2xl -mt-10 md:-mt-20 shadow-[0_20px_50px_-10px_rgba(0,0,0,0.9)] ring-1 ring-white/15"
          />
          <div className="min-w-0 pt-1 md:pt-3">
            <p className="text-[12px] font-semibold uppercase tracking-wide text-sakura">
              Une pépite à découvrir<span className="hidden sm:inline"> · jusqu&apos;au {PROMO.untilLabel}</span>
            </p>
            <h2 className="mt-1 text-[36px] md:text-[52px] leading-[0.95] font-bold text-white" style={{ fontFamily: 'var(--font-impact)' }}>
              {PROMO.title}
            </h2>
            <p className="mt-1 text-[13px] text-[#8E8E93]">
              {PROMO.meta.join(' · ')}
            </p>
            <ul className="mt-3 hidden sm:flex flex-wrap gap-1.5">
              {PROMO.genres.map((g) => (
                <li key={g} className="px-2.5 h-7 flex items-center rounded-full bg-white/[0.07] border border-white/[0.08] text-[12px] font-medium text-white/85">
                  {g}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <p className="relative mt-4 text-[14px] md:text-[15px] leading-relaxed text-[#EBEBF5]/75 line-clamp-4 md:line-clamp-3">{PROMO.synopsis}</p>

        <div className="relative mt-6 flex flex-col-reverse md:flex-row md:justify-end gap-2.5 md:gap-3">
          <button
            type="button"
            onClick={close}
            className="h-12 md:w-40 rounded-2xl bg-white/[0.08] hover:bg-white/[0.12] border border-white/[0.08] text-white font-semibold text-[15px] transition-colors cursor-pointer"
          >
            Plus tard
          </button>
          <Link
            href={`/anime?id=${PROMO.anilistId}`}
            autoFocus
            onClick={() => {
              haptic('selection');
              localStorage.setItem(SEEN_KEY, PROMO.id);
              close();
            }}
            className="h-12 md:w-56 rounded-2xl bg-white text-black font-semibold text-[16px] flex items-center justify-center gap-2 hover:bg-white/90 active:scale-[0.98] transition-all"
          >
            <Play className="w-5 h-5" />
            Découvrir l&apos;anime
          </Link>
        </div>
      </div>
    </>
  );
}
