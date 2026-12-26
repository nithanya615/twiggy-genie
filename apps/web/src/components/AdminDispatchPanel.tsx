'use client';

import React from 'react';
import { ORDER_STATUS_SEQUENCE } from '@twiggy/shared';
import { FastForward, Play, Pause, Clock } from 'lucide-react';
import type { OrderDTO } from '@/types/twiggy';

interface AdminDispatchPanelProps {
  orders: OrderDTO[];
  simulatorEnabled: boolean;
  onToggleSimulator: (enabled: boolean) => void;
  onAdvanceOrder: (orderId: string, nextStatus: string) => void;
}

export function AdminDispatchPanel({
  orders,
  simulatorEnabled,
  onToggleSimulator,
  onAdvanceOrder,
}: AdminDispatchPanelProps) {
  function getNextStatus(current: string): string | null {
    const idx = ORDER_STATUS_SEQUENCE.indexOf(current as (typeof ORDER_STATUS_SEQUENCE)[number]);
    if (idx === -1 || idx >= ORDER_STATUS_SEQUENCE.length - 1) return null;
    return ORDER_STATUS_SEQUENCE[idx + 1]!;
  }

  return (
    <div className="kitchen-card overflow-hidden">
      <div className="px-4 py-3 border-b border-[#ececef] flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-sm font-extrabold text-[#141418]">
            Live Order Dispatch Queue
          </h2>
          <p className="text-[11px] text-[#71717e]">Real-time SSE stream from all 6 cities</p>
        </div>
        <button
          type="button"
          onClick={() => onToggleSimulator(!simulatorEnabled)}
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-extrabold transition-colors cursor-pointer ${
            simulatorEnabled
              ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
              : 'bg-amber-100 text-amber-900 hover:bg-amber-200'
          }`}
        >
          {simulatorEnabled ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          <span>Auto-Simulator: {simulatorEnabled ? 'ON' : 'OFF'}</span>
        </button>
      </div>

      <div className="divide-y divide-[#f1f1f4] max-h-[520px] overflow-y-auto kitchen-scroll">
        {orders.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#71717e]">No orders recorded yet.</div>
        ) : (
          orders.map((order) => {
            const next = getNextStatus(order.status);
            return (
              <div key={order.id} className="p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#141418]">
                      #{order.id.slice(-8)}
                    </span>
                    <span className="text-xs font-extrabold text-[#141418] truncate">
                      {order.restaurantName}
                    </span>
                    <span className="rounded bg-[#f4f4f6] px-1.5 py-0.5 text-[10px] font-mono text-[#52525c]">
                      {order.source}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#52525c] flex items-center gap-2">
                    <span>{order.userEmail}</span>
                    <span>·</span>
                    <span className="font-mono font-bold text-[#141418]">₹{order.totalAmount}</span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-0.5">
                      <Clock className="h-3 w-3" />
                      {order.etaMinutes}m
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${
                      order.status === 'DELIVERED'
                        ? 'bg-emerald-100 text-emerald-800'
                        : order.status === 'CANCELLED'
                          ? 'bg-red-100 text-red-700'
                          : 'bg-[#fff1f2] text-[#E11D33]'
                    }`}
                  >
                    {order.status.replace(/_/g, ' ')}
                  </span>
                  {next && (
                    <button
                      type="button"
                      onClick={() => onAdvanceOrder(order.id, next)}
                      className="inline-flex items-center gap-1 rounded-xl bg-[#141418] hover:bg-[#27272e] text-white px-2.5 py-1.5 text-[11px] font-bold cursor-pointer"
                    >
                      <FastForward className="h-3 w-3" />
                      <span>{next.replace(/_/g, ' ')}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
