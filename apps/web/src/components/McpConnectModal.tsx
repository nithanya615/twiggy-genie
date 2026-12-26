'use client';

import React, { useEffect, useState } from 'react';
import { X, Copy, Check, PlugZap, ShieldCheck } from 'lucide-react';
import { api, getApiBaseUrl, getStoredToken } from '@/lib/api';

interface McpConnectModalProps {
  onClose: () => void;
}

export function McpConnectModal({ onClose }: McpConnectModalProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [health, setHealth] = useState<{ tools: number; resource: string; transport: string } | null>(null);

  const baseUrl = getApiBaseUrl();
  const mcpUrl = `${baseUrl}/mcp`;
  const token = getStoredToken() || '<login-to-generate-token>';

  useEffect(() => {
    void api
      .health()
      .then((h) => setHealth(h.mcp))
      .catch(() => setHealth(null));
  }, []);

  async function copyValue(key: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Ignore clipboard permission errors
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-xl rounded-3xl bg-white shadow-2xl border border-[#e6e6eb] overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-[#ececef] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-[#fff1f2] text-[#FF2E43] flex items-center justify-center">
              <PlugZap className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-extrabold text-[#141418]">
                Connect Remote MCP
              </h2>
              <p className="text-[11px] text-[#71717e]">
                Stateless Streamable HTTP + OAuth 2.1 PKCE S256
              </p>
            </div>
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
          {health && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 flex items-center gap-2 text-xs text-emerald-900">
              <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
              <span>
                Live MCP ready · <strong>{health.tools} tools</strong> · Resource{' '}
                <code className="font-mono text-[11px]">{health.resource}</code>
              </span>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-[#3f3f46] mb-1">MCP Endpoint URL</label>
            <div className="flex items-center gap-2">
              <input
                readOnly
                value={mcpUrl}
                className="flex-1 rounded-xl border border-[#d4d4dc] bg-[#fafafb] px-3 py-2 font-mono text-xs text-[#141418]"
              />
              <button
                type="button"
                onClick={() => void copyValue('url', mcpUrl)}
                className="inline-flex items-center gap-1 rounded-xl bg-[#141418] text-white px-3 py-2 text-xs font-bold cursor-pointer"
              >
                {copiedKey === 'url' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedKey === 'url' ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#3f3f46] mb-1">
              Bearer Token (prefer Authorization header over URL)
            </label>
            <div className="flex items-center gap-2">
              <input
                readOnly
                value={token}
                className="flex-1 rounded-xl border border-[#d4d4dc] bg-[#fafafb] px-3 py-2 font-mono text-xs text-[#141418]"
              />
              <button
                type="button"
                onClick={() => void copyValue('token', token)}
                className="inline-flex items-center gap-1 rounded-xl bg-[#FF2E43] text-white px-3 py-2 text-xs font-bold cursor-pointer"
              >
                {copiedKey === 'token' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedKey === 'token' ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>

          <div className="rounded-2xl bg-[#f8f8fa] border border-[#e6e6eb] p-3.5 space-y-2">
            <div className="text-xs font-extrabold text-[#141418]">OAuth 2.1 Discovery Endpoints</div>
            <div className="font-mono text-[10.5px] text-[#52525c] space-y-1">
              <div>GET {baseUrl}/.well-known/oauth-protected-resource</div>
              <div>GET {baseUrl}/.well-known/oauth-authorization-server</div>
              <div>POST {baseUrl}/oauth/register (Dynamic Client Registration)</div>
              <div>GET {baseUrl}/oauth/authorize (PKCE S256)</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
