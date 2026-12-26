'use client';

import React, { useState } from 'react';
import { Bell, Check } from 'lucide-react';
import type { NotificationItem } from '@/types/twiggy';

interface NotificationCenterProps {
  items: NotificationItem[];
  onMarkAllRead: () => void;
}

export function NotificationCenter({ items, onMarkAllRead }: NotificationCenterProps) {
  const [open, setOpen] = useState(false);
  const unread = items.filter((i) => !i.read).length;

  return (
    <div className="relative">
      <button
        type="button"
        aria-label="Notifications"
        onClick={() => setOpen((v) => !v)}
        className="relative h-9 w-9 rounded-xl border border-[#e6e6eb] bg-white hover:bg-[#f4f4f6] flex items-center justify-center text-[#141418] transition-colors cursor-pointer"
      >
        <Bell className="h-4 w-4" />
        {unread > 0 && (
          <span className="absolute -top-1 -right-1 h-4 min-w-[16px] px-1 rounded-full bg-[#FF2E43] text-white text-[9.5px] font-extrabold flex items-center justify-center">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div className="absolute right-0 mt-2 z-40 w-80 rounded-2xl border border-[#e6e6eb] bg-white shadow-xl overflow-hidden">
            <div className="px-3.5 py-2.5 border-b border-[#ececef] flex items-center justify-between">
              <span className="text-xs font-extrabold text-[#141418]">Live Order Updates</span>
              {unread > 0 && (
                <button
                  type="button"
                  onClick={onMarkAllRead}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-[#FF2E43] cursor-pointer"
                >
                  <Check className="h-3 w-3" />
                  Mark read
                </button>
              )}
            </div>
            <div className="max-h-72 overflow-y-auto divide-y divide-[#f1f1f4]">
              {items.length === 0 ? (
                <div className="p-4 text-center text-xs text-[#71717e]">
                  No live order events yet. Updates stream here automatically via SSE.
                </div>
              ) : (
                items.slice(0, 10).map((n) => (
                  <div
                    key={n.id}
                    className={`px-3.5 py-2.5 text-xs ${n.read ? 'bg-white' : 'bg-[#fff8f8]'}`}
                  >
                    <div className="font-bold text-[#141418]">{n.title}</div>
                    <div className="text-[11px] text-[#52525c] mt-0.5">{n.detail}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
