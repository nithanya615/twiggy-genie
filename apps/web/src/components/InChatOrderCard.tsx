'use client';

import React from 'react';
import Link from 'next/link';
import { PackageCheck, ArrowUpRight, Clock } from 'lucide-react';
import type { OrderDTO } from '@/types/twiggy';

export function InChatOrderCard({ order }: { order: OrderDTO }) {
  const pct = Math.max(8, Math.round((order.progress || 0) * 100));

  return (
    <div className="mt-3 rounded-2xl border border-[#e6e6eb] bg-white p-3.5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="h-9 w-9 rounded-xl bg-[#fff1f2] text-[#FF2E43] flex items-center justify-center shrink-0">
            <PackageCheck className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-extrabold text-[#141418] truncate">
              {order.restaurantName}
            </div>
            <div className="font-mono text-[10.5px] text-[#71717e]">
              Order #{order.id.slice(-8)} · ₹{order.totalAmount}
            </div>
          </div>
        </div>
        <span
          className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase shrink-0 ${
            order.status === 'DELIVERED'
              ? 'bg-emerald-100 text-emerald-800'
              : order.status === 'CANCELLED'
                ? 'bg-red-100 text-red-700'
                : 'bg-[#fff1f2] text-[#E11D33]'
          }`}
        >
          {order.status.replace(/_/g, ' ')}
        </span>
      </div>

      {order.status !== 'CANCELLED' && (
        <div className="mt-3">
          <div className="h-1.5 w-full rounded-full bg-[#ededf2] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#FF2E43] transition-all duration-500"
              style={{ width: `${pct}%` }}
            />
          </div>
          <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#52525c]">
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3 w-3" />
              {order.status === 'DELIVERED'
                ? 'Delivered'
                : `Est. ${order.remainingMinutes} min remaining`}
            </span>
            <Link
              href="/orders"
              className="inline-flex items-center gap-0.5 font-bold text-[#FF2E43] hover:text-[#E11D33]"
            >
              <span>Track Live</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
