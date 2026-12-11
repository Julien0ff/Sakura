'use client';

import Link from 'next/link';
import { Home, Compass, Bookmark, Clock, Search, CalendarDays } from '@/components/ui/icons';
import { AccountMenu } from '@/components/account/account-menu';
import { usePathname } from 'next/navigation';
import { haptic } from '@/lib/haptics';
import { useAppStore } from '@/core/store';

export const navItems = [
  { name: 'Accueil', href: '/', icon: Home },
  { name: 'Recherche', href: '/search', icon: Search },
  { name: 'Découvrir', href: '/discover', icon: Compass },
  { name: 'Calendrier', href: '/calendar', icon: CalendarDays },
  { name: 'Ma Liste', href: '/watchlist', icon: Bookmark },
  { name: 'Historique', href: '/history', icon: Clock },
];

/** Tabs shown in the mobile tab bar: 5 max, one-word labels (HIG › Tab bars). */
const mobileTabs = [
  { name: 'Accueil', href: '/', icon: Home },
  { name: 'Découvrir', href: '/discover', icon: Compass },
  { name: 'Recherche', href: '/search', icon: Search },
  { name: 'Ma Liste', href: '/watchlist', icon: Bookmark },
  { name: 'Historique', href: '/history', icon: Clock },
];

export function MobileNav() {
  const pathname = usePathname();
  // Settings › Apparence: icons only = lower bar, names kept for screen readers.
  const labels = useAppStore((s) => s.settings.tabLabels ?? true);

  return (
    <>
      {/* Account / settings entry lives outside the tab bar on mobile (it's not a primary section). */}
      <div className="md:hidden fixed z-40 right-4 top-float">
        <AccountMenu placement="mobile" />
      </div>

      {/* Progressive blur + dim behind the bar so it always sits on a calm background. */}
      <div aria-hidden className={`scroll-edge-bottom md:hidden z-30 ${labels ? '' : 'compact'}`}>
        <span />
        <span />
        <span />
      </div>

      <nav
        aria-label="Navigation principale"
        className="md:hidden fixed z-40 left-3 right-3 bottom-[max(env(safe-area-inset-bottom),12px)]"
      >
        <ul className="tab-bar-glass rounded-[28px] flex items-stretch p-1.5 gap-1">
          {mobileTabs.map((item) => {
            const isActive = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <li key={item.href} className="flex-1 min-w-0">
                <Link
                  href={item.href}
                  aria-current={isActive ? 'page' : undefined}
                  aria-label={labels ? undefined : item.name}
                  onClick={() => haptic(isActive ? 'light' : 'selection')}
                  className={`relative flex ${labels ? 'h-[54px]' : 'h-[46px]'} flex-col items-center justify-center gap-0.5 rounded-[22px] text-[11px] font-semibold tracking-tight transition-colors duration-300 active:scale-95 ${
                    isActive ? 'text-white' : 'text-[#A1A1A6] hover:text-white/90'
                  }`}
                >
                  {isActive && (
                    <span
                      aria-hidden
                      className="absolute inset-0 rounded-[22px] bg-white/[0.16] animate-in fade-in zoom-in-90 duration-300"
                      style={{ boxShadow: 'inset 0 0.5px 0 rgba(255,255,255,0.15)' }}
                    />
                  )}
                  <Icon className="relative w-[22px] h-[22px]" strokeWidth={isActive ? 2.4 : 1.9} />
                  {labels && <span className="tab-label relative truncate max-w-full px-1">{item.name}</span>}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="hidden md:flex flex-col w-[72px] h-[calc(100vh-32px)] fixed left-4 top-4 z-50 items-center py-6 glass-sidebar rounded-[24px] shadow-2xl shadow-black/50 border border-white/[0.05]">
      {/* Draggable region for Tauri / macOS */}
      <div className="absolute top-0 left-0 w-full h-10" data-tauri-drag-region />

      <div className="sidebar-tv-logo mb-10 mt-4 relative z-10">
        <div className="w-10 h-10 rounded-xl overflow-hidden flex items-center justify-center shadow-lg shadow-black/40">
          <img src="/icon.png" alt="Logo" className="w-full h-full object-cover" />
        </div>
        {/* Mode TV: the wordmark next to the logo when the sidebar opens (globals.css). */}
        <img src="/text.png" alt="" aria-hidden className="sidebar-tv-label sidebar-tv-wordmark" />
      </div>
      
      <nav className="flex-1 flex flex-col items-center gap-6 mt-4 relative z-10">
        {navItems.map((item) => {
          const isActive = pathname === item.href;
          const Icon = item.icon;
          
          return (
            <Link
              key={item.name}
              href={item.href}
              title={item.name}
              aria-label={item.name}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex items-center justify-center w-12 h-12 rounded-2xl transition-all duration-300 ${
                isActive 
                  ? 'shadow-lg shadow-black/40' 
                  : 'text-[#8E8E93] hover:bg-black/30 hover:text-white'
              }`}
              style={isActive ? { backgroundColor: 'var(--anime-color, rgba(255,255,255,0.1))', color: 'var(--anime-on, #FFFFFF)' } : {}}
            >
              <Icon className={`w-6 h-6 shrink-0 ${isActive ? '' : 'opacity-80'}`} strokeWidth={isActive ? 2.5 : 2} />
              {/* Mode TV: shown when the remote's focus opens the sidebar (globals.css). */}
              <span aria-hidden className="sidebar-tv-label">{item.name}</span>

              {isActive && (
                <div className="absolute -left-[12px] w-1.5 h-6 rounded-r-full" style={{ backgroundColor: 'var(--anime-color, #FFFFFF)' }} />
              )}
            </Link>
          );
        })}
      </nav>

      <div className="sidebar-tv-account mb-4 relative z-10">
        <AccountMenu placement="sidebar" />
      </div>
    </aside>
  );
}
