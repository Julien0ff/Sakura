'use client';

/* eslint-disable @next/next/no-img-element -- AniList covers, images are unoptimized anyway */
import { useRef, useState } from 'react';
import Link from 'next/link';
import { useQueryClient, type InfiniteData } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Heart, X } from '@/components/ui/icons';
import { useProfileList } from '@/components/profile/list-view';
import { EMPTY } from '@/components/profile/blocks';
import { MEDALS } from '@/components/profile/podium';
import { LoadMore } from '@/components/ui/load-more';
import { toast } from '@/components/ui/toast';
import { useAuth } from '@/core/auth';
import { TOP_SIZES, readTop, topAdd, topMove, topRemove, topResize, type TopList } from '@/core/tracking';
import { haptic } from '@/lib/haptics';
import type { ProfileItem, ProfileList } from '@/lib/public-profile';
import { saveVisibility } from '@/lib/profile-visibility';

function Row({ item, rank, children }: { item: ProfileItem; rank?: number; children?: React.ReactNode }) {
  return (
    <li className="flex items-center gap-3 md:gap-4 py-2.5">
      {rank != null && (
        <span className="shrink-0 w-9 md:w-12 text-center text-[24px] md:text-[32px] leading-none tabular-nums" style={{ fontFamily: 'var(--font-impact)', color: MEDALS[rank - 1] ?? '#8E8E93' }}>
          {rank}
        </span>
      )}
      <Link href={`/anime?id=${item.anime_id}`} className="min-w-0 flex-1 flex items-center gap-3 md:gap-4 group">
        <span className="shrink-0 w-12 md:w-14 aspect-[2/3] rounded-lg overflow-hidden bg-white/5">
          {item.cover && <img src={item.cover} alt="" loading="lazy" className="w-full h-full object-cover" />}
        </span>
        <span className="min-w-0 text-[15px] md:text-[17px] font-semibold text-white line-clamp-2 group-hover:underline">{item.title}</span>
      </Link>
      {children && <span className="shrink-0 flex gap-1.5">{children}</span>}
    </li>
  );
}

const iconBtn = 'w-10 h-10 rounded-xl bg-white/[0.07] hover:bg-white/15 flex items-center justify-center text-white disabled:opacity-30 cursor-pointer disabled:cursor-default transition-colors';

/** /<username>/top : the ranking; its owner orders it, resizes it and fills it from the other favorites. */
export function TopView({ username, owner, data }: { username: string; owner: boolean; data: ProfileList }) {
  if (owner) return <TopEditor username={username} data={data} />;
  if (data.items.length === 0) return <p className="text-center text-[#8E8E93] text-lg py-20">{EMPTY.top}</p>;
  return (
    <ol className="max-w-3xl divide-y divide-white/[0.06]">
      {data.items.map((item, i) => (
        <Row key={item.anime_id} item={item} rank={i + 1} />
      ))}
    </ol>
  );
}

function TopEditor({ username, data }: { username: string; data: ProfileList }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [top, setTop] = useState<TopList>(() => readTop({ size: data.size, ids: data.items.map((i) => i.anime_id) }));
  const favorites = useProfileList(username, 'favorite');

  // Everything seen so far: an anime moves between the two lists before the server answers.
  const [initial] = useState(data.items);
  const known = new Map<number, ProfileItem>();
  for (const i of [...initial, ...data.items, ...(favorites.data?.pages.flatMap((p) => p?.items ?? []) ?? [])]) known.set(i.anime_id, i);
  const others = [...known.values()].filter((i) => !top.ids.includes(i.anime_id));
  const full = top.ids.length >= top.size;

  // One write at a time, always the latest value: quick taps cannot land out of order.
  const pending = useRef<TopList | null>(null);
  const saving = useRef(false);
  const flush = async () => {
    if (saving.current || !user) return;
    saving.current = true;
    let ok = true;
    while (pending.current) {
      const next = pending.current;
      pending.current = null;
      ok = await saveVisibility(user.id, { top: next }).catch(() => false);
    }
    saving.current = false;
    if (!ok) {
      haptic('warning');
      toast('Le top n’a pas pu être enregistré. Réessayez.');
    }
    void queryClient.invalidateQueries({ queryKey: ['profile-list', username] });
    void queryClient.invalidateQueries({ queryKey: ['own-profile', username] });
  };
  const change = (next: TopList) => {
    if (next === top) return;
    haptic('selection');
    setTop(next);
    // Coming back to this page before the server answers must show the new order.
    queryClient.setQueryData<InfiniteData<ProfileList | null>>(['profile-list', username, 'top', user?.id], (old) =>
      old && { ...old, pages: [{ size: next.size, has_more: false, items: next.ids.flatMap((id) => known.get(id) ?? []) }] }
    );
    pending.current = next;
    void flush();
  };

  return (
    <div className="max-w-3xl">
      <div className="grid grid-cols-5 gap-1 p-1 mb-6 rounded-xl bg-white/[0.06]" role="group" aria-label="Taille du top">
        {TOP_SIZES.map((n) => (
          <button
            key={n}
            type="button"
            aria-pressed={top.size === n}
            onClick={() => top.size !== n && change(topResize(top, n))}
            className={`h-10 rounded-lg text-[14px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${top.size === n ? 'bg-white/20 text-white' : 'text-[#AEAEB2] hover:text-white'}`}
          >
            Top {n}
          </button>
        ))}
      </div>

      {top.ids.length === 0 ? (
        <p className="py-8 text-[15px] text-[#AEAEB2]">Votre top est vide. Ajoutez-y vos favoris ci-dessous.</p>
      ) : (
        <ol className="divide-y divide-white/[0.06]">
          {top.ids.map((id, i) => {
            const item = known.get(id);
            if (!item) return null;
            return (
              <Row key={id} item={item} rank={i + 1}>
                <button type="button" disabled={i === 0} onClick={() => change(topMove(top, i, -1))} aria-label={`Monter ${item.title}`} className={iconBtn}>
                  <ArrowUp className="w-4 h-4" />
                </button>
                <button type="button" disabled={i === top.ids.length - 1} onClick={() => change(topMove(top, i, 1))} aria-label={`Descendre ${item.title}`} className={iconBtn}>
                  <ArrowDown className="w-4 h-4" />
                </button>
                <button type="button" onClick={() => change(topRemove(top, id))} aria-label={`Retirer ${item.title} du top`} className={iconBtn}>
                  <X className="w-4 h-4" />
                </button>
              </Row>
            );
          })}
        </ol>
      )}

      <section className="mt-10">
        <h2 className="text-[20px] font-bold text-white">Autres favoris</h2>
        {full && others.length > 0 && <p className="mt-1 text-[14px] text-[#AEAEB2]">Top {top.size} complet : retirez un anime ou agrandissez le top pour en ajouter.</p>}
        {others.length === 0 && !favorites.isPending ? (
          <p className="mt-3 flex items-start gap-3 text-[15px] text-[#AEAEB2]">
            <Heart className="w-5 h-5 shrink-0 text-[#FF375F]" />
            Pour en ajouter, ouvrez un anime de votre liste, puis le menu du statut › « Ajouter aux favoris ».
          </p>
        ) : (
          <ul className="mt-2 divide-y divide-white/[0.06]">
            {others.map((item) => (
              <Row key={item.anime_id} item={item}>
                <button
                  type="button"
                  disabled={full}
                  onClick={() => change(topAdd(top, item.anime_id))}
                  aria-label={`Ajouter ${item.title} au top`}
                  className="h-10 px-4 rounded-full bg-white text-black text-[14px] font-semibold disabled:bg-white/10 disabled:text-[#8E8E93] cursor-pointer disabled:cursor-default transition-colors"
                >
                  {full ? 'Complet' : 'Ajouter'}
                </button>
              </Row>
            ))}
          </ul>
        )}
        <LoadMore hasMore={!!favorites.hasNextPage} loading={favorites.isFetchingNextPage} failed={favorites.isFetchNextPageError} onMore={() => void favorites.fetchNextPage()} />
      </section>
    </div>
  );
}
