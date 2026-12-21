/* eslint-disable @next/next/no-img-element -- AniList covers, images are unoptimized anyway */
import Link from 'next/link';
import { Crown } from '@/components/ui/icons';
import { BlockHeader, EMPTY } from '@/components/profile/blocks';
import type { ProfileBlock, ProfileItem } from '@/lib/public-profile';

/** Gold, silver, bronze. */
export const MEDALS = ['#FFD60A', '#D1D1D6', '#D08B5B'];

const STEP = ['h-20 md:h-28', 'h-14 md:h-20', 'h-9 md:h-12'];
const WIDTH = ['w-[36%] max-w-[190px]', 'w-[29%] max-w-[150px]', 'w-[29%] max-w-[150px]'];
/** Placement on screen; the DOM keeps 1, 2, 3 for screen readers. */
const ORDER = ['order-2', 'order-1', 'order-3'];

function Place({ item, place }: { item?: ProfileItem; place: number }) {
  const color = MEDALS[place];
  return (
    <li className={`${WIDTH[place]} ${ORDER[place]} min-w-0 flex flex-col items-center`}>
      {place === 0 && item && <Crown className="w-6 h-6 md:w-7 md:h-7 mb-1.5" style={{ color }} aria-hidden />}
      {item ? (
        <Link href={`/anime?id=${item.anime_id}`} className="block w-full group">
          <div className="aspect-[2/3] rounded-xl md:rounded-2xl overflow-hidden bg-white/5 border-2" style={{ borderColor: color }}>
            {item.cover && <img src={item.cover} alt="" loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />}
          </div>
          <div className="mt-2 text-[13px] md:text-[14px] font-semibold text-center text-[#F2F2F7] line-clamp-1">{item.title}</div>
        </Link>
      ) : (
        <div className="w-full">
          <div className="aspect-[2/3] rounded-xl md:rounded-2xl border-2 border-dashed border-white/15" />
          <div className="mt-2 text-[13px] md:text-[14px] text-center text-[#8E8E93]">Libre</div>
        </div>
      )}
      <div className={`${STEP[place]} mt-2 w-full rounded-t-xl bg-white/[0.07] flex items-center justify-center text-[28px] md:text-[40px] leading-none`} style={{ color, fontFamily: 'var(--font-impact)' }}>
        {place + 1}
      </div>
    </li>
  );
}

/** « Top » section: first three on a podium, the whole ranking one tap away. */
export function Podium({ block, username, owner, hidden }: { block: Extract<ProfileBlock, { id: 'top' }>; username: string; owner: boolean; hidden: boolean }) {
  const href = `/${username}/top`;
  const empty = block.items.length === 0;
  return (
    <section className={hidden ? 'opacity-50' : ''}>
      <BlockHeader title={`Top ${block.size}`} hidden={hidden} href={empty ? undefined : href} link={owner ? 'Voir et modifier' : 'Tout voir'} />
      {!empty ? (
        <ol className="mx-5 md:mx-0 max-w-[560px] flex items-end justify-center md:justify-start gap-2.5 md:gap-4 border-b border-white/10">
          {MEDALS.map((_, i) => (
            <Place key={i} place={i} item={block.items[i]} />
          ))}
        </ol>
      ) : owner ? (
        <Link href={href} className="mx-5 md:mx-0 flex items-center gap-4 rounded-2xl p-4 bg-white/[0.06] hover:bg-white/10 border border-white/[0.06] transition-colors">
          <Crown className="w-7 h-7 shrink-0 text-[#FFD60A]" />
          <span>
            <span className="block text-[16px] font-bold text-white">Créer mon top</span>
            <span className="block text-[14px] text-[#AEAEB2]">Classez vos favoris, les trois premiers s’affichent ici.</span>
          </span>
        </Link>
      ) : (
        <p className="px-5 md:px-0 text-[14px] text-[#8E8E93]">{EMPTY.top}</p>
      )}
    </section>
  );
}
