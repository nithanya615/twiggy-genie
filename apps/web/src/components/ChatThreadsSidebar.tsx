'use client';

import React, { useState } from 'react';
import { MessageSquarePlus, Trash2, Pencil, Check, X, MessageSquare } from 'lucide-react';
import type { ChatThreadDTO } from '@/types/twiggy';

interface ChatThreadsSidebarProps {
  threads: ChatThreadDTO[];
  activeThreadId: string | null;
  onSelect: (id: string) => void;
  onCreate: () => void;
  onRename: (id: string, title: string) => void;
  onDelete: (id: string) => void;
}

export function ChatThreadsSidebar({
  threads,
  activeThreadId,
  onSelect,
  onCreate,
  onRename,
  onDelete,
}: ChatThreadsSidebarProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');

  function startEdit(thread: ChatThreadDTO) {
    setEditingId(thread.id);
    setDraftTitle(thread.title);
  }

  function commitEdit(id: string) {
    const trimmed = draftTitle.trim();
    if (trimmed) onRename(id, trimmed);
    setEditingId(null);
  }

  return (
    <aside className="flex flex-col h-full bg-white border-r border-[#e6e6eb]">
      <div className="p-3 border-b border-[#ececef]">
        <button
          type="button"
          onClick={onCreate}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#141418] hover:bg-[#27272e] text-white px-3 py-2.5 text-xs font-extrabold transition-colors cursor-pointer"
        >
          <MessageSquarePlus className="h-4 w-4" />
          <span>New Genie Chat</span>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto kitchen-scroll p-2 space-y-1">
        {threads.length === 0 ? (
          <div className="p-4 text-center text-[11.5px] text-[#71717e]">
            Your conversations with Genie will appear here.
          </div>
        ) : (
          threads.map((t) => {
            const active = t.id === activeThreadId;
            return (
              <div
                key={t.id}
                className={`group rounded-xl px-2.5 py-2 transition-colors ${
                  active
                    ? 'bg-[#fff1f2] border border-[#fecdd3]'
                    : 'hover:bg-[#f4f4f6] border border-transparent'
                }`}
              >
                {editingId === t.id ? (
                  <div className="flex items-center gap-1">
                    <input
                      autoFocus
                      value={draftTitle}
                      onChange={(e) => setDraftTitle(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') commitEdit(t.id);
                        if (e.key === 'Escape') setEditingId(null);
                      }}
                      className="flex-1 min-w-0 rounded-lg border border-[#d4d4dc] bg-white px-2 py-1 text-xs focus:outline-none focus:border-[#FF2E43]"
                    />
                    <button
                      type="button"
                      onClick={() => commitEdit(t.id)}
                      className="p-1 text-emerald-600 cursor-pointer"
                      aria-label="Save title"
                    >
                      <Check className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="p-1 text-[#71717e] cursor-pointer"
                      aria-label="Cancel rename"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onSelect(t.id)}
                      className="flex-1 min-w-0 flex items-center gap-2 text-left cursor-pointer"
                    >
                      <MessageSquare
                        className={`h-3.5 w-3.5 shrink-0 ${
                          active ? 'text-[#FF2E43]' : 'text-[#71717e]'
                        }`}
                      />
                      <span
                        className={`text-xs truncate ${
                          active ? 'font-bold text-[#141418]' : 'font-medium text-[#3f3f46]'
                        }`}
                      >
                        {t.title}
                      </span>
                    </button>
                    <div className="hidden group-hover:flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEdit(t)}
                        className="p-1 rounded hover:bg-white text-[#52525c] cursor-pointer"
                        aria-label="Rename chat"
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(t.id)}
                        className="p-1 rounded hover:bg-white text-red-600 cursor-pointer"
                        aria-label="Delete chat"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
