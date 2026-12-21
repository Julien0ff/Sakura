'use client';

import Link from 'next/link';
import { useInfiniteQuery } from '@tanstack/react-query';
import { ArrowLeft, Lock } from '@/components/ui/icons';
import { AnimeGridSkeleton, animeGridClass } from '@/components/anime/anime-card';
import { Cover, EMPTY, itemCaption } from '@/components/profile/blocks';
import { TopView } from '@/components/profile/top-view';
import { LoadMore } from '@/components/ui/load-more';
import { useAuth } from '@/core/auth';
import { BLOCK_LABELS, type ListId } from '@/core/tracking';
import type { ProfileList } from '@/lib/public-profile';
import { accountsEnabled, supabase } from '@/lib/supabase';

const PAGE = 60;

/** One list of a profile, page by page. `null` pages: private profile, or list hidden from visitors. */
export function useProfileList(username: string, list: ListId, enabled = true) {
  const { user, loading } = useAuth();
  return useInfiniteQuery({
    queryKey: ['profile-list', username, list, user?.id],
    enabled: enabled && !loading && !!supabase,
    // A heart given a moment ago must show up here.
    staleTime: 0,
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      const { data, error } = await supabase!.rpc('get_profile_list', { name: username, list, page_offset: pageParam, page_size: PAGE });
      if (error) throw error;
      return data as unknown as ProfileList | null;
    },
    getNextPageParam: (last, _pages, offset) => (last?.has_more ? offset + PAGE : undefined),
  });
}

export function ListView({ username, list }: { username: string; list: ListId }) {
  const { profile: me } = useAuth();
  const { data, error, hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage } = useProfileList(username, list);
  const owner = !!me?.username && me.username === username;
  const first = data?.pages[0];
  const items = data?.pages.flatMap((p) => p?.items ?? []) ?? [];

  if (!accountsEnabled || first === null) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 px-6 text-center">
        <Lock className="w-8 h-8 text-[#8E8E93]" />
        <p className="text-white text-lg font-semibold">Cette liste est privée ou n’existe pas.</p>
        <Link href={`/${username}`} className="mt-2 px-5 h-11 inline-flex items-center rounded-full bg-white/10 text-white font-semibold">
          Voir le profil
        </Link>
      </div>
    );
  }

  return (
    <div className="animate-in fade-in duration-500 px-5 md:pl-32 md:pr-10 pt-page pb-16">
      <header className="mb-6 md:mb-8 flex items-center gap-4 pr-14 md:pr-0">
        <Link href={`/${username}`} aria-label={`Profil de @${username}`} className="shrink-0 w-11 h-11 rounded-full bg-white/10 hover:bg-white/15 flex items-center justify-center text-white transition-colors">
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div className="min-w-0">
          <h1 className="text-[30px] md:text-5xl leading-none font-bold text-sakura" style={{ fontFamily: 'var(--font-impact)' }}>
            {BLOCK_LABELS[list]}
          </h1>
          <p className="mt-1 text-[14px] text-[#8E8E93] truncate">@{username}</p>
        </div>
      </header>

      {error && !data ? (
        <p role="alert" className="text-center text-[#FF6961] py-20">Erreur lors du chargement. Réessayez dans un instant.</p>
      ) : !first ? (
        <AnimeGridSkeleton />
      ) : list === 'top' ? (
        <TopView username={username} owner={owner} data={first} />
      ) : items.length === 0 ? (
        <p className="text-center text-[#8E8E93] text-lg py-20">{EMPTY[list]}</p>
      ) : (
        <>
          <div className={animeGridClass}>
            {items.map((item, i) => (
              <Cover key={`${item.anime_id}-${item.season ?? ''}-${item.episode ?? ''}-${i}`} item={item} caption={itemCaption(list, item)} className="w-full min-w-0" />
            ))}
          </div>
          <LoadMore hasMore={!!hasNextPage} loading={isFetchingNextPage} failed={isFetchNextPageError} onMore={() => void fetchNextPage()} />
        </>
      )}
    </div>
  );
}
