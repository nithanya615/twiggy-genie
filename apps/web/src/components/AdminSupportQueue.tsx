'use client';

import React, { useState } from 'react';
import { LifeBuoy, Send } from 'lucide-react';
import type { SupportTicketDTO } from '@/types/twiggy';

interface AdminSupportQueueProps {
  tickets: SupportTicketDTO[];
  onRespond: (ticketId: string, status: 'IN_PROGRESS' | 'RESOLVED', response: string) => void;
}

export function AdminSupportQueue({ tickets, onRespond }: AdminSupportQueueProps) {
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  return (
    <div className="kitchen-card overflow-hidden">
      <div className="px-4 py-3 border-b border-[#ececef] flex items-center gap-2">
        <LifeBuoy className="h-4 w-4 text-[#FF2E43]" />
        <h2 className="font-display text-sm font-extrabold text-[#141418]">
          Customer Support Queue ({tickets.length})
        </h2>
      </div>
      <div className="divide-y divide-[#f1f1f4] max-h-80 overflow-y-auto kitchen-scroll">
        {tickets.length === 0 ? (
          <div className="p-6 text-center text-xs text-[#71717e]">No open support tickets.</div>
        ) : (
          tickets.map((t) => (
            <div key={t.id} className="p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-bold text-[#141418]">
                  Order #{t.orderId.slice(-8)} · {t.userEmail || t.userId}
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                    t.status === 'RESOLVED'
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-amber-100 text-amber-900'
                  }`}
                >
                  {t.status}
                </span>
              </div>
              <p className="text-xs text-[#3f3f46]">{t.message}</p>
              {t.adminResponse && (
                <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1.5 text-[11px] text-emerald-900">
                  <strong>Reply:</strong> {t.adminResponse}
                </div>
              )}
              {t.status !== 'RESOLVED' && (
                <div className="flex gap-1.5">
                  <input
                    value={drafts[t.id] ?? ''}
                    onChange={(e) => setDrafts((p) => ({ ...p, [t.id]: e.target.value }))}
                    placeholder="Write dispatch reply…"
                    className="flex-1 rounded-lg border border-[#d4d4dc] px-2.5 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const text = (drafts[t.id] || '').trim();
                      if (!text) return;
                      onRespond(t.id, 'RESOLVED', text);
                      setDrafts((p) => ({ ...p, [t.id]: '' }));
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#FF2E43] text-white px-3 py-1.5 text-xs font-bold cursor-pointer"
                  >
                    <Send className="h-3 w-3" />
                    <span>Resolve</span>
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
