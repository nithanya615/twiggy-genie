'use client';

import React, { useState } from 'react';
import {
  X,
  ShieldCheck,
  Smartphone,
  CreditCard,
  Banknote,
  AlertTriangle,
  Loader2,
} from 'lucide-react';
import type { OrderPreviewDTO } from '@/types/twiggy';

interface PaymentGatewayModalProps {
  preview: OrderPreviewDTO;
  submitting: boolean;
  error: string | null;
  onClose: () => void;
  onConfirm: (paymentMethod: 'UPI' | 'CARD' | 'COD', highValueConfirmed: boolean) => void;
}

export function PaymentGatewayModal({
  preview,
  submitting,
  error,
  onClose,
  onConfirm,
}: PaymentGatewayModalProps) {
  const [method, setMethod] = useState<'UPI' | 'CARD' | 'COD'>('UPI');
  const [highValueAck, setHighValueAck] = useState(false);

  const blockedByHighValue = preview.requiresHighValueConfirm && !highValueAck;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md rounded-3xl bg-white shadow-2xl border border-[#e6e6eb] overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-[#ececef] flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-extrabold text-[#141418]">
              Simulated Checkout
            </h2>
            <p className="text-[11px] text-[#71717e]">
              No real money is charged — sandboxed payment flow
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-8 w-8 rounded-full hover:bg-[#f4f4f6] flex items-center justify-center cursor-pointer"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="rounded-2xl bg-[#fafafb] border border-[#e6e6eb] p-3.5 flex items-center justify-between">
            <div>
              <div className="text-xs font-extrabold text-[#141418]">{preview.restaurantName}</div>
              <div className="text-[11px] text-[#52525c]">
                {preview.items.reduce((s, i) => s + i.quantity, 0)} item(s) · Est. {preview.etaMinutes} min
              </div>
            </div>
            <div className="text-right">
              <div className="font-mono text-lg font-extrabold text-[#141418]">
                ₹{preview.totalAmount}
              </div>
              <div className="text-[10px] text-emerald-700 font-bold">Passport verified</div>
            </div>
          </div>

          {preview.requiresHighValueConfirm && (
            <label className="flex items-start gap-2.5 rounded-2xl border border-amber-300 bg-amber-50 p-3.5 cursor-pointer">
              <input
                type="checkbox"
                checked={highValueAck}
                onChange={(e) => setHighValueAck(e.target.checked)}
                className="mt-1 h-4 w-4 accent-[#FF2E43]"
              />
              <div className="text-xs text-amber-950">
                <div className="font-extrabold flex items-center gap-1.5">
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                  <span>High-Value Order Confirmation (&gt; ₹2,000)</span>
                </div>
                <p className="mt-0.5 text-[11px] opacity-90">
                  I explicitly confirm placing this ₹{preview.totalAmount} order.
                </p>
              </div>
            </label>
          )}

          <div className="space-y-2">
            <div className="text-xs font-bold text-[#3f3f46]">Select Simulated Method</div>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'UPI' as const, label: 'UPI', icon: Smartphone },
                { id: 'CARD' as const, label: 'Card', icon: CreditCard },
                { id: 'COD' as const, label: 'Cash', icon: Banknote },
              ].map((opt) => {
                const Icon = opt.icon;
                const active = method === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setMethod(opt.id)}
                    className={`rounded-xl border p-3 flex flex-col items-center gap-1 text-xs font-bold transition-all cursor-pointer ${
                      active
                        ? 'border-[#FF2E43] bg-[#fff1f2] text-[#E11D33]'
                        : 'border-[#e6e6eb] bg-white text-[#52525c] hover:bg-[#f4f4f6]'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700 font-medium">
              {error}
            </div>
          )}

          <button
            type="button"
            disabled={submitting || blockedByHighValue}
            onClick={() => onConfirm(method, highValueAck)}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#FF2E43] hover:bg-[#E11D33] disabled:bg-[#d4d4dc] disabled:cursor-not-allowed px-4 py-3 text-sm font-extrabold text-white shadow-lg shadow-[#FF2E43]/25 transition-colors cursor-pointer"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                <ShieldCheck className="h-4 w-4" />
                <span>Authorize &amp; Place Order</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
