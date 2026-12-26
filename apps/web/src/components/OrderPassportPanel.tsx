'use client';

import React from 'react';
import {
  ShieldCheck,
  AlertTriangle,
  XCircle,
  CheckCircle2,
  Clock,
  Info,
  ArrowRight,
} from 'lucide-react';
import type { OrderPreviewDTO } from '@/types/twiggy';

interface OrderPassportPanelProps {
  preview: OrderPreviewDTO;
  onConfirm?: () => void;
  compact?: boolean;
  confirmLabel?: string;
}

export function OrderPassportPanel({
  preview,
  onConfirm,
  compact = false,
  confirmLabel = 'Confirm & Checkout',
}: OrderPassportPanelProps) {
  const { passport } = preview;
  const headerTone =
    passport.overallStatus === 'BLOCK'
      ? 'bg-red-50 border-red-200 text-red-900'
      : passport.overallStatus === 'WARN'
        ? 'bg-amber-50 border-amber-200 text-amber-950'
        : 'bg-emerald-50 border-emerald-200 text-emerald-950';

  return (
    <div className="rounded-2xl border border-[#e6e6eb] bg-white overflow-hidden shadow-sm">
      {/* Header */}
      <div className={`px-3.5 py-2.5 border-b flex items-center justify-between gap-2 ${headerTone}`}>
        <div className="flex items-center gap-2 min-w-0">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          <div className="min-w-0">
            <div className="text-xs font-extrabold tracking-tight">Genie Order Passport</div>
            {!compact && (
              <div className="text-[10.5px] opacity-80 truncate">
                {preview.restaurantName} · Est. {preview.etaMinutes} min
              </div>
            )}
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="font-mono text-[11px] font-bold">₹{preview.totalAmount}</span>
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase ${
              passport.overallStatus === 'BLOCK'
                ? 'bg-red-600 text-white'
                : passport.overallStatus === 'WARN'
                  ? 'bg-amber-500 text-white'
                  : 'bg-emerald-600 text-white'
            }`}
          >
            {passport.overallStatus === 'WARN' ? 'Review' : passport.overallStatus}
          </span>
        </div>
      </div>

      {/* Verification checks */}
      <div className="p-3 space-y-2">
        {passport.checks.map((chk) => {
          const Icon =
            chk.status === 'PASS'
              ? CheckCircle2
              : chk.status === 'WARN'
                ? AlertTriangle
                : XCircle;
          const color =
            chk.status === 'PASS'
              ? 'text-emerald-600'
              : chk.status === 'WARN'
                ? 'text-amber-600'
                : 'text-red-600';
          return (
            <div key={chk.key} className="flex items-start gap-2 text-[11.5px]">
              <Icon className={`h-3.5 w-3.5 mt-0.5 shrink-0 ${color}`} />
              <div className="min-w-0 leading-snug">
                <span className="font-bold text-[#141418]">{chk.label}: </span>
                <span className="text-[#52525c]">{chk.detail}</span>
              </div>
            </div>
          );
        })}

        {/* Cross-contamination safety notice */}
        <div className="mt-2 rounded-xl bg-[#f4f4f6] border border-[#e6e6eb] px-2.5 py-2 flex items-start gap-2 text-[10.5px] text-[#52525c]">
          <Info className="h-3.5 w-3.5 mt-0.5 text-[#71717e] shrink-0" />
          <span>{passport.crossContaminationNotice}</span>
        </div>

        {/* Expiry & action */}
        <div className="pt-1 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 font-mono text-[10px] text-[#71717e]">
            <Clock className="h-3 w-3" />
            <span>ID: {preview.confirmationId.slice(-8)}</span>
          </div>
          {onConfirm && passport.overallStatus !== 'BLOCK' && (
            <button
              type="button"
              onClick={onConfirm}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF2E43] hover:bg-[#E11D33] px-3 py-1.5 text-xs font-extrabold text-white shadow-sm transition-colors cursor-pointer"
            >
              <span>{confirmLabel}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
