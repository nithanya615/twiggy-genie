import 'dotenv/config';
import { resolve } from 'node:path';
import bcrypt from 'bcryptjs';
import { CITY_COORDINATES } from '@twiggy/shared';
import { prisma, disconnectPrisma } from '../src/db.js';

export async function seedDemoUsers(): Promise<void> {
  const isProd = process.env.NODE_ENV === 'production';
  const allowDemo = process.env.TWIGGY_ENABLE_DEMO_SEED === 'true' || !isProd;
  if (!allowDemo) {
    console.log('[seed:demo] Refusing to seed public demo credentials in production.');
    return;
  }

  const demoPasswordHash = await bcrypt.hash('TwiggyDemo2026!', 10);
  const demoUser = await prisma.user.upsert({
    where: { email: 'demo@twiggy.app' },
    update: {},
    create: {
      email: 'demo@twiggy.app',
      passwordHash: demoPasswordHash,
      name: 'Aarav Demo',
      city: 'Bengaluru',
      address: CITY_COORDINATES.Bengaluru.defaultArea,
      lat: CITY_COORDINATES.Bengaluru.lat,
      lng: CITY_COORDINATES.Bengaluru.lng,
      diet: 'veg',
      allergens: JSON.stringify(['peanut']),
      defaultBudget: 500,
      role: 'USER',
    },
  });

  const adminEmail = process.env.TWIGGY_DEMO_ADMIN_EMAIL || 'admin@twiggy.app';
  const adminPassword = process.env.TWIGGY_DEMO_ADMIN_PASSWORD || 'TwiggyAdmin2026!';
  const adminPasswordHash = await bcrypt.hash(adminPassword, 10);

  await prisma.user.upsert({
    where: { email: adminEmail },
    update: { role: 'ADMIN' },
    create: {
      email: adminEmail,
      passwordHash: adminPasswordHash,
      name: 'Twiggy Ops Admin',
      city: 'Bengaluru',
      address: 'MG Road Ops Hub, Bengaluru',
      lat: CITY_COORDINATES.Bengaluru.lat,
      lng: CITY_COORDINATES.Bengaluru.lng,
      diet: 'veg',
      allergens: '[]',
      defaultBudget: 1500,
      role: 'ADMIN',
    },
  });

  // Ensure default simulator setting exists
  await prisma.appSetting.upsert({
    where: { key: 'simulatorEnabled' },
    update: {},
    create: { key: 'simulatorEnabled', value: 'true' },
  });

  // Seed one historical delivered order + one active order for a rich first-load experience
  const existingOrders = await prisma.order.count({ where: { userId: demoUser.id } });
  if (existingOrders === 0) {
    const sampleRest = await prisma.restaurant.findFirst({
      where: { city: 'Bengaluru', isOpen: true },
      include: { dishes: { where: { vegType: 'veg' }, take: 2 } },
    });
    if (sampleRest && sampleRest.dishes.length > 0) {
      const items = sampleRest.dishes.map((d) => ({
        dishId: d.id,
        name: d.name,
        quantity: 1,
        unitPrice: d.price,
        lineTotal: d.price,
        vegType: d.vegType,
        jainFriendly: d.jainFriendly,
        allergens: d.allergens,
        prepMinutes: d.prepMinutes,
      }));
      const subtotal = items.reduce((s, i) => s + i.lineTotal, 0);
      const total = subtotal + 29 + Math.round(subtotal * 0.05);

      const delivered = await prisma.order.create({
        data: {
          userId: demoUser.id,
          restaurantId: sampleRest.id,
          itemsJson: JSON.stringify(items),
          totalAmount: total,
          status: 'DELIVERED',
          etaMinutes: 28,
          manualOverride: true,
          source: 'GENIE',
          paymentMethod: 'UPI',
          paymentStatus: 'PAID',
          transactionId: 'TXN_DEMO_0001',
          createdAt: new Date(Date.now() - 1000 * 60 * 60 * 18),
        },
      });
      await prisma.orderEvent.createMany({
        data: [
          { orderId: delivered.id, status: 'PLACED', message: 'Order placed via Genie', metadataJson: '{}' },
          { orderId: delivered.id, status: 'ACCEPTED', message: 'Restaurant accepted order', metadataJson: '{}' },
          { orderId: delivered.id, status: 'PREPARING', message: 'Kitchen started preparing your dishes', metadataJson: '{}' },
          { orderId: delivered.id, status: 'OUT_FOR_DELIVERY', message: 'Rider picked up your order', metadataJson: '{}' },
          { orderId: delivered.id, status: 'DELIVERED', message: 'Order delivered cleanly at doorstep', metadataJson: '{}' },
        ],
      });

      await prisma.favoriteDish.upsert({
        where: { userId_dishId: { userId: demoUser.id, dishId: sampleRest.dishes[0]!.id } },
        update: {},
        create: { userId: demoUser.id, dishId: sampleRest.dishes[0]!.id },
      });
    }
  }

  console.log(`[seed:demo] Ready: demo@twiggy.app (USER) and ${adminEmail} (ADMIN).`);
}

const isDirectRun =
  process.argv[1] && resolve(process.argv[1]) === resolve(import.meta.filename);

if (isDirectRun) {
  seedDemoUsers()
    .catch((err) => {
      console.error('[seed:demo] Failed:', err);
      process.exit(1);
    })
    .finally(() => disconnectPrisma());
}
