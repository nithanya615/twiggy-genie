
import 'dotenv/config';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { prisma, disconnectPrisma } from '../src/db.js';

const dataDir = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../../../data/twiggy_genie_v1',
);

async function seedCatalog() {
  const restaurants = JSON.parse(
    readFileSync(resolve(dataDir, 'restaurants.json'), 'utf8'),
  );

  const dishes = JSON.parse(
    readFileSync(resolve(dataDir, 'dishes.json'), 'utf8'),
  );

  console.log(`[seed] Found ${restaurants.length} restaurants.`);
  console.log(`[seed] Found ${dishes.length} dishes.`);

  // Import restaurants
  for (let i = 0; i < restaurants.length; i += 30) {
    const batch = restaurants.slice(i, i + 30);

    await prisma.$transaction(
      batch.map((r: any) =>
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
            openHours: r.open_hours,
            isOpen: r.is_open,
            priceBand: String(r.price_band),
          },
          create: {
            id: r.id,
            name: r.name,
            city: r.city,
            cuisine: r.cuisine,
            description: r.description,
            lat: r.lat,
            lng: r.lng,
            rating: r.rating,
            openHours: r.open_hours,
            isOpen: r.is_open,
            priceBand: String(r.price_band),
          },
        }),
      ),
    );

    console.log(`[seed] Restaurants: ${Math.min(i + 30, restaurants.length)}/${restaurants.length}`);
  }

  // Import dishes
  for (let i = 0; i < dishes.length; i += 100) {
    const batch = dishes.slice(i, i + 100);

    await prisma.$transaction(
      batch.map((d: any) =>
        prisma.dish.upsert({
          where: { id: d.id },
          update: {
            restaurantId: d.restaurant_id,
            name: d.name,
            vegType: d.veg_type,
            jainFriendly: d.jain_friendly,
            spiceLevel: String(d.spice_level),
            allergens: JSON.stringify(d.allergens ?? []),
            price: d.price,
            prepMinutes: d.prep_minutes,
            rating: d.rating,
          },
          create: {
            id: d.id,
            restaurantId: d.restaurant_id,
            name: d.name,
            vegType: d.veg_type,
            jainFriendly: d.jain_friendly,
            spiceLevel: String(d.spice_level),
            allergens: JSON.stringify(d.allergens ?? []),
            price: d.price,
            prepMinutes: d.prep_minutes,
            rating: d.rating,
          },
        }),
      ),
    );

    console.log(`[seed] Dishes: ${Math.min(i + 100, dishes.length)}/${dishes.length}`);
  }

  console.log('[seed] Import completed successfully!');
}

seedCatalog()
  .catch((error) => {
    console.error('[seed] Import failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectPrisma();
  });
