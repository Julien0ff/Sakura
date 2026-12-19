'use client';

/* eslint-disable @next/next/no-img-element -- generated picture (blob:) */
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Segmented } from '@/components/settings/grouped-list';
import { ArrowDown, Share2, X } from '@/components/ui/icons';
import { Sheet } from '@/components/ui/sheet';
import { toast } from '@/components/ui/toast';
import { haptic } from '@/lib/haptics';
import { CARD_SIZES, drawReplayCard, type CardFormat, type ReplayCardData } from '@/lib/replay-card';

const FORMATS: [CardFormat, string][] = [
  ['portrait', 'Portrait'],
  ['landscape', 'Paysage'],
];

/** data: URL rather than blob: — nothing to revoke while the picture stays in the query cache. */
const toDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });

/** Preview of the picture, in the chosen format, then share or download. */
export function ShareSheet({ card, onClose }: { card: ReplayCardData; onClose: () => void }) {
  const [format, setFormat] = useState<CardFormat>('portrait');
  const { w, h } = CARD_SIZES[format];
  const { data, isError, refetch } = useQuery({
    queryKey: ['replay-card', format, card],
    staleTime: Infinity,
    retry: false,
    queryFn: async () => {
      const blob = await drawReplayCard(card, format);
      return { file: new File([blob], `sakura-replay-${card.year}-${format === 'portrait' ? 'portrait' : 'paysage'}.png`, { type: 'image/png' }), url: await toDataUrl(blob) };
    },
  });
  const canShare = !!data && !!navigator.canShare?.({ files: [data.file] });

  const share = async () => {
    if (!data) return;
    haptic('selection');
    try {
      await navigator.share({ files: [data.file], title: `Mon replay SAKURA ${card.year}` });
    } catch (e) {
      if ((e as Error).name !== 'AbortError') toast('Partage impossible : téléchargez l’image');
    }
  };
  const download = () => {
    if (!data) return;
    haptic('selection');
    const a = document.createElement('a');
    a.href = data.url;
    a.download = data.file.name;
    a.click();
  };

  return (
    <Sheet label="Partager mon replay" onClose={onClose}>
      {(close) => (
        <div className="flex flex-col items-center gap-5">
          <div className="w-full flex items-center justify-between gap-3">
            <h2 className="text-[20px] font-bold text-white">Partager mon replay</h2>
            <button type="button" onClick={close} aria-label="Fermer" className="w-10 h-10 shrink-0 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer">
              <X className="w-5 h-5" />
            </button>
          </div>
          <Segmented<CardFormat> label="Format de l’image" value={format} options={FORMATS} onChange={setFormat} />
          <div className="h-[46vh] w-full flex items-center justify-center">
            <div
              className="relative max-h-full max-w-full rounded-2xl overflow-hidden bg-white/5"
              style={{ aspectRatio: `${w} / ${h}`, ...(format === 'portrait' ? { height: '100%' } : { width: '100%' }) }}
            >
              {data ? (
                <img key={format} src={data.url} alt={`Aperçu de l’image, ${w} × ${h}`} className="w-full h-full object-contain animate-in fade-in duration-300" />
              ) : isError ? (
                <button type="button" onClick={() => void refetch()} className="absolute inset-0 px-4 text-[15px] text-white cursor-pointer">
                  L’image n’a pas pu être créée. Réessayer
                </button>
              ) : (
                <span role="status" className="absolute inset-0 flex items-center justify-center text-[14px] text-[#AEAEB2]">
                  Création de l’image…
                </span>
              )}
            </div>
          </div>
          <p className="text-[13px] text-[#8E8E93] tabular-nums">
            {w} × {h} pixels
          </p>
          <div className="w-full flex gap-3">
            {canShare && (
              <button type="button" onClick={() => void share()} className="flex-1 h-12 rounded-full bg-white text-black font-semibold inline-flex items-center justify-center gap-2 cursor-pointer">
                <Share2 className="w-4 h-4" /> Partager
              </button>
            )}
            <button
              type="button"
              onClick={download}
              disabled={!data}
              className={`flex-1 h-12 rounded-full font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 ${canShare ? 'bg-white/10 text-white' : 'bg-white text-black'}`}
            >
              <ArrowDown className="w-4 h-4" /> Télécharger
            </button>
          </div>
        </div>
      )}
    </Sheet>
  );
}
