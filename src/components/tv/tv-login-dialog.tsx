'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { renderSVG } from 'uqr';
import type { Provider } from '@/core/auth';
import { routeAfterSignIn, signIn } from '@/core/auth';
import { isApp } from '@/lib/desktop';
import { startDiscordTvLink, startTvLogin } from '@/core/tv-login';
import { toast } from '@/components/ui/toast';

/**
 * Fired by signIn() in Mode TV (detail: the provider), and by Settings › Application in the Android TV
 * app (detail: 'discord-link'): the provider page is opened on the phone instead (QR code).
 */
export const TV_LOGIN_EVENT = 'sakura:tv-login';
export type TvQrKind = Provider | 'discord-link';

/** Opens the QR code window (Discord status link in the Android TV app). */
export const openTvQr = (kind: TvQrKind) => window.dispatchEvent(new CustomEvent(TV_LOGIN_EVENT, { detail: kind }));

type State = { step: 'loading' } | { step: 'qr'; svg: string } | { step: 'error'; message: string };

const NAMES: Record<Provider, string> = { discord: 'Discord', google: 'Google' };

/** Mounted by <TvMode/>: the QR code sign-in window (protocol: lib/tv-login.ts). */
export function TvLoginDialog() {
  const [provider, setProvider] = useState<TvQrKind | null>(null);
  useEffect(() => {
    const open = (e: Event) => setProvider((e as CustomEvent<TvQrKind>).detail);
    window.addEventListener(TV_LOGIN_EVENT, open);
    return () => window.removeEventListener(TV_LOGIN_EVENT, open);
  }, []);
  // key: a new provider starts a fresh sign-in.
  return provider ? <QrWindow key={provider} provider={provider} onClose={() => setProvider(null)} /> : null;
}

function QrWindow({ provider, onClose }: { provider: TvQrKind; onClose: () => void }) {
  const link = provider === 'discord-link';
  const name = link ? 'Discord' : NAMES[provider];
  const ref = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const pathname = usePathname();
  const [state, setState] = useState<State>({ step: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    ref.current?.showModal();
  }, []);

  useEffect(() => {
    let cancel: (() => void) | undefined;
    let live = true;
    const onResult = (r: { ok: boolean; error?: string }) => {
      if (!live) return;
      if (!r.ok) return setState({ step: 'error', message: r.error ?? 'La connexion a échoué.' });
      if (link) {
        // The app finishes the link (token exchange, connection): Settings shows its progress.
        toast('Discord relié, connexion en cours…');
        return onClose();
      }
      toast('Connecté');
      onClose();
      void routeAfterSignIn((p) => router.replace(p), pathname || '/');
    };
    (link ? startDiscordTvLink(onResult) : startTvLogin(provider, onResult))
      .then((s) => {
        cancel = s.cancel;
        if (!live) return s.cancel();
        setState({ step: 'qr', svg: renderSVG(s.url, { ecc: 'L', border: 2, pixelSize: 8 }) });
      })
      .catch(() => live && setState({ step: 'error', message: 'Connexion impossible pour le moment.' }));
    return () => {
      live = false;
      cancel?.();
    };
    // onClose / router / pathname: stable enough, a change must not restart the sign-in.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [provider, attempt]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby="tv-login-title"
      className="m-auto rounded-3xl bg-[#111] border border-white/10 text-white p-10 max-w-[760px] w-[90vw] backdrop:bg-black/80"
    >
      <div className="flex items-center gap-10">
        <div className="shrink-0 w-[280px] h-[280px] rounded-2xl bg-white p-3 flex items-center justify-center">
          {state.step === 'qr' ? (
            // renderSVG output: our own markup from the sign-in URL, no user HTML.
            <div className="w-full h-full [&>svg]:w-full [&>svg]:h-full" dangerouslySetInnerHTML={{ __html: state.svg }} />
          ) : state.step === 'loading' ? (
            <span className="w-10 h-10 rounded-full border-4 border-black/15 border-t-black animate-spin" aria-hidden />
          ) : (
            <span className="text-black/60 text-center text-sm px-4">QR code indisponible</span>
          )}
        </div>
        <div className="min-w-0 flex flex-col gap-4">
          <h2 id="tv-login-title" className="text-3xl font-bold">
            {link ? 'Relier Discord' : `Connexion avec ${name}`}
          </h2>
          {state.step === 'error' ? (
            <p className="text-[#FF6961] text-lg leading-relaxed">{state.message}</p>
          ) : (
            <ol className="text-[#C7C7CC] text-lg leading-relaxed list-decimal pl-5 space-y-1">
              <li>Scannez le QR code avec votre téléphone.</li>
              <li>{link ? 'Autorisez SAKURA dans Discord.' : `Connectez-vous à ${name}.`}</li>
              <li>Touchez « {link ? 'Relier Discord' : 'Connecter la TV'} ».</li>
            </ol>
          )}
          <div className="flex gap-3 mt-2">
            {state.step === 'error' && (
              <button
                type="button"
                data-tv-autofocus
                onClick={() => {
                  setState({ step: 'loading' });
                  setAttempt((n) => n + 1);
                }}
                className="h-12 px-6 rounded-full bg-white text-black font-semibold cursor-pointer"
              >
                Réessayer
              </button>
            )}
            {/* A TV browser often already holds a Google account: one click, no phone. (Not in the
                Android TV app: it has no browser to open, the QR code is the way there.) */}
            {provider === 'google' && !isApp() && state.step !== 'error' && (
              <button
                type="button"
                onClick={() => void signIn('google', pathname || '/', { onThisDevice: true }).catch(() => toast('Connexion impossible pour le moment'))}
                className="h-12 px-6 rounded-full bg-white text-black font-semibold cursor-pointer"
              >
                Utiliser le compte de cette TV
              </button>
            )}
            <button
              type="button"
              autoFocus
              onClick={() => ref.current?.close()}
              className="h-12 px-6 rounded-full bg-white/10 text-white font-semibold cursor-pointer"
            >
              Annuler
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
}
