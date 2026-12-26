'use client';

import React, { useState } from 'react';
import { Sparkles, Send, Loader2 } from 'lucide-react';
import { api } from '@/lib/api';
import { MarkdownText } from './MarkdownText';

export function AdminGenieChat() {
  const [input, setInput] = useState('');
  const [reply, setReply] = useState<string>(
    'Ask me about live catalog coverage, recent orders, or test a safety guardrail query directly.',
  );
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim() || loading) return;
    const msg = input.trim();
    setInput('');
    setLoading(true);
    setReply('');
    try {
      await api.streamChat(
        { message: msg },
        {
          onToken: (d) => setReply((p) => p + d),
          onDone: (_tid, m) => setReply(m.content),
        },
      );
    } catch {
      setReply('Failed to query Genie.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="kitchen-card overflow-hidden flex flex-col">
      <div className="px-4 py-3 border-b border-[#ececef] flex items-center gap-2">
        <Sparkles className="h-4 w-4 text-[#FF2E43]" />
        <h2 className="font-display text-sm font-extrabold text-[#141418]">Admin Genie Assistant</h2>
      </div>
      <div className="p-4 text-xs bg-[#fafafb] min-h-[140px] max-h-60 overflow-y-auto kitchen-scroll">
        <MarkdownText content={reply} />
      </div>
      <form onSubmit={submit} className="p-3 border-t border-[#ececef] flex gap-2 bg-white">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Test a Jain/allergen query or check status…"
          className="flex-1 rounded-xl border border-[#d4d4dc] px-3 py-2 text-xs focus:outline-none focus:border-[#FF2E43]"
        />
        <button
          type="submit"
          disabled={loading}
          className="h-9 px-3 rounded-xl bg-[#FF2E43] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
        >
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
        </button>
      </form>
    </div>
  );
}
