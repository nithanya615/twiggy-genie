'use client';

import React from 'react';
import { Heart, Plus, Clock, Star, ShieldAlert } from 'lucide-react';
import type { DishDTO } from '@/types/twiggy';

interface InChatDishCardsProps {
  dishes: DishDTO[];
  onAddToCart: (dish: DishDTO) => void;
  onToggleFavorite: (dishId: string) => void;
}

const FALLBACK_IMG =
  'https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=640&q=80';

export function InChatDishCards({
  dishes,
  onAddToCart,
  onToggleFavorite,
}: InChatDishCardsProps) {
  if (!dishes || dishes.length === 0) return null;

  return (
    <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
      {dishes.slice(0, 3).map((dish) => {
        const blocked =
          dish.safetyStatus &&
          (!dish.safetyStatus.dietAllowed || dish.safetyStatus.allergenConflict);

        return (
          <div
            key={dish.id}
            className="group rounded-2xl border border-[#e6e6eb] bg-white overflow-hidden shadow-xs hover:shadow-md transition-all flex flex-col"
          >
            <div className="relative aspect-[16/10] w-full bg-[#f4f4f6] overflow-hidden">
              <img
                src={dish.imageUrl || FALLBACK_IMG}
                alt={dish.name}
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).src = FALLBACK_IMG;
                }}
                className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
              />
              <button
                type="button"
                aria-label={dish.isFavorite ? 'Remove favorite' : 'Add to favorites'}
                onClick={() => onToggleFavorite(dish.id)}
                className="absolute top-2 right-2 h-7 w-7 rounded-full bg-white/90 hover:bg-white flex items-center justify-center shadow-sm cursor-pointer"
              >
                <Heart
                  className={`h-3.5 w-3.5 ${
                    dish.isFavorite ? 'fill-[#FF2E43] text-[#FF2E43]' : 'text-[#52525c]'
                  }`}
                />
              </button>
              <div className="absolute bottom-2 left-2 flex items-center gap-1">
                <span
                  className={`rounded-md px-1.5 py-0.5 text-[9.5px] font-extrabold uppercase tracking-wide shadow-xs ${
                    dish.vegType === 'veg'
                      ? 'bg-emerald-600 text-white'
                      : dish.vegType === 'egg'
                        ? 'bg-amber-500 text-white'
                        : 'bg-red-600 text-white'
                  }`}
                >
                  {dish.jainFriendly ? 'Jain' : dish.vegType}
                </span>
              </div>
            </div>

            <div className="p-2.5 flex flex-col flex-1">
              <div className="text-xs font-extrabold text-[#141418] line-clamp-1">
                {dish.name}
              </div>
              <div className="text-[11px] text-[#52525c] line-clamp-1 mt-0.5">
                {dish.restaurantName || dish.restaurantId}
              </div>

              <div className="mt-1.5 flex items-center gap-2 text-[10.5px] text-[#52525c]">
                <span className="inline-flex items-center gap-0.5 font-semibold text-amber-700">
                  <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                  {dish.rating}
                </span>
                {dish.etaMinutes !== undefined && (
                  <span className="inline-flex items-center gap-0.5">
                    <Clock className="h-3 w-3" />
                    {dish.etaMinutes}m
                  </span>
                )}
              </div>

              {dish.allergens.length > 0 && (
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {dish.allergens.slice(0, 3).map((a) => (
                    <span
                      key={a}
                      className="rounded bg-[#f4f4f6] px-1.5 py-0.5 text-[9.5px] font-medium text-[#52525c]"
                    >
                      {a}
                    </span>
                  ))}
                </div>
              )}

              <div className="mt-auto pt-2.5 flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-extrabold text-[#141418]">
                  ₹{dish.price}
                </span>
                <button
                  type="button"
                  disabled={Boolean(blocked || dish.restaurantIsOpen === false)}
                  onClick={() => onAddToCart(dish)}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#FF2E43] hover:bg-[#E11D33] disabled:bg-[#d4d4dc] disabled:cursor-not-allowed px-2.5 py-1 text-[11px] font-bold text-white transition-colors cursor-pointer"
                >
                  {blocked ? (
                    <>
                      <ShieldAlert className="h-3 w-3" />
                      <span>Blocked</span>
                    </>
                  ) : (
                    <>
                      <Plus className="h-3 w-3" />
                      <span>Add</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
