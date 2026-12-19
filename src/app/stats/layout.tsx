import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Statistiques',
  description: 'Votre temps de visionnage sur SAKURA : par jour, par mois, et vos animes les plus regardés.',
};

export default function StatsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
