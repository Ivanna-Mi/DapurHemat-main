import type { ReactNode } from 'react';
import type { ScreenId } from '../types';

interface AppShellProps {
  activeTab: 'beranda' | 'dapur' | 'riwayat' | 'profil';
  onNavigate: (screen: ScreenId) => void;
  userName: string;
  shoppingCount: number;
  onOpenShoppingList: () => void;
  children: ReactNode;
  contextualBack?: {
    label: string;
    title: string;
    onBack: () => void;
    rightAction?: ReactNode;
  };
}

const NAV_ITEMS: Array<{
  id: 'beranda' | 'dapur' | 'riwayat' | 'profil';
  label: string;
  icon: string;
}> = [
  { id: 'beranda', label: 'Beranda', icon: 'home' },
  { id: 'dapur', label: 'Dapur', icon: 'kitchen' },
  { id: 'riwayat', label: 'Riwayat', icon: 'receipt_long' },
  { id: 'profil', label: 'Profil', icon: 'person' },
];

export function AppShell({
  activeTab,
  onNavigate,
  userName,
  shoppingCount,
  onOpenShoppingList,
  children,
  contextualBack,
}: AppShellProps) {
  const firstName = userName.split(' ')[0] || 'Rani';

  return (
    <div className="min-h-screen bg-surface text-on-surface flex flex-col lg:flex-row overflow-x-clip">
      {/* Desktop Left Navigation Rail */}
      <aside className="hidden lg:flex lg:flex-col lg:justify-between lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen bg-surface-container border-r border-outline-variant/60 p-6 print:hidden">
        <div className="flex flex-col gap-8">
          <button
            type="button"
            onClick={() => onNavigate('beranda')}
            className="flex items-center gap-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary rounded-lg"
          >
            <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-primary-container text-primary shrink-0">
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                skillet
              </span>
            </span>
            <span className="font-headline font-bold text-lg text-primary tracking-tight whitespace-nowrap">
              DapurHemat
            </span>
          </button>

          <nav aria-label="Navigasi utama desktop" className="flex flex-col gap-1.5">
            {NAV_ITEMS.slice(0, 2).map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex items-center gap-3 px-4 min-h-11 rounded-xl font-label text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-primary-container/75 text-primary font-semibold'
                      : 'text-on-surface-variant hover:bg-surface-container-high/60 hover:text-primary'
                  }`}
                >
                  <span
                    className={`material-symbols-outlined text-[20px] ${
                      isActive ? 'material-symbols-filled' : ''
                    }`}
                    aria-hidden="true"
                  >
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => onNavigate('scan')}
              className="my-1.5 w-full inline-flex items-center justify-center gap-2 min-h-12 px-5 py-3 rounded-full bg-oranye-tomat text-on-oranye-tomat font-label font-semibold text-sm shadow-sm hover:opacity-95 active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                document_scanner
              </span>
              <span>Scan Struk</span>
            </button>

            {NAV_ITEMS.slice(2).map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex items-center gap-3 px-4 min-h-11 rounded-xl font-label text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-primary-container/75 text-primary font-semibold'
                      : 'text-on-surface-variant hover:bg-surface-container-high/60 hover:text-primary'
                  }`}
                >
                  <span
                    className={`material-symbols-outlined text-[20px] ${
                      isActive ? 'material-symbols-filled' : ''
                    }`}
                    aria-hidden="true"
                  >
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="flex flex-col gap-3 pt-4 border-t border-outline-variant/50">
          <button
            type="button"
            onClick={onOpenShoppingList}
            className="w-full flex items-center justify-between px-4 min-h-11 rounded-xl bg-secondary-container/70 text-on-secondary-container font-label text-sm font-medium hover:bg-secondary-container transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                shopping_bag
              </span>
              <span>Daftar belanja</span>
            </span>
            <span className="tabular-nums font-semibold">{shoppingCount}</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('profil')}
            className="flex items-center gap-3 px-2 py-1.5 rounded-xl hover:bg-surface-container-high/50 transition-colors text-left cursor-pointer"
          >
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-primary text-on-primary font-headline font-bold text-sm shrink-0">
              {firstName.charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0">
              <p className="font-label text-sm font-semibold text-on-surface truncate">
                {userName}
              </p>
              <p className="text-xs text-on-surface-variant truncate">Pengaturan dapur</p>
            </div>
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top App Header (Mobile + Contextual Desktop Header) */}
        {contextualBack ? (
          <header className="sticky top-0 z-20 bg-surface/95 backdrop-blur-md border-b border-outline-variant/50 px-4 sm:px-5 lg:px-8 py-3 flex items-center justify-between print:hidden">
            <button
              type="button"
              onClick={contextualBack.onBack}
              aria-label={contextualBack.label}
              className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface-container border border-outline-variant/60 text-on-surface hover:bg-primary-container transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                arrow_back
              </span>
            </button>
            <span className="font-title font-semibold text-base text-on-surface truncate px-3">
              {contextualBack.title}
            </span>
            {contextualBack.rightAction ?? (
              <button
                type="button"
                onClick={onOpenShoppingList}
                aria-label="Buka daftar belanja"
                className="relative inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface-container border border-outline-variant/60 text-primary hover:bg-primary-container transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  shopping_bag
                </span>
                {shoppingCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-oranye-tomat text-on-oranye-tomat text-[11px] font-bold flex items-center justify-center tabular-nums">
                    {shoppingCount}
                  </span>
                )}
              </button>
            )}
          </header>
        ) : (
          <header className="sticky top-0 z-20 bg-surface/95 backdrop-blur-md border-b border-outline-variant/50 px-4 sm:px-5 lg:px-8 py-3 flex items-center justify-between lg:hidden print:hidden">
            <button
              type="button"
              onClick={() => onNavigate('beranda')}
              className="flex items-center gap-2 cursor-pointer"
            >
              <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-primary-container text-primary">
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  skillet
                </span>
              </span>
              <span className="font-title font-semibold text-base text-primary whitespace-nowrap">
                DapurHemat
              </span>
            </button>

            <div className="flex items-center gap-2">
              {shoppingCount > 0 && (
                <button
                  type="button"
                  onClick={onOpenShoppingList}
                  aria-label="Buka daftar belanja"
                  className="relative inline-flex items-center justify-center w-10 h-10 rounded-full bg-surface-container border border-outline-variant/60 text-primary hover:bg-primary-container transition-colors cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[19px]" aria-hidden="true">
                    shopping_bag
                  </span>
                  <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-oranye-tomat text-on-oranye-tomat text-[11px] font-bold flex items-center justify-center tabular-nums">
                    {shoppingCount}
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onNavigate('profil')}
                aria-label={`Buka profil ${firstName}`}
                className={`inline-flex items-center justify-center w-10 h-10 rounded-full border transition-colors cursor-pointer ${
                  activeTab === 'profil'
                    ? 'bg-primary-container border-primary/30 text-primary'
                    : 'bg-surface-container border-outline-variant/60 text-primary hover:bg-primary-container'
                }`}
              >
                <span
                  className={`material-symbols-outlined text-[20px] ${
                    activeTab === 'profil' ? 'material-symbols-filled' : ''
                  }`}
                  aria-hidden="true"
                >
                  person
                </span>
              </button>
            </div>
          </header>
        )}

        {/* Scrollable Content */}
        <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-5 lg:px-8 pt-4 pb-28 lg:py-8">
          {children}
        </main>

        {/* Mobile Bottom Navigation with Prominent Center Scan Struk between Dapur & Riwayat */}
        <nav
          aria-label="Navigasi utama"
          className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-surface-container/95 backdrop-blur-md border-t border-outline-variant/60 px-1.5 pt-1 pb-[max(0.5rem,env(safe-area-inset-bottom))] grid grid-cols-5 items-end print:hidden"
        >
          {NAV_ITEMS.slice(0, 2).map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex flex-col items-center justify-center gap-0.5 py-1.5 min-h-[48px] rounded-xl transition-colors cursor-pointer ${
                  isActive
                    ? 'text-primary bg-primary-container/60'
                    : 'text-on-surface-variant hover:text-primary'
                }`}
              >
                <span
                  className={`material-symbols-outlined text-[22px] ${
                    isActive ? 'material-symbols-filled' : ''
                  }`}
                  aria-hidden="true"
                >
                  {item.icon}
                </span>
                <span className="font-label text-[11px] font-medium whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          })}

          {/* Center Prominent Scan Struk Button between Dapur and Riwayat */}
          <button
            type="button"
            onClick={() => onNavigate('scan')}
            aria-label="Scan Struk"
            className="flex flex-col items-center justify-end gap-0.5 -mt-5 pb-1 cursor-pointer group focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary rounded-2xl"
          >
            <span className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-oranye-tomat text-on-oranye-tomat shadow-md ring-4 ring-surface group-hover:opacity-95 group-active:scale-95 transition-all">
              <span className="material-symbols-outlined text-[26px]" aria-hidden="true">
                document_scanner
              </span>
            </span>
            <span className="font-label text-[11px] font-bold text-primary whitespace-nowrap">
              Scan Struk
            </span>
          </button>

          {NAV_ITEMS.slice(2).map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex flex-col items-center justify-center gap-0.5 py-1.5 min-h-[48px] rounded-xl transition-colors cursor-pointer ${
                  isActive
                    ? 'text-primary bg-primary-container/60'
                    : 'text-on-surface-variant hover:text-primary'
                }`}
              >
                <span
                  className={`material-symbols-outlined text-[22px] ${
                    isActive ? 'material-symbols-filled' : ''
                  }`}
                  aria-hidden="true"
                >
                  {item.icon}
                </span>
                <span className="font-label text-[11px] font-medium whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
