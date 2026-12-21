'use client';

import { useEffect, useEffectEvent, useRef } from 'react';

/** Infinite scroll: asks for the next page ~800 px before the end. The button stays for remotes, keyboards and retries. */
export function LoadMore({ hasMore, loading, failed = false, onMore }: { hasMore: boolean; loading: boolean; failed?: boolean; onMore: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const more = useEffectEvent(onMore);

  useEffect(() => {
    const el = ref.current;
    // After a failure, only the button retries (no request loop).
    if (!el || !hasMore || loading || failed) return;
    // The page scrolls inside #main-scroll: rootMargin only counts when it is the root.
    const io = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && more(), {
      root: el.closest('#main-scroll'),
      rootMargin: '0px 0px 800px 0px',
    });
    io.observe(el);
    return () => io.disconnect();
  }, [hasMore, loading, failed]);

  if (!hasMore) return null;
  return (
    <div ref={ref} className="flex flex-col items-center gap-3 mt-10">
      {failed && !loading && <p role="alert" className="text-[14px] text-[#FF6961]">La suite n’a pas pu être chargée.</p>}
      <button
        type="button"
        onClick={onMore}
        disabled={loading}
        className="px-6 py-3 rounded-full bg-white/10 hover:bg-white/20 text-white font-semibold transition-colors cursor-pointer disabled:opacity-50"
      >
        {loading ? 'Chargement…' : failed ? 'Réessayer' : 'Voir plus'}
      </button>
    </div>
  );
}
