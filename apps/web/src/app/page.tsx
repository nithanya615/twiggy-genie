'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { PanelLeft, X } from 'lucide-react';
import {
  api,
  ApiError,
  clearSession,
  getApiBaseUrl,
  getStoredToken,
  getStoredUser,
  saveSession,
} from '@/lib/api';
import type {
  CartDTO,
  ChatMessageDTO,
  ChatThreadDTO,
  DishDTO,
  NotificationItem,
  OrderPreviewDTO,
  RestaurantDTO,
  ToolCallTrace,
  UserProfile,
} from '@/types/twiggy';
import { AuthScreen } from '@/components/AuthScreen';
import { Header } from '@/components/Header';
import { ChatThreadsSidebar } from '@/components/ChatThreadsSidebar';
import { ChatPanel } from '@/components/ChatPanel';
import { CartPanel } from '@/components/CartPanel';
import { ProfileModal } from '@/components/ProfileModal';
import { McpConnectModal } from '@/components/McpConnectModal';
import { ExploreDrawer } from '@/components/ExploreDrawer';
import { ExploreChatPopup } from '@/components/ExploreChatPopup';
import { PaymentGatewayModal } from '@/components/PaymentGatewayModal';

export default function HomePage() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [booted, setBooted] = useState(false);
  const [aiMode, setAiMode] = useState<string>('demo-deterministic');

  const [threads, setThreads] = useState<ChatThreadDTO[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [cart, setCart] = useState<CartDTO | null>(null);
  const [preview, setPreview] = useState<OrderPreviewDTO | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const [streaming, setStreaming] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [streamingTools, setStreamingTools] = useState<ToolCallTrace[]>([]);
  const abortRef = useRef<AbortController | null>(null);

  const [showProfile, setShowProfile] = useState(false);
  const [showMcp, setShowMcp] = useState(false);
  const [showExplore, setShowExplore] = useState(false);
  const [popupRestaurant, setPopupRestaurant] = useState<RestaurantDTO | null>(null);
  const [paymentPreview, setPaymentPreview] = useState<OrderPreviewDTO | null>(null);
  const [paymentSubmitting, setPaymentSubmitting] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);

  const [showMobileThreads, setShowMobileThreads] = useState(false);
  const [showMobileCart, setShowMobileCart] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [toast, setToast] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const notify = useCallback((kind: 'ok' | 'err', text: string) => {
    setToast({ kind, text });
    setTimeout(() => setToast((curr) => (curr?.text === text ? null : curr)), 3800);
  }, []);

  const loadWorkspace = useCallback(async () => {
    try {
      const [profileRes, chatsRes, cartRes, healthRes] = await Promise.all([
        api.getProfile(),
        api.listChats(),
        api.getCart(),
        api.health().catch(() => null),
      ]);
      setUser(profileRes.user);
      const token = getStoredToken();
      if (token) saveSession(token, profileRes.user);
      setThreads(chatsRes.threads);
      if (chatsRes.threads.length > 0) {
        setActiveThreadId((prev) => prev ?? chatsRes.threads[0]!.id);
      }
      setCart(cartRes.cart);
      if (healthRes) setAiMode(healthRes.ai.mode);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        clearSession();
        setUser(null);
      }
    }
  }, []);

  useEffect(() => {
    const storedUser = getStoredUser();
    const token = getStoredToken();
    if (storedUser && token) {
      setUser(storedUser);
      void loadWorkspace().finally(() => setBooted(true));
    } else {
      setBooted(true);
    }
  }, [loadWorkspace]);

  // Live SSE notifications for order updates
  useEffect(() => {
    if (!user) return;
    const token = getStoredToken();
    if (!token) return;

    const es = new EventSource(
      `${getApiBaseUrl()}/api/orders/stream?token=${encodeURIComponent(token)}`,
    );
    es.addEventListener('order_update', (ev) => {
      try {
        const data = JSON.parse((ev as MessageEvent).data) as {
          orderId?: string;
          status?: string;
          timestamp?: string;
        };
        const orderId = data.orderId;
        const status = data.status;
        if (orderId && status) {
          setNotifications((prev) => [
            {
              id: `${orderId}-${Date.now()}`,
              title: `Order #${orderId.slice(-8)} · ${status.replace(/_/g, ' ')}`,
              detail: 'Live update received from kitchen dispatch.',
              timestamp: data.timestamp || new Date().toISOString(),
              read: false,
              orderId,
            },
            ...prev.slice(0, 19),
          ]);
        }
      } catch {
        // ignore malformed event
      }
    });
    return () => es.close();
  }, [user]);

  const activeThread = threads.find((t) => t.id === activeThreadId) ?? null;
  const activeMessages = activeThread?.messages ?? [];

  async function refreshCart() {
    try {
      const res = await api.getCart();
      setCart(res.cart);
    } catch {
      // ignore
    }
  }

  async function handleNewThread() {
    try {
      const res = await api.createChat('New chat with Genie');
      setThreads((prev) => [res.thread, ...prev]);
      setActiveThreadId(res.thread.id);
      setShowMobileThreads(false);
    } catch {
      notify('err', 'Could not create chat thread.');
    }
  }

  async function handleRenameThread(id: string, title: string) {
    try {
      const res = await api.renameChat(id, title);
      setThreads((prev) => prev.map((t) => (t.id === id ? res.thread : t)));
    } catch {
      notify('err', 'Failed to rename thread.');
    }
  }

  async function handleDeleteThread(id: string) {
    try {
      await api.deleteChat(id);
      setThreads((prev) => {
        const next = prev.filter((t) => t.id !== id);
        if (activeThreadId === id) setActiveThreadId(next[0]?.id ?? null);
        return next;
      });
    } catch {
      notify('err', 'Failed to delete thread.');
    }
  }

  async function handleSend(text: string) {
    if (streaming) return;

    const tempUserMsg: ChatMessageDTO = {
      id: `tmp_${Date.now()}`,
      role: 'user',
      content: text,
      createdAt: new Date().toISOString(),
    };

    // Optimistically display user message
    if (activeThreadId) {
      setThreads((prev) =>
        prev.map((t) =>
          t.id === activeThreadId ? { ...t, messages: [...t.messages, tempUserMsg] } : t,
        ),
      );
    }

    setStreaming(true);
    setStreamingText('');
    setStreamingTools([]);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      await api.streamChat(
        { threadId: activeThreadId ?? undefined, message: text },
        {
          signal: controller.signal,
          onStart(tid) {
            if (!activeThreadId) {
              setActiveThreadId(tid);
              setThreads((prev) => [
                {
                  id: tid,
                  userId: user?.id ?? '',
                  title: text.slice(0, 48),
                  messages: [tempUserMsg],
                  createdAt: new Date().toISOString(),
                  updatedAt: new Date().toISOString(),
                },
                ...prev,
              ]);
            }
          },
          onToken(delta) {
            setStreamingText((prev) => prev + delta);
          },
          onTool(trace) {
            setStreamingTools((prev) => [...prev, trace]);
          },
          onDone(tid, message) {
            setThreads((prev) =>
              prev.map((t) =>
                t.id === tid
                  ? {
                      ...t,
                      title: t.messages.length <= 1 ? text.slice(0, 48) : t.title,
                      messages: [...t.messages, message],
                      updatedAt: new Date().toISOString(),
                    }
                  : t,
              ),
            );
            if (message.orderPreview) {
              setPreview(message.orderPreview);
            }
            void refreshCart();
          },
        },
      );
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        notify('err', err instanceof ApiError ? err.message : 'Chat stream failed.');
      }
    } finally {
      setStreaming(false);
      setStreamingText('');
      setStreamingTools([]);
      abortRef.current = null;
    }
  }

  async function handleAddToCart(dish: DishDTO) {
    try {
      const res = await api.addToCart(dish.id, 1);
      setCart(res.cart);
      setPreview(null);
      notify('ok', `Added ${dish.name} to basket.`);
    } catch (err) {
      notify('err', err instanceof ApiError ? err.message : 'Could not add dish.');
    }
  }

  async function handleUpdateCartQty(dishId: string, quantity: number) {
    try {
      const res = await api.updateCartItem(dishId, quantity);
      setCart(res.cart);
      setPreview(null);
    } catch (err) {
      notify('err', err instanceof ApiError ? err.message : 'Could not update basket.');
    }
  }

  async function handleClearCart() {
    try {
      const res = await api.clearCart();
      setCart(res.cart);
      setPreview(null);
      notify('ok', 'Basket cleared.');
    } catch {
      notify('err', 'Could not clear basket.');
    }
  }

  async function handlePreviewOrder() {
    setPreviewLoading(true);
    try {
      const res = await api.previewOrder();
      setPreview(res.preview);
      notify('ok', 'Genie Order Passport generated.');
    } catch (err) {
      notify('err', err instanceof ApiError ? err.message : 'Preview blocked by guardrails.');
    } finally {
      setPreviewLoading(false);
    }
  }

  async function handlePlaceOrder(paymentMethod: 'UPI' | 'CARD' | 'COD', highValueConfirmed: boolean) {
    if (!paymentPreview) return;
    setPaymentSubmitting(true);
    setPaymentError(null);
    try {
      const res = await api.placeOrder({
        confirmation_id: paymentPreview.confirmationId,
        high_value_confirmed: highValueConfirmed,
        paymentMethod,
        source: 'MANUAL',
      });
      setPaymentPreview(null);
      setPreview(null);
      await refreshCart();
      notify('ok', `Order #${res.order.id.slice(-8)} placed! Track it live in Orders.`);
    } catch (err) {
      setPaymentError(err instanceof ApiError ? err.message : 'Order placement failed.');
    } finally {
      setPaymentSubmitting(false);
    }
  }

  async function handleToggleFavorite(dishId: string) {
    try {
      const res = await api.toggleFavorite(dishId);
      setThreads((prev) =>
        prev.map((t) => ({
          ...t,
          messages: t.messages.map((m) => ({
            ...m,
            dishCards: m.dishCards?.map((d) =>
              d.id === dishId ? { ...d, isFavorite: res.isFavorite } : d,
            ),
          })),
        })),
      );
      notify('ok', res.isFavorite ? 'Saved to favorites.' : 'Removed from favorites.');
    } catch {
      notify('err', 'Could not update favorite.');
    }
  }

  if (!booted) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#fafafb]">
        <div className="h-10 w-10 rounded-2xl bg-[#FF2E43] animate-pulse" />
      </div>
    );
  }

  if (!user) {
    return (
      <AuthScreen
        onAuthenticated={(u) => {
          setUser(u);
          void loadWorkspace();
        }}
      />
    );
  }

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-[#fafafb]">
      <Header
        user={user}
        cartCount={cart?.itemCount ?? 0}
        notifications={notifications}
        onMarkNotificationsRead={() =>
          setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
        }
        onOpenExplore={() => setShowExplore(true)}
        onOpenProfile={() => setShowProfile(true)}
        onOpenMcp={() => setShowMcp(true)}
        onOpenMobileCart={() => setShowMobileCart(true)}
        onLogout={() => {
          clearSession();
          setUser(null);
          setThreads([]);
          setCart(null);
          setPreview(null);
        }}
      />

      {/* Mobile thread button */}
      <div className="lg:hidden px-3 py-1.5 bg-white border-b border-[#ececef] flex items-center justify-between">
        <button
          type="button"
          onClick={() => setShowMobileThreads(true)}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#141418] cursor-pointer"
        >
          <PanelLeft className="h-4 w-4 text-[#FF2E43]" />
          <span>Chats ({threads.length})</span>
        </button>
        <span className="text-[11px] font-semibold text-[#52525c]">
          {user.city} · {user.diet.toUpperCase()}
        </span>
      </div>

      {/* Main 3-column workspace */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        <div className="hidden lg:block w-64 shrink-0 h-full">
          <ChatThreadsSidebar
            threads={threads}
            activeThreadId={activeThreadId}
            onSelect={setActiveThreadId}
            onCreate={() => void handleNewThread()}
            onRename={(id, title) => void handleRenameThread(id, title)}
            onDelete={(id) => void handleDeleteThread(id)}
          />
        </div>

        <main className="flex-1 min-w-0 h-full">
          <ChatPanel
            user={user}
            messages={activeMessages}
            streaming={streaming}
            streamingText={streamingText}
            streamingTools={streamingTools}
            aiMode={aiMode}
            onSend={(t) => void handleSend(t)}
            onStop={() => abortRef.current?.abort()}
            onAddToCart={(d) => void handleAddToCart(d)}
            onToggleFavorite={(id) => void handleToggleFavorite(id)}
            onConfirmPreview={(p) => {
              setPaymentError(null);
              setPaymentPreview(p);
            }}
          />
        </main>

        <div className="hidden xl:block w-80 shrink-0 h-full">
          <CartPanel
            cart={cart}
            preview={preview}
            previewLoading={previewLoading}
            onUpdateQty={(id, qty) => void handleUpdateCartQty(id, qty)}
            onClear={() => void handleClearCart()}
            onPreview={() => void handlePreviewOrder()}
            onOpenPayment={(p) => {
              setPaymentError(null);
              setPaymentPreview(p);
            }}
          />
        </div>
      </div>

      {/* Mobile drawers */}
      {showMobileThreads && (
        <div className="fixed inset-0 z-40 lg:hidden flex bg-black/40">
          <div className="w-72 h-full bg-white shadow-2xl flex flex-col">
            <div className="px-3 py-2 border-b border-[#ececef] flex justify-between items-center">
              <span className="text-xs font-extrabold">Chats</span>
              <button type="button" onClick={() => setShowMobileThreads(false)} className="p-1">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 min-h-0">
              <ChatThreadsSidebar
                threads={threads}
                activeThreadId={activeThreadId}
                onSelect={(id) => {
                  setActiveThreadId(id);
                  setShowMobileThreads(false);
                }}
                onCreate={() => void handleNewThread()}
                onRename={(id, title) => void handleRenameThread(id, title)}
                onDelete={(id) => void handleDeleteThread(id)}
              />
            </div>
          </div>
          <div className="flex-1" onClick={() => setShowMobileThreads(false)} />
        </div>
      )}

      {showMobileCart && (
        <div className="fixed inset-0 z-40 xl:hidden flex justify-end bg-black/40">
          <div className="flex-1" onClick={() => setShowMobileCart(false)} />
          <div className="w-80 max-w-[92vw] h-full bg-white shadow-2xl flex flex-col">
            <div className="px-3 py-2 border-b border-[#ececef] flex justify-between items-center">
              <span className="text-xs font-extrabold">Basket</span>
              <button type="button" onClick={() => setShowMobileCart(false)} className="p-1">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 min-h-0">
              <CartPanel
                cart={cart}
                preview={preview}
                previewLoading={previewLoading}
                onUpdateQty={(id, qty) => void handleUpdateCartQty(id, qty)}
                onClear={() => void handleClearCart()}
                onPreview={() => void handlePreviewOrder()}
                onOpenPayment={(p) => {
                  setPaymentError(null);
                  setPaymentPreview(p);
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Modals & Drawers */}
      {showProfile && (
        <ProfileModal
          user={user}
          onClose={() => setShowProfile(false)}
          onSaved={(u) => {
            setUser(u);
            const t = getStoredToken();
            if (t) saveSession(t, u);
            setPreview(null);
            notify('ok', 'Dining & safety guardrails updated.');
          }}
        />
      )}

      {showMcp && <McpConnectModal onClose={() => setShowMcp(false)} />}

      {showExplore && (
        <ExploreDrawer
          user={user}
          onClose={() => setShowExplore(false)}
          onAddToCart={(d) => void handleAddToCart(d)}
          onToggleFavorite={(id) => void handleToggleFavorite(id)}
          onAskGenieAboutRestaurant={(r) => setPopupRestaurant(r)}
        />
      )}

      {popupRestaurant && (
        <ExploreChatPopup
          restaurant={popupRestaurant}
          onClose={() => setPopupRestaurant(null)}
        />
      )}

      {paymentPreview && (
        <PaymentGatewayModal
          preview={paymentPreview}
          submitting={paymentSubmitting}
          error={paymentError}
          onClose={() => setPaymentPreview(null)}
          onConfirm={(m, hv) => void handlePlaceOrder(m, hv)}
        />
      )}

      {/* Toast */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-4 left-1/2 -translate-x-1/2 z-50 rounded-full px-4 py-2 text-xs font-bold shadow-xl ${
            toast.kind === 'ok'
              ? 'bg-[#141418] text-white'
              : 'bg-red-600 text-white'
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}
