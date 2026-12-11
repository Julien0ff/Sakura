import { appDeepLink, bouncePage } from '@/lib/app-auth';
import { tvRelayPath } from '@/lib/tv-login';

// Desktop sign-in: hand the OAuth result back to the app (sakura://). Plain HTML, no client JS.
// TV sign-in (?tv=<id>, lib/tv-login.ts): on to /auth/tv on the phone, the code in the fragment.
export function GET(request: Request) {
  const url = new URL(request.url);
  const params = url.searchParams;
  const tv = tvRelayPath(params);
  if (tv) {
    return new Response(null, {
      status: 303,
      headers: { location: tv, 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' },
    });
  }
  return new Response(bouncePage(appDeepLink(params), !!params.get('code')), {
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' },
  });
}
