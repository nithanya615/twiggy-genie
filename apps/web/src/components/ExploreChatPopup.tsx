'use client';

import React, { useState } from 'react';
import { X, Send, Sparkles, Loader2 } from 'lucide-react';
import { api } from '@/lib/api';
import type { RestaurantDTO } from '@/types/twiggy';
import { MarkdownText } from './MarkdownText';

interface ExploreChatPopupProps {
  restaurant: RestaurantDTO;
  onClose: () => void;
}

export function ExploreChatPopup({ restaurant, onClose }: ExploreChatPopupProps) {
  const [question, setQuestion] = useState(`What are the best safe dishes from ${restaurant.name}?`);
  const [answer, setAnswer] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function ask(e: React.FormEvent) {
    e.preventDefault();
    if (!question.trim() || loading) return;
    setLoading(true);
    setAnswer('');
    try {
      await api.streamChat(
        { message: question, context: { restaurantId: restaurant.id } },
        {
          onToken: (delta) => setAnswer((prev) => `${prev ?? ''}${delta}`),
          onDone: (_tid, msg) => setAnswer(msg.content),
        },
      );
    } catch {
      setAnswer('Unable to reach Genie right now. Please try again from the main chat.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed bottom-4 right-4 z-50 w-80 sm:w-96 rounded-2xl bg-white border border-[#e6e6eb] shadow-2xl overflow-hidden">
      <div className="px-4 py-2.5 bg-[#141418] text-white flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Sparkles className="h-3.5 w-3.5 text-amber-300 shrink-0" />
          <span className="text-xs font-bold truncate">Quick Genie · {restaurant.name}</span>
        </div>
        <button type="button" onClick={onClose} className="text-white/75 hover:text-white cursor-pointer">
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="p-3.5 max-h-60 overflow-y-auto text-xs bg-[#fafafb]">
        {answer === null ? (
          <p className="text-[#52525c]">Ask about diet-safe picks, allergens, or ETA for this kitchen.</p>
        ) : (
          <MarkdownText content={answer} />
        )}
      </div>
      <form onSubmit={ask} className="p-2.5 border-t border-[#e6e6eb] flex gap-1.5 bg-white">
        <input
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          className="flex-1 rounded-xl border border-[#d4d4dc] px-2.5 py-1.5 text-xs focus:outline-none focus:border-[#FF2E43]"
        />
        <button
          type="submit"
          disabled={loading}
          className="h-8 w-8 rounded-xl bg-[#FF2E43] text-white flex items-center justify-center shrink-0 cursor-pointer"
        >
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
        </button>
      </form>
    </div>
  );
}
