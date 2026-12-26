'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Clock,
  XCircle,
  MessageSquareHeart,
  CheckCircle2,
  Loader2,
  Package,
} from 'lucide-react';
import { api, ApiError, getApiBaseUrl, getStoredToken } from '@/lib/api';
import type { OrderDTO } from '@/types/twiggy';

type FilterTab = 'All' | 'Active' | 'Delivered' | 'Cancelled';

export function OrdersView() {
  const [orders, setOrders] = useState<OrderDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<FilterTab>('All');
  const [helpOrderId, setHelpOrderId] = useState<string | null>(null);
  const [helpText, setHelpText] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadOrders = useCallback(async () => {
    try {
      const res = await api.listOrders();
      setOrders(res.orders);
    } catch {
      // handled gracefully
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOrders();
    const token = getStoredToken();
    if (!token) return;

    const es = new EventSource(
      `${getApiBaseUrl()}/api/orders/stream?token=${encodeURIComponent(token)}`,
    );
    es.addEventListener('order_update', () => {
      void loadOrders();
    });
    const poll = setInterval(() => void loadOrders(), 20_000);
    return () => {
      es.close();
      clearInterval(poll);
    };
  }, [loadOrders]);

  const filtered = orders.filter((o) => {
    if (filter === 'All') return true;
    if (filter === 'Delivered') return o.status === 'DELIVERED';
    if (filter === 'Cancelled') return o.status === 'CANCELLED';
    return !['DELIVERED', 'CANCELLED'].includes(o.status);
  });

  async function handleCancel(id: string) {
    try {
      await api.cancelOrder(id, 'Cancelled from Orders tracking screen');
      setFeedback('Order cancelled successfully.');
      void loadOrders();
    } catch (err) {
      setFeedback(err instanceof ApiError ? err.message : 'Unable to cancel order.');
    }
  }

  async function handleSubmitHelp(e: React.FormEvent) {
    e.preventDefault();
    if (!helpOrderId || !helpText.trim()) return;
    try {
      await api.submitHelp(helpOrderId, helpText.trim());
      setHelpOrderId(null);
      setHelpText('');
      setFeedback('Support ticket submitted to Dispatch.');
      void loadOrders();
    } catch (err) {
      setFeedback(err instanceof ApiError ? err.message : 'Could not submit ticket.');
    }
  }

  return (
    <div className="min-h-screen bg-[#fafafb]">
      <header className="h-16 bg-white border-b border-[#e6e6eb] px-4 sm:px-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="h-9 w-9 rounded-xl border border-[#e6e6eb] hover:bg-[#f4f4f6] flex items-center justify-center"
            aria-label="Back to Genie"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="font-display text-lg font-extrabold text-[#141418]">Your Orders</h1>
            <p className="text-[11px] text-[#71717e]">Live SSE status updates &amp; event ledger</p>
          </div>
        </div>
        <div className="flex gap-1.5 bg-[#f1f1f5] p-1 rounded-xl">
          {(['All', 'Active', 'Delivered', 'Cancelled'] as FilterTab[]).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                filter === tab ? 'bg-white text-[#141418] shadow-xs' : 'text-[#52525c]'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </header>

      <main className="max-w-4xl mx-auto p-4 sm:p-6 space-y-4">
        {feedback && (
          <div className="rounded-xl bg-[#141418] text-white px-4 py-2.5 text-xs font-bold flex items-center justify-between">
            <span>{feedback}</span>
            <button type="button" onClick={() => setFeedback(null)} className="opacity-70 hover:opacity-100 cursor-pointer">
              Dismiss
            </button>
          </div>
        )}

        {loading ? (
          <div className="py-16 flex justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-[#FF2E43]" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="kitchen-card p-10 text-center">
            <Package className="h-8 w-8 text-[#a1a1aa] mx-auto mb-2" />
            <div className="text-sm font-bold text-[#141418]">No orders in this view</div>
            <p className="text-xs text-[#71717e] mt-1">
              Ask Twiggy Genie for dinner to see live order progress here.
            </p>
            <Link
              href="/"
              className="mt-4 inline-flex rounded-xl bg-[#FF2E43] text-white px-4 py-2 text-xs font-extrabold"
            >
              Back to Genie
            </Link>
          </div>
        ) : (
          filtered.map((order) => (
            <div key={order.id} className="kitchen-card p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="font-display text-base font-extrabold text-[#141418]">
                      {order.restaurantName}
                    </h2>
                    <span className="font-mono text-[10.5px] bg-[#f4f4f6] px-2 py-0.5 rounded text-[#52525c]">
                      {order.source}
                    </span>
                  </div>
                  <div className="font-mono text-[11px] text-[#71717e] mt-0.5">
                    #{order.id.slice(-8)} · {order.paymentMethod} ({order.paymentStatus}) · ₹{order.totalAmount}
                  </div>
                </div>

                <span
                  className={`rounded-full px-3 py-1 text-[11px] font-extrabold uppercase ${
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
                <div>
                  <div className="h-2 rounded-full bg-[#ececef] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#FF2E43] transition-all duration-500"
                      style={{ width: `${Math.max(8, Math.round(order.progress * 100))}%` }}
                    />
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#52525c]">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {order.status === 'DELIVERED'
                        ? 'Delivered'
                        : `Est. ${order.remainingMinutes} min remaining (total ETA ${order.etaMinutes}m)`}
                    </span>
                    <span className="font-mono">{Math.round(order.progress * 100)}%</span>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap gap-1.5">
                {order.items.map((item) => (
                  <span
                    key={item.dishId}
                    className="rounded-lg bg-[#fafafb] border border-[#e6e6eb] px-2.5 py-1 text-xs text-[#27272e]"
                  >
                    <strong>{item.quantity}×</strong> {item.name} · ₹{item.lineTotal}
                  </span>
                ))}
              </div>

              {/* Event timeline */}
              {order.events.length > 0 && (
                <div className="border-t border-[#ececef] pt-3 space-y-1.5">
                  <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#71717e]">
                    Lifecycle Ledger
                  </div>
                  <div className="space-y-1">
                    {order.events.map((ev) => (
                      <div key={ev.id} className="flex items-center justify-between text-[11.5px] gap-2">
                        <div className="flex items-center gap-1.5 text-[#27272e]">
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                          <span>
                            <strong className="font-mono text-[10.5px]">{ev.status}</strong> — {ev.message}
                          </span>
                        </div>
                        <span className="font-mono text-[10px] text-[#71717e] shrink-0">
                          {new Date(ev.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="pt-1 flex flex-wrap gap-2">
                {order.canCancel && (
                  <button
                    type="button"
                    onClick={() => void handleCancel(order.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 px-3 py-1.5 text-xs font-bold text-red-700 cursor-pointer"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    <span>Cancel Order</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setHelpOrderId(order.id)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#d4d4dc] bg-white hover:bg-[#f4f4f6] px-3 py-1.5 text-xs font-bold text-[#141418] cursor-pointer"
                >
                  <MessageSquareHeart className="h-3.5 w-3.5 text-[#FF2E43]" />
                  <span>Need Help</span>
                </button>
              </div>
            </div>
          ))
        )}
      </main>

      {helpOrderId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <form onSubmit={handleSubmitHelp} className="w-full max-w-md rounded-2xl bg-white p-5 space-y-3 shadow-2xl">
            <h3 className="font-display text-base font-extrabold">Contact Kitchen Dispatch</h3>
            <textarea
              required
              minLength={5}
              rows={3}
              value={helpText}
              onChange={(e) => setHelpText(e.target.value)}
              placeholder="Describe your issue (missing cutlery, delivery instruction, delay)…"
              className="w-full rounded-xl border border-[#d4d4dc] p-3 text-xs focus:outline-none focus:border-[#FF2E43]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setHelpOrderId(null)}
                className="rounded-xl border border-[#d4d4dc] px-3 py-1.5 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#FF2E43] text-white px-4 py-1.5 text-xs font-extrabold cursor-pointer"
              >
                Send Ticket
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
