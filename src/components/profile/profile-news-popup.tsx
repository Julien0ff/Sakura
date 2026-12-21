'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ChevronRight, Crown, Heart } from '@/components/ui/icons';
import { Sheet } from '@/components/ui/sheet';
import { haptic } from '@/lib/haptics';

const SEEN_KEY = 'profileNewsSeen';
const NEWS_ID = 'top-2026-12';

const POINTS = [
  { icon: Heart, tint: '#FF375F', title: 'Autant de favoris que vous voulez', text: 'Sur la fiche d’un anime de votre liste, ouvrez le menu du statut puis « Ajouter aux favoris ».' },
  { icon: Crown, tint: '#FFD60A', title: 'Un Top à votre taille', text: 'Classez vos favoris dans un Top 3, 5, 10, 50 ou 100. Les trois premiers montent sur le podium du profil.' },
  { icon: ChevronRight, tint: '#64D2FF', title: 'Toutes les listes en entier', text: '« Tout voir » ouvre la liste complète : Terminés, En cours, Mieux notés…' },
];

/** What changed on profiles (December 2026), shown once per device on the first profile opened. */
export function ProfileNewsPopup({ username, owner }: { username: string; owner: boolean }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (localStorage.getItem(SEEN_KEY) === NEWS_ID) return;
    // Never stack on another dialog (« Quoi de neuf », pépite…): wait for it to close.
    let iv: ReturnType<typeof setInterval> | undefined;
    const t = setTimeout(() => {
      iv = setInterval(() => {
        // First visit: the welcome popup comes first.
        if (!localStorage.getItem('hasSeenWelcome') || document.querySelector('dialog[open]')) return;
        clearInterval(iv);
        setOpen(true);
      }, 400);
    }, 1800);
    return () => {
      clearTimeout(t);
      clearInterval(iv);
    };
  }, []);

  if (!open) return null;
  const primary = 'h-12 px-6 rounded-2xl bg-white text-black font-semibold text-[16px] flex items-center justify-center hover:bg-white/90 active:scale-[0.98] transition-all cursor-pointer';
  return (
    <Sheet
      label="Nouveautés du profil"
      onClose={() => {
        localStorage.setItem(SEEN_KEY, NEWS_ID);
        setOpen(false);
      }}
    >
      {(close) => (
        <>
          <h2 className="text-[28px] md:text-[34px] leading-tight text-white" style={{ fontFamily: 'var(--font-impact)' }}>
            Du nouveau sur les profils
          </h2>
          <ul className="mt-5 space-y-5">
            {POINTS.map(({ icon: Icon, tint, title, text }) => (
              <li key={title} className="flex gap-4">
                <span className="shrink-0 w-11 h-11 rounded-2xl flex items-center justify-center" style={{ backgroundColor: `${tint}26`, color: tint }}>
                  <Icon className="w-5 h-5" />
                </span>
                <span>
                  <span className="block text-[16px] font-bold text-white">{title}</span>
                  <span className="block mt-0.5 text-[14px] leading-snug text-[#AEAEB2]">{text}</span>
                </span>
              </li>
            ))}
          </ul>
          <div className="mt-7 flex flex-col-reverse md:flex-row md:justify-end gap-2.5">
            {owner ? (
              <>
                <button type="button" onClick={close} className="h-12 px-6 rounded-2xl bg-white/[0.08] hover:bg-white/[0.12] text-white font-semibold text-[15px] transition-colors cursor-pointer">
                  Plus tard
                </button>
                <Link
                  href={`/${username}/top`}
                  autoFocus
                  onClick={() => {
                    haptic('selection');
                    localStorage.setItem(SEEN_KEY, NEWS_ID);
                    close();
                  }}
                  className={primary}
                >
                  Créer mon top
                </Link>
              </>
            ) : (
              <button type="button" autoFocus onClick={close} className={primary}>
                Compris
              </button>
            )}
          </div>
        </>
      )}
    </Sheet>
  );
}
