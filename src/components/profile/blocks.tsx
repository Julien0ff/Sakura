/* eslint-disable @next/next/no-img-element -- AniList covers, images are unoptimized anyway */
import Link from 'next/link';
import { ChevronRight, Star } from '@/components/ui/icons';
import { BLOCK_LABELS, LIST_SLUGS, type ListId } from '@/core/tracking';
import type { ProfileBlock, ProfileItem } from '@/lib/public-profile';

export const EMPTY: Record<ListId, string> = {
  top: 'Pas encore de top.',
  favorite: 'Aucun autre favori pour l’instant.',
  watching: 'Rien en cours.',
  completed: 'Aucun anime terminé.',
  top_rated: 'Aucune note pour l’instant.',
  episode_ratings: 'Aucun épisode noté.',
  planned: 'Rien à voir pour l’instant.',
};

export function Cover({ item, caption, className = 'shrink-0 w-[104px] md:w-[124px]' }: { item: ProfileItem; caption?: React.ReactNode; className?: string }) {
  return (
    <Link href={`/anime?id=${item.anime_id}`} className={`${className} group`}>
      <div className="relative aspect-[2/3] rounded-xl overflow-hidden bg-white/5 border border-white/[0.06]">
        {item.cover && <img src={item.cover} alt="" loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />}
        {caption && (
          <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded-md bg-black/70 backdrop-blur-md text-[11px] font-bold text-white inline-flex items-center gap-1">{caption}</span>
        )}
        {item.completed_on_sakura && (
          <span title="Terminé sur SAKURA" className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/70 backdrop-blur-md flex items-center justify-center text-[12px]">
            🌸
          </span>
        )}
      </div>
      <div className="mt-1.5 text-[13px] font-medium text-[#F2F2F7] line-clamp-1">{item.title}</div>
    </Link>
  );
}

const Rated = ({ value }: { value: number }) => (
  <>
    <Star className="w-3 h-3 text-[#FFD60A]" aria-label="Note" /> {value}
  </>
);

export function itemCaption(blockId: ListId, item: ProfileItem): React.ReactNode {
  const season = item.season && item.season > 1 ? `S${item.season} ` : '';
  if (blockId === 'episode_ratings' && item.rating) {
    return (
      <>
        {season}Ép. {item.episode} · <Rated value={item.rating} />
      </>
    );
  }
  if (blockId === 'watching' && item.episode) return `${season ? `${season}· ` : ''}Ép. ${item.episode}`;
  if (item.rating) return <Rated value={item.rating} />;
  return undefined;
}

/** Section title, with the link to its full page on the right. */
export function BlockHeader({ title, hidden, href, link }: { title: string; hidden: boolean; href?: string; link: string }) {
  return (
    <div className="px-5 md:px-0 mb-3 flex items-center justify-between gap-3">
      <h2 className="text-[17px] font-bold text-white flex items-center gap-2">
        {title}
        {hidden && <span className="text-[11px] font-semibold uppercase tracking-wide text-[#8E8E93] bg-white/10 rounded px-1.5 py-0.5">Masqué</span>}
      </h2>
      {href && (
        <Link href={href} aria-label={`${link} : ${title}`} className="shrink-0 -my-2 py-2 inline-flex items-center gap-1 text-[14px] font-semibold text-[#AEAEB2] hover:text-white transition-colors">
          {link} <ChevronRight className="w-4 h-4" />
        </Link>
      )}
    </div>
  );
}

/** One profile section. `hidden` dims blocks the owner has hidden from visitors. */
export function ProfileBlockView({ block, username, hidden = false }: { block: Exclude<ProfileBlock, { id: 'stats' | 'top' }>; username: string; hidden?: boolean }) {
  return (
    <section className={hidden ? 'opacity-50' : ''}>
      <BlockHeader title={BLOCK_LABELS[block.id]} hidden={hidden} href={block.items.length > 0 ? `/${username}/${LIST_SLUGS[block.id]}` : undefined} link="Tout voir" />
      {block.items.length === 0 ? (
        <p className="px-5 md:px-0 text-[14px] text-[#8E8E93]">{EMPTY[block.id]}</p>
      ) : (
        <div className="flex gap-3 overflow-x-auto scrollbar-none px-5 md:px-0 pb-1">
          {block.items.map((item, i) => (
            <Cover key={`${item.anime_id}-${item.season ?? ''}-${item.episode ?? ''}-${i}`} item={item} caption={itemCaption(block.id, item)} />
          ))}
        </div>
      )}
    </section>
  );
}
