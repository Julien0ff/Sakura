import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { AppLayout } from '@/components/layout/app-layout';
import { ListView } from '@/components/profile/list-view';
import { BLOCK_LABELS, listFromSlug } from '@/core/tracking';
import { USERNAME_RE } from '@/lib/username';

type Props = { params: Promise<{ username: string; list: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { username, list } = await params;
  const id = listFromSlug(list);
  if (!id || !USERNAME_RE.test(username)) return { title: 'Profil', robots: { index: false } };
  return { title: `${BLOCK_LABELS[id]} de @${username}`, robots: { index: false } };
}

/** « Tout voir » : one whole list of a profile (/foxy/termines, /foxy/top…). */
export default async function ProfileListPage({ params }: Props) {
  const { username, list } = await params;
  const id = listFromSlug(list);
  if (!id || !USERNAME_RE.test(username)) notFound();
  return (
    <AppLayout>
      <ListView key={`${username}/${id}`} username={username} list={id} />
    </AppLayout>
  );
}
