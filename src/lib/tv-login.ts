/**
 * Sign-in on a TV with a QR code: no typing with the remote.
 *
 * 1. The TV starts the usual OAuth (PKCE) without leaving the page: its code verifier stays on the TV,
 *    and the provider's sign-in URL becomes a QR code.
 * 2. The phone scans it and signs in to Discord / Google. The provider returns to `/auth/app?tv=<id>`,
 *    which forwards the code to `/auth/tv` in the URL fragment (never sent to a server).
 * 3. After the person confirms, the phone hands the code to the TV over a Supabase Realtime
 *    broadcast channel named after <id>; the TV redeems it with its verifier.
 *
 * The code is useless without the TV's verifier (PKCE): whoever sees the channel gets nothing.
 * Pure module (no imports) so `node --test` can load it.
 */

/** Random ids only: the channel name is the one secret-ish part of the relay. */
export const TV_LOGIN_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export const tvLoginChannel = (id: string) => `tv-login:${id}`;

/** OAuth `redirectTo` for a TV sign-in (the desktop bounce route, already an allowed redirect). */
export function tvRedirectUrl(origin: string, id: string): string {
  const u = new URL('/auth/app', origin);
  u.searchParams.set('tv', id);
  return u.toString();
}

/**
 * `/auth/app?tv=<id>&code=…` → `/auth/tv#…` on the phone. The code moves to the fragment (not in
 * server logs, not picked up by the phone's own Supabase client). null: not a TV sign-in.
 */
export function tvRelayPath(params: URLSearchParams): string | null {
  // SAKURA sign-in: ?tv=<id>. Discord status link from the Android TV app: Discord only returns to a
  // fixed redirect URI, so the id rides in `state` (tv-<id>).
  const state = params.get('state');
  const discord = !params.get('tv') && !!state?.startsWith('tv-');
  const id = discord ? state!.slice(3) : params.get('tv');
  if (!id || !TV_LOGIN_ID.test(id)) return null;
  const out = new URLSearchParams({ id });
  if (discord) out.set('k', 'discord');
  const code = params.get('code');
  if (code) out.set('c', code);
  else out.set('e', params.get('error_description') || params.get('error') || 'Connexion annulée');
  return `/auth/tv#${out.toString()}`;
}

/** Reads `#id=…&c=…` (or `&e=…`) on the phone. */
export type TvRelayKind = 'signin' | 'discord';

export function parseTvRelay(hash: string): { id: string; kind: TvRelayKind; code: string | null; error: string | null } | null {
  const p = new URLSearchParams(hash.replace(/^#/, ''));
  const id = p.get('id');
  if (!id || !TV_LOGIN_ID.test(id)) return null;
  return { id, kind: p.get('k') === 'discord' ? 'discord' : 'signin', code: p.get('c'), error: p.get('e') };
}
