'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { parseTvRelay } from '@/lib/tv-login';
import { sendCodeToTv } from '@/core/tv-login';

type State =
  | { step: 'loading' }
  | { step: 'confirm'; id: string; code: string; discord: boolean }
  | { step: 'sending' }
  | { step: 'done' }
  | { step: 'error'; message: string };

/**
 * Phone side of the TV QR sign-in (lib/tv-login.ts): the person confirms, then the code goes to
 * the TV. Asking first: a QR code shown by someone else must not sign their TV into your account.
 */
export default function TvSignInPage() {
  const [state, setState] = useState<State>({ step: 'loading' });

  useEffect(() => {
    const relay = parseTvRelay(window.location.hash);
    // The code is single-use: drop it from the address bar and the history.
    history.replaceState(null, '', window.location.pathname);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the fragment only exists in the browser
    setState(
      !relay
        ? { step: 'error', message: 'Lien invalide. Relancez la connexion depuis la TV.' }
        : relay.code
          ? { step: 'confirm', id: relay.id, code: relay.code, discord: relay.kind === 'discord' }
          : { step: 'error', message: relay.error ?? 'Connexion annulée.' }
    );
  }, []);

  const confirm = async (id: string, code: string) => {
    setState({ step: 'sending' });
    const r = await sendCodeToTv(id, code);
    setState(r.ok ? { step: 'done' } : { step: 'error', message: r.error ?? 'La connexion a échoué.' });
  };

  return (
    <main className="min-h-dvh bg-black text-white flex items-center justify-center px-6 text-center">
      <div className="max-w-sm w-full flex flex-col items-center gap-4">
        <img src="/icon.png" alt="" className="w-16 h-16 rounded-2xl" />
        {state.step === 'loading' && <Spinner />}
        {state.step === 'confirm' && (
          <>
            <h1 className="text-2xl font-bold">{state.discord ? 'Relier Discord à la TV ?' : 'Connecter la TV ?'}</h1>
            <p className="text-[#8E8E93] leading-relaxed">
              {state.discord
                ? 'L’app SAKURA de la TV qui affiche le QR code affichera « Regarde <anime> » sur votre profil Discord.'
                : 'La TV qui affiche le QR code sera connectée à votre compte SAKURA : votre liste et votre historique y apparaîtront.'}{' '}
              Ne continuez que si c’est votre TV.
            </p>
            <button
              type="button"
              onClick={() => confirm(state.id, state.code)}
              className="mt-2 w-full h-12 rounded-full bg-[#FF7AA8] text-black font-bold cursor-pointer"
            >
              {state.discord ? 'Relier Discord' : 'Connecter la TV'}
            </button>
            <Link href="/" className="text-[#8E8E93] text-sm underline underline-offset-2">
              Annuler
            </Link>
          </>
        )}
        {state.step === 'sending' && (
          <>
            <Spinner />
            <p className="text-[#8E8E93]">Envoi à la TV…</p>
          </>
        )}
        {state.step === 'done' && (
          <>
            <h1 className="text-2xl font-bold">C’est fait !</h1>
            <p className="text-[#8E8E93]">La TV a bien reçu la connexion. Vous pouvez fermer cette page.</p>
          </>
        )}
        {state.step === 'error' && (
          <>
            <h1 className="text-2xl font-bold">Connexion impossible</h1>
            <p className="text-[#8E8E93]">{state.message}</p>
          </>
        )}
      </div>
    </main>
  );
}

function Spinner() {
  return <span className="w-8 h-8 rounded-full border-2 border-white/20 border-t-white animate-spin" aria-hidden />;
}
