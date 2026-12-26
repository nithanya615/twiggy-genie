'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Send, Square, Sparkles, Loader2, ShieldCheck } from 'lucide-react';
import type {
  ChatMessageDTO,
  DishDTO,
  OrderPreviewDTO,
  ToolCallTrace,
  UserProfile,
} from '@/types/twiggy';
import { MarkdownText } from './MarkdownText';
import { ToolCallCard } from './ToolCallCard';
import { InChatDishCards } from './InChatDishCards';
import { OrderPassportPanel } from './OrderPassportPanel';
import { InChatOrderCard } from './InChatOrderCard';

interface ChatPanelProps {
  user: UserProfile;
  messages: ChatMessageDTO[];
  streaming: boolean;
  streamingText: string;
  streamingTools: ToolCallTrace[];
  aiMode: string;
  onSend: (text: string) => void;
  onStop: () => void;
  onAddToCart: (dish: DishDTO) => void;
  onToggleFavorite: (dishId: string) => void;
  onConfirmPreview: (preview: OrderPreviewDTO) => void;
}

const SUGGESTION_CHIPS = [
  'Find Jain dinner under ₹400 within 40 minutes',
  '2 paneer dishes chahiye, 500 ke andar',
  'Find something without peanuts and dairy',
  'Show my current order status',
  'Reorder my last meal',
  'Order a Jain Moong Dal Khichdi Bowl',
];

export function ChatPanel({
  user,
  messages,
  streaming,
  streamingText,
  streamingTools,
  aiMode,
  onSend,
  onStop,
  onAddToCart,
  onToggleFavorite,
  onConfirmPreview,
}: ChatPanelProps) {
  const [input, setInput] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, streamingText, streamingTools.length]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || streaming) return;
    setInput('');
    onSend(trimmed);
  }

  return (
    <section className="flex flex-col h-full bg-[#fafafb] min-w-0">
      {/* Subtle AI mode status strip */}
      <div className="px-4 py-2 border-b border-[#ececef] bg-white/80 flex items-center justify-between gap-2 text-[11px]">
        <div className="flex items-center gap-1.5 text-[#52525c]">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
          <span>
            Deterministic guardrails active:{' '}
            <strong className="text-[#141418] uppercase">{user.diet}</strong>
            {user.allergens.length > 0 && (
              <>
                {' '}· blocking <strong className="text-[#141418]">{user.allergens.join(', ')}</strong>
              </>
            )}
          </span>
        </div>
        <span
          className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
            aiMode === 'live-llm'
              ? 'bg-emerald-100 text-emerald-800'
              : 'bg-amber-100 text-amber-900'
          }`}
        >
          {aiMode === 'live-llm' ? 'Live AI' : 'Demo Mode'}
        </span>
      </div>

      {/* Messages area */}
      <div className="flex-1 overflow-y-auto kitchen-scroll px-4 sm:px-6 py-5">
        {messages.length === 0 && !streaming ? (
          <div className="h-full flex flex-col items-center justify-center max-w-2xl mx-auto text-center py-6">
            <div className="h-20 w-20 rounded-3xl bg-white border border-[#e6e6eb] shadow-md overflow-hidden mb-4">
              <img src="/logo.png" alt="Twiggy Genie mascot" className="h-full w-full object-cover" />
            </div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#fff1f2] border border-[#fecdd3] px-3 py-1 text-[11px] font-bold text-[#be123c] mb-3">
              <Sparkles className="h-3 w-3" />
              <span>English &amp; Hinglish Culinary Concierge</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#141418]">
              What are you craving in {user.city}?
            </h1>
            <p className="mt-2 text-sm text-[#52525c] max-w-md">
              I search 120 kitchens in real time, verify every dish against your diet, allergens &amp; budget, and generate your{' '}
              <strong className="text-[#141418]">Genie Order Passport</strong> before checkout.
            </p>

            <div className="mt-6 flex flex-wrap justify-center gap-2">
              {SUGGESTION_CHIPS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => onSend(chip)}
                  className="rounded-full border border-[#e6e6eb] bg-white hover:border-[#FF2E43] hover:text-[#E11D33] px-3.5 py-2 text-xs font-semibold text-[#27272e] shadow-xs transition-all cursor-pointer"
                >
                  {chip}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="max-w-3xl mx-auto space-y-5">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {msg.role === 'assistant' && (
                  <div className="h-8 w-8 rounded-xl border border-[#e6e6eb] bg-white overflow-hidden shrink-0 mt-0.5 shadow-xs">
                    <img src="/logo.png" alt="Genie" className="h-full w-full object-cover" />
                  </div>
                )}

                <div
                  className={`min-w-0 ${
                    msg.role === 'user'
                      ? 'max-w-[82%] rounded-2xl rounded-tr-sm bg-[#141418] text-white px-4 py-2.5 text-[13.5px] leading-relaxed shadow-sm'
                      : 'flex-1 max-w-[92%]'
                  }`}
                >
                  {msg.role === 'user' ? (
                    msg.content
                  ) : (
                    <div className="rounded-2xl rounded-tl-sm bg-white border border-[#e6e6eb] px-4 py-3 shadow-xs">
                      <MarkdownText content={msg.content} />
                      {msg.mode && (
                        <div className="mt-1.5 flex items-center gap-2 text-[10px] font-mono text-[#71717e]">
                          <span>
                            {msg.mode === 'live-llm'
                              ? `${msg.provider} / ${msg.model}`
                              : 'Deterministic Local Demo (live DB & guardrails)'}
                          </span>
                        </div>
                      )}
                      {msg.toolCalls && msg.toolCalls.length > 0 && (
                        <ToolCallCard traces={msg.toolCalls} />
                      )}
                      {msg.dishCards && msg.dishCards.length > 0 && (
                        <InChatDishCards
                          dishes={msg.dishCards}
                          onAddToCart={onAddToCart}
                          onToggleFavorite={onToggleFavorite}
                        />
                      )}
                      {msg.orderPreview && (
                        <div className="mt-3">
                          <OrderPassportPanel
                            preview={msg.orderPreview}
                            onConfirm={() => onConfirmPreview(msg.orderPreview!)}
                            confirmLabel="Confirm & Pay"
                          />
                        </div>
                      )}
                      {msg.orderCard && <InChatOrderCard order={msg.orderCard} />}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {streaming && (
              <div className="flex gap-3 justify-start">
                <div className="h-8 w-8 rounded-xl border border-[#e6e6eb] bg-white overflow-hidden shrink-0 mt-0.5 shadow-xs">
                  <img src="/logo.png" alt="Genie" className="h-full w-full object-cover" />
                </div>
                <div className="flex-1 max-w-[92%] rounded-2xl rounded-tl-sm bg-white border border-[#e6e6eb] px-4 py-3 shadow-xs">
                  {streamingText ? (
                    <MarkdownText content={streamingText} />
                  ) : (
                    <div className="inline-flex items-center gap-2 text-xs text-[#52525c]">
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[#FF2E43]" />
                      <span>Genie is checking live kitchens &amp; guardrails...</span>
                    </div>
                  )}
                  {streamingTools.length > 0 && <ToolCallCard traces={streamingTools} />}
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>
        )}
      </div>

      {/* Composer */}
      <form onSubmit={handleSubmit} className="p-3 sm:p-4 border-t border-[#e6e6eb] bg-white">
        <div className="max-w-3xl mx-auto flex items-center gap-2 rounded-2xl border border-[#d4d4dc] bg-[#fafafb] px-3 py-2 focus-within:border-[#FF2E43] focus-within:ring-2 focus-within:ring-[#FF2E43]/15 transition-all">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask in English or Hinglish… e.g. '2 paneer dishes chahiye, 500 ke andar'"
            className="flex-1 bg-transparent text-sm text-[#141418] placeholder:text-[#71717e] focus:outline-none px-1"
            disabled={streaming}
          />
          {streaming ? (
            <button
              type="button"
              onClick={onStop}
              className="h-9 px-3 rounded-xl bg-[#141418] text-white inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer"
            >
              <Square className="h-3 w-3 fill-white" />
              <span>Stop</span>
            </button>
          ) : (
            <button
              type="submit"
              disabled={!input.trim()}
              className="h-9 w-9 rounded-xl bg-[#FF2E43] hover:bg-[#E11D33] disabled:bg-[#d4d4dc] text-white flex items-center justify-center transition-colors cursor-pointer"
              aria-label="Send message"
            >
              <Send className="h-4 w-4" />
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
