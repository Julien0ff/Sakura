'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ReplayBackdrop } from '@/components/replay/petals';
import { Sheet } from '@/components/ui/sheet';
import { useAuth } from '@/core/auth';
import { useAppStore } from '@/core/store';
import { haptic } from '@/lib/haptics';
import { replaySeed, replayStyle } from '@/lib/replay-style';
import { REPLAY_REMINDER_KEY, REPLAY_VIEWED_KEY, inYear, replayReminderDue, watchedEpisodes } from '@/lib/watch-stats';

/**
 * « Plus que N jours » : the replay closes at the end of 1 January. Shown once from 26 December
 * (a week left) and once more from 30 December (3 days left), to viewers who have a replay and
 * have not opened it yet.
 */
export function ReplayReminderPopup() {
  const progress = useAppStore((s) => s.progress);
  const { user } = useAuth();
  const [due, setDue] = useState<ReturnType<typeof replayReminderDue>>(null);

  const reminder = replayReminderDue();
  const first = reminder ? inYear(watchedEpisodes(progress), reminder.year)[0] : undefined;
  const eligible = !!reminder && !!first;

  useEffect(() => {
    if (!eligible || !reminder) return;
    if (localStorage.getItem(REPLAY_VIEWED_KEY) === String(reminder.year)) return;
    if (localStorage.getItem(REPLAY_REMINDER_KEY) === reminder.id) return;
    if (!localStorage.getItem('hasSeenWelcome')) return;
    // Never stack on another dialog (« Quoi de neuf », pépite…): wait for it to close.
    let iv: ReturnType<typeof setInterval> | undefined;
    const t = setTimeout(() => {
      iv = setInterval(() => {
        if (document.querySelector('dialog[open]')) return;
        clearInterval(iv);
        setDue(reminder);
      }, 400);
    }, 1500);
    return () => {
      clearTimeout(t);
      clearInterval(iv);
    };
    // reminder.id carries the year and the step; recomputing it each render is cheap.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eligible, reminder?.id]);

  if (!due || !first) return null;
  const c = replayStyle(replaySeed(user?.id, due.year, first), { seconds: 0, bestDay: null }, 'soir').ground(0);
  const left = due.daysLeft === 1 ? 'Dernier jour' : `Plus que ${due.daysLeft} jours`;
  const dismiss = () => localStorage.setItem(REPLAY_REMINDER_KEY, due.id);

  return (
    <Sheet
      label={`Replay ${due.year} : ${left.toLowerCase()}`}
      onClose={() => {
        dismiss();
        setDue(null);
      }}
    >
      {(close) => (
        <div className="relative -mx-4 -my-4 md:-mx-7 md:-my-6 px-6 md:px-8 py-8 overflow-hidden" style={{ backgroundColor: c.bg, color: c.ink }}>
          <ReplayBackdrop screen={0} direction={1} color={c.accent} />
          <p className="relative text-[13px] font-semibold uppercase tracking-wide opacity-80">{left}</p>
          <h2 className="relative mt-1 text-[38px] md:text-[48px] leading-[0.95]" style={{ fontFamily: 'var(--font-impact)' }}>
            Votre replay {due.year} part bientôt
          </h2>
          <p className="relative mt-3 text-[15px] font-medium">
            Votre année d’animes en quelques écrans, avec une image à partager. Disponible jusqu’au 1er janvier à 23 h 59.
          </p>
          <div className="relative mt-7 flex flex-col-reverse md:flex-row md:justify-end gap-2.5">
            <button
              type="button"
              onClick={close}
              className="h-12 md:w-36 rounded-2xl font-semibold text-[15px] cursor-pointer border"
              style={{ borderColor: c.ink, color: c.ink }}
            >
              Plus tard
            </button>
            <Link
              href="/replay"
              autoFocus
              onClick={() => {
                haptic('selection');
                dismiss();
                close();
              }}
              className="h-12 md:w-56 rounded-2xl font-bold text-[16px] flex items-center justify-center active:scale-[0.98] transition-transform"
              style={{ backgroundColor: c.ink, color: c.bg }}
            >
              Voir mon replay
            </Link>
          </div>
        </div>
      )}
    </Sheet>
  );
}
