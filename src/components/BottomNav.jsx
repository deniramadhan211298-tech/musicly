import React from 'react';
import { Clock, Home, Library, Search } from 'lucide-react';

const NAV_ITEMS = [
  { id: 'home', label: 'Beranda', icon: Home },
  { id: 'search', label: 'Cari', icon: Search },
  { id: 'library', label: 'Pustaka', icon: Library },
  { id: 'history', label: 'Riwayat', icon: Clock },
];

export function BottomNav({ activeTab, onNavigate }) {
  return (
    <nav
      aria-label="Navigasi Utama"
      className="glass-player pb-safe fixed inset-x-0 bottom-0 z-40 md:hidden"
    >
      <div className="grid h-16 grid-cols-4 items-center px-2">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`flex min-h-[44px] flex-col items-center justify-center gap-1 rounded-xl transition active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                active ? 'text-accent' : 'text-ink-muted'
              }`}
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
              <span className="text-[11px] font-medium">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
