import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Replay',
  description: 'Votre année d’animes sur SAKURA, en quelques écrans. Chaque année, le 20 décembre.',
};

export default function ReplayLayout({ children }: { children: React.ReactNode }) {
  return children;
}
