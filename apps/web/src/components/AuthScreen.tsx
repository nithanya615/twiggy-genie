'use client';

import React, { useState } from 'react';
import { CITIES, DIETS } from '@twiggy/shared';
import { Loader2, Sparkles, ShieldCheck, ArrowRight } from 'lucide-react';
import { api, saveSession, ApiError } from '@/lib/api';
import type { UserProfile } from '@/types/twiggy';

interface AuthScreenProps {
  mode?: 'consumer' | 'admin';
  onAuthenticated: (user: UserProfile, token: string) => void;
}

export function AuthScreen({ mode = 'consumer', onAuthenticated }: AuthScreenProps) {
  const [tab, setTab] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState(mode === 'admin' ? 'admin@twiggy.app' : '');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [city, setCity] = useState('Bengaluru');
  const [diet, setDiet] = useState('veg');
  const [budget, setBudget] = useState(500);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res =
        tab === 'login' || mode === 'admin'
          ? await api.login(email, password)
          : await api.signup({
              email,
              password,
              name,
              city,
              diet,
              allergens: [],
              defaultBudget: Number(budget) || 500,
            });
      if (mode === 'admin' && res.user.role !== 'ADMIN') {
        setError('This account does not have ADMIN console access.');
        setLoading(false);
        return;
      }
      saveSession(res.token, res.user);
      onAuthenticated(res.user, res.token);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to authenticate. Ensure the API server is running.');
    } finally {
      setLoading(false);
    }
  }

  function fillDemo() {
    if (mode === 'admin') {
      setEmail('admin@twiggy.app');
      setPassword('TwiggyAdmin2026!');
    } else {
      setEmail('demo@twiggy.app');
      setPassword('TwiggyDemo2026!');
    }
    setTab('login');
    setError(null);
  }

  return (
    <div className="relative min-h-screen w-full overflow-hidden flex items-center justify-center p-4 sm:p-8">
      {/* Full-bleed vibrant chili/food poster background */}
      <img
        src="/login-bg.jpg"
        alt="Vibrant Indian spices and chilies backdrop"
        className="absolute inset-0 h-full w-full object-cover"
      />
      <div className="absolute inset-0 bg-gradient-to-br from-[#19090b]/78 via-[#260b10]/62 to-[#12080a]/80 backdrop-blur-[3px]" />

      <div className="relative z-10 w-full max-w-5xl grid lg:grid-cols-12 gap-8 items-center">
        {/* Left brand showcase */}
        <div className="hidden lg:flex lg:col-span-6 flex-col text-white pr-4">
          <div className="inline-flex items-center gap-2 self-start rounded-full bg-white/12 border border-white/25 px-3.5 py-1.5 text-xs font-semibold tracking-wide backdrop-blur-md mb-6">
            <Sparkles className="h-3.5 w-3.5 text-amber-300" />
            <span>AI-Native Food Ordering + Remote MCP</span>
          </div>
          <h1 className="font-display text-5xl font-extrabold leading-[1.05] tracking-tight">
            {mode === 'admin' ? 'Kitchen Dispatch & Ops Ledger.' : 'Order smarter. Safely verified.'}
          </h1>
          <p className="mt-4 text-base text-white/85 leading-relaxed max-w-md">
            120 kitchens and 3,000 dishes across Bengaluru, Mumbai, Delhi, Hyderabad, Chennai &amp; Pune — backed by deterministic diet, allergen, and budget guardrails.
          </p>
          <div className="mt-8 grid grid-cols-2 gap-3 max-w-md">
            {[
              { label: 'Order Passport', desc: 'Deterministic safety checks before checkout' },
              { label: 'Remote MCP + OAuth', desc: '13 typed tools with PKCE S256 security' },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-2xl bg-white/10 border border-white/20 p-3.5 backdrop-blur-md"
              >
                <div className="flex items-center gap-1.5 text-sm font-bold text-white">
                  <ShieldCheck className="h-4 w-4 text-emerald-300" />
                  <span>{item.label}</span>
                </div>
                <p className="mt-1 text-xs text-white/75 leading-snug">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Right Auth Card */}
        <div className="lg:col-span-6 w-full max-w-md mx-auto">
          <div className="rounded-3xl bg-[#fafafb]/95 backdrop-blur-xl p-6 sm:p-8 shadow-[0_28px_70px_-15px_rgba(0,0,0,0.55)] border border-white/70">
            <div className="flex items-center gap-3.5 mb-5">
              <div className="h-12 w-12 rounded-2xl bg-white border border-[#e6e6eb] shadow-sm overflow-hidden flex items-center justify-center shrink-0">
                <img src="/logo.png" alt="Twiggy Genie mascot" className="h-full w-full object-cover" />
              </div>
              <div>
                <h2 className="font-display text-2xl font-extrabold tracking-tight text-[#141418]">
                  {mode === 'admin' ? 'Admin Console' : 'Twiggy Genie'}
                </h2>
                <p className="text-xs font-medium text-[#52525c]">
                  {mode === 'admin' ? 'Restricted to ADMIN dispatch accounts' : 'Your culinary genie for safe ordering'}
                </p>
              </div>
            </div>

            {mode === 'consumer' && (
              <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#ededf2] p-1 mb-5">
                {(['login', 'signup'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => {
                      setTab(t);
                      setError(null);
                    }}
                    className={`rounded-lg py-2 text-xs font-bold transition-all ${
                      tab === t
                        ? 'bg-white text-[#141418] shadow-sm'
                        : 'text-[#52525c] hover:text-[#141418]'
                    }`}
                  >
                    {t === 'login' ? 'Sign In' : 'Create Account'}
                  </button>
                ))}
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              {tab === 'signup' && mode === 'consumer' && (
                <>
                  <div>
                    <label className="block text-xs font-bold text-[#3f3f46] mb-1">Full Name</label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g., Priya Sharma"
                      className="w-full rounded-xl border border-[#d4d4dc] bg-white px-3.5 py-2.5 text-sm text-[#141418] focus:outline-none focus:ring-2 focus:ring-[#FF2E43]/30 focus:border-[#FF2E43]"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-bold text-[#3f3f46] mb-1">City</label>
                      <select
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        className="w-full rounded-xl border border-[#d4d4dc] bg-white px-3 py-2.5 text-sm text-[#141418] focus:outline-none focus:ring-2 focus:ring-[#FF2E43]/30"
                      >
                        {CITIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#3f3f46] mb-1">Diet</label>
                      <select
                        value={diet}
                        onChange={(e) => setDiet(e.target.value)}
                        className="w-full rounded-xl border border-[#d4d4dc] bg-white px-3 py-2.5 text-sm text-[#141418] focus:outline-none focus:ring-2 focus:ring-[#FF2E43]/30"
                      >
                        {DIETS.map((d) => (
                          <option key={d} value={d}>
                            {d.toUpperCase()}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#3f3f46] mb-1">Default Budget (₹)</label>
                    <input
                      type="number"
                      min={100}
                      max={50000}
                      value={budget}
                      onChange={(e) => setBudget(Number(e.target.value))}
                      className="w-full rounded-xl border border-[#d4d4dc] bg-white px-3.5 py-2.5 text-sm text-[#141418] focus:outline-none focus:ring-2 focus:ring-[#FF2E43]/30"
                    />
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-bold text-[#3f3f46] mb-1">Email Address</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={mode === 'admin' ? 'admin@twiggy.app' : 'demo@twiggy.app'}
                  className="w-full rounded-xl border border-[#d4d4dc] bg-white px-3.5 py-2.5 text-sm text-[#141418] focus:outline-none focus:ring-2 focus:ring-[#FF2E43]/30 focus:border-[#FF2E43]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#3f3f46] mb-1">Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-[#d4d4dc] bg-white px-3.5 py-2.5 text-sm text-[#141418] focus:outline-none focus:ring-2 focus:ring-[#FF2E43]/30 focus:border-[#FF2E43]"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full mt-2 inline-flex items-center justify-center gap-2 rounded-xl bg-[#FF2E43] hover:bg-[#E11D33] disabled:opacity-60 px-4 py-3 text-sm font-extrabold text-white shadow-lg shadow-[#FF2E43]/25 transition-all cursor-pointer"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <>
                    <span>
                      {mode === 'admin'
                        ? 'Enter Dispatch Console'
                        : tab === 'login'
                          ? 'Sign In to Twiggy Genie'
                          : 'Create Account'}
                    </span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>

            <div className="mt-5 pt-4 border-t border-[#e6e6eb] flex items-center justify-between gap-3">
              <div className="text-[11px] text-[#52525c] leading-snug">
                <span className="font-bold text-[#141418]">Local demo:</span>{' '}
                <code className="font-mono text-[10.5px] bg-[#f4f4f6] px-1 py-0.5 rounded">
                  {mode === 'admin' ? 'admin@twiggy.app' : 'demo@twiggy.app'}
                </code>
              </div>
              <button
                type="button"
                onClick={fillDemo}
                className="shrink-0 rounded-lg border border-[#d4d4dc] bg-white hover:bg-[#f4f4f6] px-2.5 py-1.5 text-[11px] font-bold text-[#141418] transition-colors cursor-pointer"
              >
                Fill Demo
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
