'use client';

import React, { useEffect, useState } from 'react';
import {
  X,
  Search,
  Star,
  Clock,
  Heart,
  Plus,
  Sparkles,
  Loader2,
  ArrowLeft,
  ShieldAlert,
} from 'lucide-react';
import { CITIES, DIETS } from '@twiggy/shared';
import { api } from '@/lib/api';
import type { DishDTO, RestaurantDTO, UserProfile } from '@/types/twiggy';

interface ExploreDrawerProps {
  user: UserProfile;
  onClose: () => void;
  onAddToCart: (dish: DishDTO) => void;
  onToggleFavorite: (dishId: string) => void;
  onAskGenieAboutRestaurant: (restaurant: RestaurantDTO) => void;
}

const FALLBACK_REST =
  'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=800&q=80';
const FALLBACK_DISH =
  'https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=640&q=80';

export function ExploreDrawer({
  user,
  onClose,
  onAddToCart,
  onToggleFavorite,
  onAskGenieAboutRestaurant,
}: ExploreDrawerProps) {
  const [city, setCity] = useState(String(user.city));
  const [diet, setDiet] = useState(String(user.diet));
  const [query, setQuery] = useState('');
  const [restaurants, setRestaurants] = useState<RestaurantDTO[]>([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<RestaurantDTO | null>(null);
  const [menuDishes, setMenuDishes] = useState<DishDTO[]>([]);
  const [menuLoading, setMenuLoading] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    void api
      .searchRestaurants({ city, diet, query: query.trim() || undefined, limit: 24 })
      .then((res) => {
        if (active) setRestaurants(res.restaurants);
      })
      .catch(() => {
        if (active) setRestaurants([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [city, diet, query]);

  async function openMenu(rest: RestaurantDTO) {
    setSelected(rest);
    setMenuLoading(true);
    try {
      const res = await api.getMenu(rest.id, true);
      setMenuDishes(res.dishes);
    } catch {
      setMenuDishes([]);
    } finally {
      setMenuLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-black/40 backdrop-blur-xs">
      <div className="w-full max-w-2xl bg-[#fafafb] h-full shadow-2xl border-l border-[#e6e6eb] flex flex-col">
        <div className="px-5 py-4 bg-white border-b border-[#e6e6eb] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {selected && (
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="h-8 w-8 rounded-full hover:bg-[#f4f4f6] flex items-center justify-center cursor-pointer"
                aria-label="Back to kitchens"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            <div className="min-w-0">
              <h2 className="font-display text-lg font-extrabold text-[#141418] truncate">
                {selected ? selected.name : 'Explore Kitchens'}
              </h2>
              <p className="text-[11px] text-[#71717e] truncate">
                {selected
                  ? `${selected.cuisine} · ${selected.city} · ${selected.openHours}`
                  : '120 synthetic kitchens across 6 Indian cities'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-8 w-8 rounded-full hover:bg-[#f4f4f6] flex items-center justify-center cursor-pointer"
            aria-label="Close explore"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {!selected ? (
          <>
            <div className="p-4 bg-white border-b border-[#ececef] flex flex-wrap gap-2">
              <div className="flex-1 min-w-[180px] relative">
                <Search className="h-4 w-4 text-[#71717e] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search dish, cuisine, or kitchen…"
                  className="w-full rounded-xl border border-[#d4d4dc] pl-9 pr-3 py-2 text-xs focus:outline-none focus:border-[#FF2E43]"
                />
              </div>
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="rounded-xl border border-[#d4d4dc] px-3 py-2 text-xs font-semibold bg-white"
              >
                {CITIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <select
                value={diet}
                onChange={(e) => setDiet(e.target.value)}
                className="rounded-xl border border-[#d4d4dc] px-3 py-2 text-xs font-semibold bg-white uppercase"
              >
                {DIETS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex-1 overflow-y-auto kitchen-scroll p-4">
              {loading ? (
                <div className="py-12 flex justify-center">
                  <Loader2 className="h-6 w-6 animate-spin text-[#FF2E43]" />
                </div>
              ) : restaurants.length === 0 ? (
                <div className="py-12 text-center text-xs text-[#71717e]">
                  No kitchens match your filters.
                </div>
              ) : (
                <div className="grid sm:grid-cols-2 gap-3.5">
                  {restaurants.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => void openMenu(r)}
                      className="text-left rounded-2xl border border-[#e6e6eb] bg-white overflow-hidden shadow-xs hover:shadow-md transition-all cursor-pointer"
                    >
                      <div className="relative aspect-[16/9] bg-[#f4f4f6]">
                        <img
                          src={r.imageUrl || FALLBACK_REST}
                          alt={r.name}
                          onError={(e) => {
                            (e.currentTarget as HTMLImageElement).src = FALLBACK_REST;
                          }}
                          className={`h-full w-full object-cover ${!r.isOpen ? 'grayscale opacity-60' : ''}`}
                        />
                        {!r.isOpen && (
                          <span className="absolute top-2 left-2 rounded-md bg-black/75 text-white px-2 py-0.5 text-[10px] font-bold">
                            Closed
                          </span>
                        )}
                      </div>
                      <div className="p-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-extrabold text-[#141418] truncate">
                            {r.name}
                          </span>
                          <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-amber-700 shrink-0">
                            <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                            {r.rating}
                          </span>
                        </div>
                        <div className="mt-1 flex items-center gap-2 text-[11px] text-[#52525c]">
                          <span>{r.cuisine}</span>
                          <span>·</span>
                          <span className="inline-flex items-center gap-0.5">
                            <Clock className="h-3 w-3" />
                            {r.etaMinutes}m
                          </span>
                          <span>·</span>
                          <span className="capitalize">{r.priceBand}</span>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="flex-1 overflow-y-auto kitchen-scroll p-4 space-y-3">
            <div className="rounded-2xl bg-white border border-[#e6e6eb] p-3.5 flex items-center justify-between gap-3">
              <div className="text-xs text-[#52525c] leading-relaxed flex-1">
                {selected.description}
              </div>
              <button
                type="button"
                onClick={() => onAskGenieAboutRestaurant(selected)}
                className="shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-[#fff1f2] border border-[#fecdd3] px-3 py-2 text-xs font-bold text-[#be123c] cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Ask Genie</span>
              </button>
            </div>

            {menuLoading ? (
              <div className="py-10 flex justify-center">
                <Loader2 className="h-5 w-5 animate-spin text-[#FF2E43]" />
              </div>
            ) : (
              <div className="space-y-2.5">
                {menuDishes.map((d) => {
                  const blocked =
                    d.safetyStatus &&
                    (!d.safetyStatus.dietAllowed || d.safetyStatus.allergenConflict);
                  return (
                    <div
                      key={d.id}
                      className="rounded-2xl border border-[#e6e6eb] bg-white p-3 flex items-center gap-3"
                    >
                      <img
                        src={d.imageUrl || FALLBACK_DISH}
                        alt={d.name}
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).src = FALLBACK_DISH;
                        }}
                        className="h-16 w-16 rounded-xl object-cover shrink-0 bg-[#f4f4f6]"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-extrabold text-[#141418] truncate">
                            {d.name}
                          </span>
                          {d.jainFriendly && (
                            <span className="rounded bg-emerald-100 text-emerald-800 px-1.5 py-0.5 text-[9px] font-extrabold">
                              JAIN
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 text-[11px] text-[#52525c] flex flex-wrap items-center gap-1.5">
                          <span className="font-mono font-bold text-[#141418]">₹{d.price}</span>
                          <span>· {d.prepMinutes}m prep</span>
                          <span>· {d.vegType}</span>
                          {d.allergens.length > 0 && (
                            <span className="text-amber-700">· {d.allergens.join(', ')}</span>
                          )}
                        </div>
                        {blocked && (
                          <div className="mt-1 inline-flex items-center gap-1 text-[10.5px] font-bold text-red-600">
                            <ShieldAlert className="h-3 w-3" />
                            <span>
                              {!d.safetyStatus?.dietAllowed
                                ? `Blocked by ${user.diet.toUpperCase()} diet`
                                : `Allergen conflict: ${d.safetyStatus?.conflicts.join(', ')}`}
                            </span>
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onToggleFavorite(d.id)}
                          className="h-8 w-8 rounded-lg border border-[#e6e6eb] flex items-center justify-center cursor-pointer"
                          aria-label="Toggle favorite"
                        >
                          <Heart
                            className={`h-3.5 w-3.5 ${
                              d.isFavorite ? 'fill-[#FF2E43] text-[#FF2E43]' : 'text-[#52525c]'
                            }`}
                          />
                        </button>
                        <button
                          type="button"
                          disabled={Boolean(blocked || !selected.isOpen)}
                          onClick={() => onAddToCart(d)}
                          className="inline-flex items-center gap-1 rounded-xl bg-[#FF2E43] hover:bg-[#E11D33] disabled:bg-[#d4d4dc] disabled:cursor-not-allowed px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>Add</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
