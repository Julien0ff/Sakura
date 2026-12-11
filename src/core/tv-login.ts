'use client';

/** TV QR sign-in and Discord link, the Supabase Realtime side (protocol: lib/tv-login.ts). */

import { supabase } from '@/lib/supabase';
import { desktop } from '@/lib/desktop';
import { tvLoginChannel, tvRedirectUrl } from '@/lib/tv-login';
import type { Provider } from '@/core/auth';

export type Result = { ok: boolean; error?: string };
export type TvSession = { url: string; cancel: () => void };

const scopesFor = (provider: Provider) => (provider === 'discord' ? 'identify email' : undefined);

/**
 * On the TV: waits for the phone's code on the relay channel, redeems it once with `redeem`, and
 * answers the phone (it repeats its message until it hears back). Returns the cancel function.
 */
function receiveCode(id: string, redeem: (code: string) => Promise<Result>, onResult: (r: Result) => void): () => void {
  if (!supabase) throw new Error('Comptes indisponibles');
  const sb = supabase;
  let result: Result | null = null;
  let pending = false;
  const channel = sb.channel(tvLoginChannel(id), { config: { broadcast: { self: false } } });
  const reply = () => result && void channel.send({ type: 'broadcast', event: 'result', payload: result });
  channel.on('broadcast', { event: 'code' }, async ({ payload }) => {
    if (result) return reply();
    if (pending || typeof payload?.code !== 'string') return;
    pending = true;
    result = await redeem(payload.code).catch(() => ({ ok: false, error: 'La connexion a échoué. Réessayez depuis la TV.' }));
    reply();
    onResult(result);
  });
  channel.subscribe();
  return () => void sb.removeChannel(channel);
}

/** SAKURA sign-in: the provider's page for the QR code; the TV keeps the PKCE verifier. */
export async function startTvLogin(provider: Provider, onResult: (r: Result) => void): Promise<TvSession> {
  if (!supabase) throw new Error('Comptes indisponibles');
  const sb = supabase;
  const id = crypto.randomUUID();
  const { data, error } = await sb.auth.signInWithOAuth({
    provider,
    options: { redirectTo: tvRedirectUrl(window.location.origin, id), scopes: scopesFor(provider), skipBrowserRedirect: true },
  });
  if (error) throw error;
  if (!data.url) throw new Error('Lien de connexion manquant');
  const cancel = receiveCode(
    id,
    async (code) => {
      const { error: e } = await sb.auth.exchangeCodeForSession(code);
      return e ? { ok: false, error: 'La connexion a échoué. Réessayez depuis la TV.' } : { ok: true };
    },
    onResult
  );
  return { url: data.url, cancel };
}

/**
 * Discord status in the Android TV app: Discord's authorization page for the QR code (the app keeps
 * the verifier), the code goes back to the app, which finishes the link like on a phone.
 */
export async function startDiscordTvLink(onResult: (r: Result) => void): Promise<TvSession> {
  const id = crypto.randomUUID();
  const url = await desktop.discordLinkQr(new URL('/auth/app', window.location.origin).toString(), `tv-${id}`);
  const cancel = receiveCode(
    id,
    async (code) => {
      await desktop.discordLinkCode(code);
      return { ok: true };
    },
    onResult
  );
  return { url, cancel };
}

/** On the phone: hands the code to the TV and waits for its answer (60 s at most). */
export async function sendCodeToTv(id: string, code: string): Promise<Result> {
  if (!supabase) return { ok: false, error: 'Comptes indisponibles' };
  const sb = supabase;
  const channel = sb.channel(tvLoginChannel(id), { config: { broadcast: { self: false } } });
  try {
    return await new Promise<Result>((resolve) => {
      let timer: ReturnType<typeof setInterval> | undefined;
      const done = (r: Result) => {
        clearInterval(timer);
        clearTimeout(giveUp);
        resolve(r);
      };
      const giveUp = setTimeout(() => done({ ok: false, error: 'La TV ne répond pas. Laissez le QR code affiché et réessayez.' }), 60_000);
      channel.on('broadcast', { event: 'result' }, ({ payload }) => done(payload as Result));
      channel.subscribe((status) => {
        if (status !== 'SUBSCRIBED' || timer) return;
        const send = () => void channel.send({ type: 'broadcast', event: 'code', payload: { code } });
        send();
        timer = setInterval(send, 1500);
      });
    });
  } finally {
    void sb.removeChannel(channel);
  }
}
