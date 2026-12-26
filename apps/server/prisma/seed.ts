import 'dotenv/config';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { prisma, disconnectPrisma } from '../src/db.js';

interface SeedRestaurant {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  description: string;
  lat: number;
  lng: number;
  rating: number;
  openHours: string;
  isOpen: boolean;
  priceBand: string;
}

interface SeedDish {
  id: string;
  restaurantId: string;
  name: string;
  vegType: string;
  jainFriendly: boolean;
  spiceLevel: string;
  allergens: string;
  price: number;
  prepMinutes: number;
  rating: number;
}

export async function seedCatalog(): Promise<{ restaurants: number; dishes: number }> {
  const dataDir = resolve(import.meta.dirname, '..', '..', '..', 'data', 'twiggy_genie_v1');
  const restaurants = JSON.parse(
    readFileSync(resolve(dataDir, 'restaurants.json'), 'utf8'),
  ) as SeedRestaurant[];
  const dishes = JSON.parse(readFileSync(resolve(dataDir, 'dishes.json'), 'utf8')) as SeedDish[];

  // Upsert restaurants in batches
  const restBatch = 30;
  for (let i = 0; i < restaurants.length; i += restBatch) {
    const slice = restaurants.slice(i, i + restBatch);
    await prisma.$transaction(
      slice.map((r) =>
        prisma.restaurant.upsert({
          where: { id: r.id },
          update: {
            name: r.name,
            city: r.city,
            cuisine: r.cuisine,
            description: r.description,
            lat: r.lat,
            lng: r.lng,
            rating: r.rating,
            openHours: r.openHours,
            isOpen: r.isOpen,
            priceBand: r.priceBand,
          },
          create: r,
        }),
      ),
    );
  }

  // Upsert dishes in chunks for speed & idempotency across SQLite + PostgreSQL
  const existingCount = await prisma.dish.count();
  if (existingCount === dishes.length) {
    return { restaurants: restaurants.length, dishes: existingCount };
  }

  const dishBatch = 100;
  for (let i = 0; i < dishes.length; i += dishBatch) {
    const slice = dishes.slice(i, i + dishBatch);
    await prisma.$transaction(
      slice.map((d) =>
        prisma.dish.upsert({
          where: { id: d.id },
          update: {
            restaurantId: d.restaurantId,
            name: d.name,
            vegType: d.vegType,
            jainFriendly: d.jainFriendly,
            spiceLevel: d.spiceLevel,
            allergens: d.allergens,
            price: d.price,
            prepMinutes: d.prepMinutes,
            rating: d.rating,
          },
          create: d,
        }),
      ),
    );
  }

  return { restaurants: restaurants.length, dishes: dishes.length };
}

const isDirectRun =
  process.argv[1] && resolve(process.argv[1]) === resolve(import.meta.filename);

if (isDirectRun) {
  seedCatalog()
    .then((res) => {
      console.log(`[seed] Upserted ${res.restaurants} restaurants and ${res.dishes} dishes.`);
    })
    .catch((err) => {
      console.error('[seed] Failed:', err);
      process.exit(1);
    })
    .finally(() => disconnectPrisma());
}
