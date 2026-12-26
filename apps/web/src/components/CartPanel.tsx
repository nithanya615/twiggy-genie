'use client';

import React from 'react';
import {
  ShoppingBag,
  Plus,
  Minus,
  Trash2,
  ShieldCheck,
  Clock,
  Loader2,
} from 'lucide-react';
import type { CartDTO, OrderPreviewDTO } from '@/types/twiggy';
import { OrderPassportPanel } from './OrderPassportPanel';

interface CartPanelProps {
  cart: CartDTO | null;
  preview: OrderPreviewDTO | null;
  previewLoading: boolean;
  onUpdateQty: (dishId: string, quantity: number) => void;
  onClear: () => void;
  onPreview: () => void;
  onOpenPayment: (preview: OrderPreviewDTO) => void;
}

export function CartPanel({
  cart,
  preview,
  previewLoading,
  onUpdateQty,
  onClear,
  onPreview,
  onOpenPayment,
}: CartPanelProps) {
  const isEmpty = !cart || cart.items.length === 0;

  return (
    <aside className="flex flex-col h-full bg-white border-l border-[#e6e6eb]">
      <div className="px-4 py-3.5 border-b border-[#ececef] flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ShoppingBag className="h-4 w-4 text-[#FF2E43]" />
          <h2 className="font-display text-sm font-extrabold text-[#141418]">Your Basket</h2>
          {!isEmpty && (
            <span className="rounded-full bg-[#fff1f2] text-[#E11D33] px-2 py-0.5 font-mono text-[10px] font-bold">
              {cart.itemCount}
            </span>
          )}
        </div>
        {!isEmpty && (
          <button
            type="button"
            onClick={onClear}
            className="inline-flex items-center gap-1 text-[11px] font-bold text-[#71717e] hover:text-red-600 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Clear</span>
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto kitchen-scroll p-4 space-y-4">
        {isEmpty ? (
          <div className="h-full flex flex-col items-center justify-center text-center py-10">
            <div className="h-14 w-14 rounded-2xl bg-[#f4f4f6] flex items-center justify-center text-[#71717e] mb-3">
              <ShoppingBag className="h-6 w-6" />
            </div>
            <div className="text-sm font-bold text-[#141418]">Basket is empty</div>
            <p className="mt-1 text-xs text-[#71717e] max-w-[200px]">
              Ask Genie for a meal or browse kitchens in Explore to add verified dishes.
            </p>
          </div>
        ) : (
          <>
            {cart.restaurant && (
              <div className="rounded-2xl border border-[#e6e6eb] bg-[#fafafb] p-3">
                <div className="text-xs font-extrabold text-[#141418]">
                  {cart.restaurant.name}
                </div>
                <div className="mt-1 flex items-center gap-2 text-[11px] text-[#52525c]">
                  <span>{cart.restaurant.cuisine}</span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1 font-semibold text-[#141418]">
                    <Clock className="h-3 w-3 text-[#FF2E43]" />
                    {cart.etaMinutes} min
                  </span>
                </div>
              </div>
            )}

            <div className="space-y-2.5">
              {cart.items.map((item) => (
                <div
                  key={item.dishId}
                  className="rounded-xl border border-[#ececef] p-2.5 flex items-center gap-2.5"
                >
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-bold text-[#141418] truncate">{item.name}</div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-[10.5px] text-[#71717e]">
                      <span className="font-mono font-semibold text-[#141418]">
                        ₹{item.lineTotal}
                      </span>
                      {item.jainFriendly && (
                        <span className="rounded bg-emerald-50 text-emerald-700 px-1 py-0.5 text-[9px] font-bold">
                          Jain
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 rounded-lg border border-[#d4d4dc] bg-[#fafafb] p-0.5">
                    <button
                      type="button"
                      onClick={() => onUpdateQty(item.dishId, item.quantity - 1)}
                      className="h-6 w-6 rounded-md hover:bg-white flex items-center justify-center text-[#141418] cursor-pointer"
                      aria-label="Decrease quantity"
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <span className="w-5 text-center font-mono text-xs font-bold">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => onUpdateQty(item.dishId, item.quantity + 1)}
                      className="h-6 w-6 rounded-md hover:bg-white flex items-center justify-center text-[#141418] cursor-pointer"
                      aria-label="Increase quantity"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Pricing Breakdown */}
            <div className="rounded-2xl border border-[#e6e6eb] bg-[#fafafb] p-3 space-y-1.5 text-xs">
              <div className="flex justify-between text-[#52525c]">
                <span>Subtotal</span>
                <span className="font-mono font-semibold text-[#141418]">₹{cart.subtotal}</span>
              </div>
              <div className="flex justify-between text-[#52525c]">
                <span>Delivery Fee</span>
                <span className="font-mono">
                  {cart.deliveryFee === 0 ? (
                    <span className="text-emerald-700 font-bold">FREE</span>
                  ) : (
                    `₹${cart.deliveryFee}`
                  )}
                </span>
              </div>
              <div className="flex justify-between text-[#52525c]">
                <span>GST (5%)</span>
                <span className="font-mono">₹{cart.taxes}</span>
              </div>
              <div className="pt-2 border-t border-[#e6e6eb] flex justify-between font-extrabold text-[#141418] text-sm">
                <span>To Pay</span>
                <span className="font-mono">₹{cart.totalAmount}</span>
              </div>
            </div>

            {/* Signature Genie Order Passport */}
            {preview && (
              <OrderPassportPanel
                preview={preview}
                compact
                onConfirm={() => onOpenPayment(preview)}
                confirmLabel="Proceed to Payment"
              />
            )}
          </>
        )}
      </div>

      {!isEmpty && (
        <div className="p-4 border-t border-[#e6e6eb] bg-white space-y-2">
          {!preview ? (
            <button
              type="button"
              disabled={previewLoading}
              onClick={onPreview}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#141418] hover:bg-[#27272e] disabled:opacity-60 px-4 py-3 text-xs font-extrabold text-white transition-colors cursor-pointer"
            >
              {previewLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  <ShieldCheck className="h-4 w-4 text-emerald-400" />
                  <span>Generate Order Passport</span>
                </>
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onOpenPayment(preview)}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#FF2E43] hover:bg-[#E11D33] px-4 py-3 text-xs font-extrabold text-white shadow-lg shadow-[#FF2E43]/20 transition-colors cursor-pointer"
            >
              <span>Confirm &amp; Pay ₹{preview.totalAmount}</span>
            </button>
          )}
        </div>
      )}
    </aside>
  );
}
