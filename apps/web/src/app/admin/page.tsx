'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Shield, LogOut } from 'lucide-react';
import { api, clearSession, getApiBaseUrl, getStoredToken, getStoredUser } from '@/lib/api';
import type { AdminMetrics, OrderDTO, SupportTicketDTO, UserProfile } from '@/types/twiggy';
import { AuthScreen } from '@/components/AuthScreen';
import { AdminDispatchPanel } from '@/components/AdminDispatchPanel';
import { AdminSupportQueue } from '@/components/AdminSupportQueue';
import { AdminGenieChat } from '@/components/AdminGenieChat';

export default function AdminPage() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [checked, setChecked] = useState(false);
  const [orders, setOrders] = useState<OrderDTO[]>([]);
  const [metrics, setMetrics] = useState<AdminMetrics | null>(null);
  const [tickets, setTickets] = useState<SupportTicketDTO[]>([]);
  const [simulatorEnabled, setSimulatorEnabled] = useState(true);

  const loadAll = useCallback(async () => {
    try {
      const [ordRes, supRes, setRes] = await Promise.all([
        api.adminListOrders(),
        api.adminListSupport(),
        api.adminGetSettings(),
      ]);
      setOrders(ordRes.orders);
      setMetrics(ordRes.metrics);
      setTickets(supRes.tickets);
      setSimulatorEnabled(setRes.simulatorEnabled);
    } catch {
      // handled gracefully
    }
  }, []);

  useEffect(() => {
    const u = getStoredUser();
    const t = getStoredToken();
    if (u && t && u.role === 'ADMIN') {
      setUser(u);
      void loadAll();
    }
    setChecked(true);
  }, [loadAll]);

  useEffect(() => {
    if (!user || user.role !== 'ADMIN') return;
    const token = getStoredToken();
    if (!token) return;

    const es = new EventSource(
      `${getApiBaseUrl()}/api/admin/orders/stream?token=${encodeURIComponent(token)}`,
    );
    es.addEventListener('order_update', () => void loadAll());
    es.addEventListener('simulator_toggle', (ev) => {
      try {
        const d = JSON.parse((ev as MessageEvent).data) as { simulatorEnabled?: boolean };
        if (typeof d.simulatorEnabled === 'boolean') setSimulatorEnabled(d.simulatorEnabled);
      } catch {
        // ignore
      }
    });
    return () => es.close();
  }, [user, loadAll]);

  if (!checked) return null;
  if (!user || user.role !== 'ADMIN') {
    return (
      <AuthScreen
        mode="admin"
        onAuthenticated={(u) => {
          setUser(u);
          void loadAll();
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#fafafb]">
      <header className="h-16 bg-white border-b border-[#e6e6eb] px-4 sm:px-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="h-9 w-9 rounded-xl border border-[#e6e6eb] hover:bg-[#f4f4f6] flex items-center justify-center"
            aria-label="Back to workspace"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-[#FF2E43]" />
            <div>
              <h1 className="font-display text-lg font-extrabold text-[#141418]">
                Dispatch Console
              </h1>
              <p className="text-[11px] text-[#71717e]">{user.email}</p>
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            clearSession();
            setUser(null);
          }}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#e6e6eb] px-3 py-2 text-xs font-bold text-[#52525c] hover:text-red-600 cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Sign Out</span>
        </button>
      </header>

      <main className="max-w-7xl mx-auto p-4 sm:p-6 space-y-5">
        {metrics && (
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            {[
              { label: 'Active Orders', value: metrics.activeOrders },
              { label: 'Total Orders', value: metrics.totalOrders },
              { label: 'Gross Revenue', value: `₹${metrics.totalRevenue}` },
              { label: 'Kitchens', value: metrics.restaurants },
              { label: 'Catalog Dishes', value: metrics.dishes },
            ].map((stat) => (
              <div key={stat.label} className="kitchen-card p-3.5">
                <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#71717e]">
                  {stat.label}
                </div>
                <div className="mt-1 font-display text-xl font-extrabold text-[#141418]">
                  {stat.value}
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="grid lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7">
            <AdminDispatchPanel
              orders={orders}
              simulatorEnabled={simulatorEnabled}
              onToggleSimulator={(enabled) => {
                void api.adminSetSettings(enabled).then((r) => setSimulatorEnabled(r.simulatorEnabled));
              }}
              onAdvanceOrder={(id, next) => {
                void api.adminAdvanceOrder(id, next).then(() => loadAll());
              }}
            />
          </div>
          <div className="lg:col-span-5 space-y-5">
            <AdminSupportQueue
              tickets={tickets}
              onRespond={(id, status, reply) => {
                void api.adminUpdateSupport(id, status, reply).then(() => loadAll());
              }}
            />
            <AdminGenieChat />
          </div>
        </div>
      </main>
    </div>
  );
}
