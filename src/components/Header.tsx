import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import type { User } from 'firebase/auth';

export type AppView = 'catalog' | 'servers' | 'track' | 'history' | 'topup' | 'admin';

interface HeaderProps {
  activeView: AppView;
  user: User | null;
  isAdmin: boolean;
  authLoading: boolean;
  onNavigate: (view: AppView) => void;
  onSignIn: () => void;
  onOpenAccount: () => void;
}

const BASE_NAV_ITEMS: { id: Exclude<AppView, 'topup'>; label: string }[] = [
  { id: 'catalog', label: 'Catalog' },
  { id: 'servers', label: 'Servers' },
  { id: 'track', label: 'Track Order' },
  { id: 'history', label: 'History' },
];

export function Header({
  activeView,
  user,
  isAdmin,
  authLoading,
  onNavigate,
  onSignIn,
  onOpenAccount,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems = isAdmin
    ? [...BASE_NAV_ITEMS, { id: 'admin' as const, label: 'Admin' }]
    : BASE_NAV_ITEMS;

  const firstName = user?.displayName?.trim().split(/\s+/)[0] || 'Account';

  const handleNavClick = (view: AppView) => {
    setMobileMenuOpen(false);
    onNavigate(view);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#0B0D12]/95 backdrop-blur-md border-b border-[#202532]">
      <div className="max-w-[1200px] mx-auto px-5 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => handleNavClick('catalog')}
          className="font-display text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C] rounded-sm"
        >
          KhelPay
        </button>

        {/* Zone 2: 4–5 clean single-line text nav links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium"
        >
          {navItems.map((item) => {
            const isActive =
              activeView === item.id || (activeView === 'topup' && item.id === 'catalog');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`relative py-1 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C] rounded-sm ${
                  isActive ? 'text-white' : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 right-0 -bottom-[21px] h-[2px] bg-[#EA580C]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            disabled={authLoading}
            onClick={() => {
              setMobileMenuOpen(false);
              if (user) {
                onOpenAccount();
              } else {
                onSignIn();
              }
            }}
            className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 min-h-[40px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B0D12] ${
              user
                ? 'bg-[#181C26] hover:bg-[#222836] text-white border border-[#2C3346]'
                : 'bg-[#EA580C] hover:bg-[#F97316] text-white'
            } disabled:opacity-60`}
          >
            {authLoading ? 'Loading' : user ? firstName : 'Sign In'}
          </button>

          <button
            type="button"
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="md:hidden p-2 text-[#94A3B8] hover:text-white min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Compact mobile navigation drawer */}
      {mobileMenuOpen && (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden border-t border-[#202532] bg-[#0F1219] px-5 py-3 flex flex-col gap-1"
        >
          {navItems.map((item) => {
            const isActive =
              activeView === item.id || (activeView === 'topup' && item.id === 'catalog');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`w-full text-left px-3 py-3 text-sm font-medium rounded-lg min-h-[44px] transition-colors ${
                  isActive ? 'text-white bg-[#1A1F2B]' : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      )}
    </header>
  );
}
