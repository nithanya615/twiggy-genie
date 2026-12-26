'use client';

import React, { useState } from 'react';
import { CITIES, CANONICAL_ALLERGENS, DIETS } from '@twiggy/shared';
import { X, Loader2, Save } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import type { UserProfile } from '@/types/twiggy';

interface ProfileModalProps {
  user: UserProfile;
  onClose: () => void;
  onSaved: (updated: UserProfile) => void;
}

export function ProfileModal({ user, onClose, onSaved }: ProfileModalProps) {
  const [name, setName] = useState(user.name);
  const [city, setCity] = useState(String(user.city));
  const [address, setAddress] = useState(user.address);
  const [diet, setDiet] = useState(String(user.diet));
  const [allergens, setAllergens] = useState<string[]>(user.allergens);
  const [defaultBudget, setDefaultBudget] = useState(user.defaultBudget);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function toggleAllergen(a: string) {
    setAllergens((prev) =>
      prev.includes(a) ? prev.filter((item) => item !== a) : [...prev, a],
    );
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await api.updateProfile({
        name,
        city,
        address,
        diet: diet as UserProfile['diet'],
        allergens,
        defaultBudget: Number(defaultBudget),
      });
      onSaved(res.user);
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to update profile.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-lg rounded-3xl bg-white shadow-2xl border border-[#e6e6eb] overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-[#ececef] flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-extrabold text-[#141418]">
              Dining &amp; Safety Profile
            </h2>
            <p className="text-[11px] text-[#71717e]">
              Enforced deterministically across REST, Genie AI &amp; MCP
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

        <form onSubmit={handleSave} className="p-5 space-y-4">
          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#3f3f46] mb-1">Name</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full rounded-xl border border-[#d4d4dc] px-3 py-2 text-sm focus:outline-none focus:border-[#FF2E43]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#3f3f46] mb-1">City</label>
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full rounded-xl border border-[#d4d4dc] px-3 py-2 text-sm bg-white focus:outline-none focus:border-[#FF2E43]"
              >
                {CITIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#3f3f46] mb-1">Delivery Address</label>
            <input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              required
              className="w-full rounded-xl border border-[#d4d4dc] px-3 py-2 text-sm focus:outline-none focus:border-[#FF2E43]"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#3f3f46] mb-1">Dietary Rule</label>
              <select
                value={diet}
                onChange={(e) => setDiet(e.target.value)}
                className="w-full rounded-xl border border-[#d4d4dc] px-3 py-2 text-sm bg-white focus:outline-none focus:border-[#FF2E43]"
              >
                {DIETS.map((d) => (
                  <option key={d} value={d}>
                    {d.toUpperCase()}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#3f3f46] mb-1">Default Budget (₹)</label>
              <input
                type="number"
                min={100}
                max={50000}
                value={defaultBudget}
                onChange={(e) => setDefaultBudget(Number(e.target.value))}
                className="w-full rounded-xl border border-[#d4d4dc] px-3 py-2 font-mono text-sm focus:outline-none focus:border-[#FF2E43]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#3f3f46] mb-1.5">
              Saved Allergens (alias-normalized)
            </label>
            <div className="flex flex-wrap gap-1.5">
              {CANONICAL_ALLERGENS.map((a) => {
                const selected = allergens.includes(a);
                return (
                  <button
                    key={a}
                    type="button"
                    onClick={() => toggleAllergen(a)}
                    className={`rounded-full px-3 py-1 text-xs font-bold border transition-all cursor-pointer ${
                      selected
                        ? 'border-[#FF2E43] bg-[#fff1f2] text-[#E11D33]'
                        : 'border-[#e6e6eb] bg-[#fafafb] text-[#52525c] hover:bg-[#f1f1f5]'
                    }`}
                  >
                    {a.replace('_', ' ')}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#d4d4dc] px-4 py-2 text-xs font-bold text-[#3f3f46] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF2E43] hover:bg-[#E11D33] px-4 py-2 text-xs font-extrabold text-white cursor-pointer"
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              <span>Save Guardrails</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
