'use client';

import React from 'react';
import Link from 'next/link';
import {
  MapPin,
  Leaf,
  PlugZap,
  User,
  Package,
  Compass,
  LogOut,
  ShoppingBag,
  Shield,
} from 'lucide-react';
import type { NotificationItem, UserProfile } from '@/types/twiggy';
import { NotificationCenter } from './NotificationCenter';

interface HeaderProps {
  user: UserProfile;
  cartCount: number;
  notifications: NotificationItem[];
  onMarkNotificationsRead: () => void;
  onOpenExplore: () => void;
  onOpenProfile: () => void;
  onOpenMcp: () => void;
  onOpenMobileCart?: () => void;
  onLogout: () => void;
}

export function Header({
  user,
  cartCount,
  notifications,
  onMarkNotificationsRead,
  onOpenExplore,
  onOpenProfile,
  onOpenMcp,
  onOpenMobileCart,
  onLogout,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-20 h-16 bg-white/95 backdrop-blur-md border-b border-[#e6e6eb] px-3 sm:px-5 flex items-center justify-between gap-2">
      {/* Brand + Context */}
      <div className="flex items-center gap-3 min-w-0">
        <Link href="/" className="flex items-center gap-2.5 shrink-0">
          <div className="h-9 w-9 rounded-xl border border-[#e6e6eb] overflow-hidden bg-white shadow-xs">
            <img src="/logo.png" alt="Twiggy Genie" className="h-full w-full object-cover" />
          </div>
          <div className="hidden sm:block leading-tight">
            <div className="font-display text-base font-extrabold tracking-tight text-[#141418]">
              Twiggy <span className="text-[#FF2E43]">Genie</span>
            </div>
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[#71717e]">
              Kitchen Ledger
            </div>
          </div>
        </Link>

        <div className="hidden md:flex items-center gap-1.5 ml-2">
          <button
            type="button"
            onClick={onOpenProfile}
            className="inline-flex items-center gap-1 rounded-full bg-[#f4f4f6] hover:bg-[#eaeaf0] border border-[#e6e6eb] px-2.5 py-1 text-[11.5px] font-bold text-[#141418] transition-colors cursor-pointer"
          >
            <MapPin className="h-3.5 w-3.5 text-[#FF2E43]" />
            <span>{user.city}</span>
          </button>
          <button
            type="button"
            onClick={onOpenProfile}
            className="inline-flex items-center gap-1 rounded-full bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-2.5 py-1 text-[11.5px] font-bold text-emerald-800 transition-colors cursor-pointer"
          >
            <Leaf className="h-3 w-3" />
            <span className="uppercase">{user.diet}</span>
          </button>
          <button
            type="button"
            onClick={onOpenProfile}
            className="rounded-full bg-amber-50 border border-amber-200 px-2.5 py-1 font-mono text-[11px] font-bold text-amber-900 cursor-pointer"
          >
            ₹{user.defaultBudget} cap
          </button>
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-1.5 sm:gap-2">
        <button
          type="button"
          onClick={onOpenExplore}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#e6e6eb] bg-white hover:bg-[#f4f4f6] px-2.5 sm:px-3 py-2 text-xs font-bold text-[#141418] transition-colors cursor-pointer"
        >
          <Compass className="h-3.5 w-3.5 text-[#FF2E43]" />
          <span className="hidden sm:inline">Explore</span>
        </button>

        <Link
          href="/orders"
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#e6e6eb] bg-white hover:bg-[#f4f4f6] px-2.5 sm:px-3 py-2 text-xs font-bold text-[#141418] transition-colors"
        >
          <Package className="h-3.5 w-3.5 text-[#52525c]" />
          <span className="hidden sm:inline">Orders</span>
        </Link>

        <button
          type="button"
          onClick={onOpenMcp}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#fecdd3] bg-[#fff1f2] hover:bg-[#ffe4e6] px-2.5 sm:px-3 py-2 text-xs font-bold text-[#be123c] transition-colors cursor-pointer"
        >
          <PlugZap className="h-3.5 w-3.5" />
          <span className="hidden lg:inline">MCP</span>
        </button>

        {user.role === 'ADMIN' && (
          <Link
            href="/admin"
            className="hidden sm:inline-flex items-center gap-1 rounded-xl border border-[#e6e6eb] bg-white hover:bg-[#f4f4f6] px-2.5 py-2 text-xs font-bold text-[#141418]"
          >
            <Shield className="h-3.5 w-3.5 text-[#FF2E43]" />
            <span>Admin</span>
          </Link>
        )}

        <NotificationCenter items={notifications} onMarkAllRead={onMarkNotificationsRead} />

        {onOpenMobileCart && (
          <button
            type="button"
            onClick={onOpenMobileCart}
            className="xl:hidden relative h-9 w-9 rounded-xl bg-[#FF2E43] text-white flex items-center justify-center cursor-pointer"
            aria-label="Open cart"
          >
            <ShoppingBag className="h-4 w-4" />
            {cartCount > 0 && (
              <span className="absolute -top-1 -right-1 h-4 min-w-[16px] px-1 rounded-full bg-[#141418] text-white text-[9.5px] font-extrabold flex items-center justify-center">
                {cartCount}
              </span>
            )}
          </button>
        )}

        <button
          type="button"
          onClick={onOpenProfile}
          className="h-9 w-9 rounded-xl border border-[#e6e6eb] bg-white hover:bg-[#f4f4f6] flex items-center justify-center text-[#141418] cursor-pointer"
          aria-label="Profile preferences"
        >
          <User className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={onLogout}
          className="h-9 w-9 rounded-xl border border-[#e6e6eb] bg-white hover:bg-red-50 hover:text-red-600 flex items-center justify-center text-[#52525c] transition-colors cursor-pointer"
          aria-label="Sign out"
        >
          <LogOut className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
}
