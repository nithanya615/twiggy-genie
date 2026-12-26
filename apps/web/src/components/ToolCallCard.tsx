'use client';

import React, { useState } from 'react';
import { ChevronDown, ChevronRight, CheckCircle2, AlertCircle, Wrench } from 'lucide-react';
import type { ToolCallTrace } from '@/types/twiggy';

export function ToolCallCard({ traces }: { traces: ToolCallTrace[] }) {
  const [open, setOpen] = useState(false);

  if (!traces || traces.length === 0) return null;

  const errorCount = traces.filter((t) => t.isError).length;
  const totalMs = traces.reduce((s, t) => s + (t.durationMs || 0), 0);

  return (
    <div className="mt-2.5 rounded-xl border border-[#e6e6eb] bg-[#f8f8fa] overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between gap-2 px-3 py-2 text-left hover:bg-[#f1f1f5] transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2 min-w-0">
          {open ? (
            <ChevronDown className="h-3.5 w-3.5 text-[#52525c] shrink-0" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5 text-[#52525c] shrink-0" />
          )}
          <Wrench className="h-3.5 w-3.5 text-[#FF2E43] shrink-0" />
          <span className="text-[11.5px] font-bold text-[#141418] truncate">
            {traces.length} verified tool call{traces.length === 1 ? '' : 's'}
          </span>
          {errorCount > 0 ? (
            <span className="rounded-full bg-red-100 text-red-700 px-2 py-0.5 text-[10px] font-bold">
              {errorCount} blocked
            </span>
          ) : (
            <span className="rounded-full bg-emerald-100 text-emerald-700 px-2 py-0.5 text-[10px] font-bold">
              OK
            </span>
          )}
        </div>
        <span className="font-mono text-[10.5px] text-[#71717e] shrink-0">{totalMs}ms</span>
      </button>

      {open && (
        <div className="border-t border-[#e6e6eb] divide-y divide-[#ececf0] bg-white">
          {traces.map((tr) => (
            <div key={tr.id} className="px-3 py-2 text-[11.5px]">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 font-mono font-semibold text-[#141418]">
                  {tr.isError ? (
                    <AlertCircle className="h-3.5 w-3.5 text-red-600 shrink-0" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                  )}
                  <span>{tr.name}</span>
                </div>
                <span className="font-mono text-[10px] text-[#71717e]">{tr.durationMs}ms</span>
              </div>
              <div className="mt-1 grid sm:grid-cols-2 gap-1.5">
                <pre className="font-mono text-[10px] bg-[#f4f4f6] rounded-lg p-1.5 overflow-x-auto text-[#3f3f46] max-h-24">
                  {JSON.stringify(tr.args, null, 2)}
                </pre>
                <pre className="font-mono text-[10px] bg-[#f4f4f6] rounded-lg p-1.5 overflow-x-auto text-[#3f3f46] max-h-24">
                  {JSON.stringify(tr.result, null, 2)}
                </pre>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
