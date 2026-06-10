/**
 * Database Seed — GM-centric Monroney options + destination charges
 * Run with: npm run db:seed
 * (requires DATABASE_URL pointing at a live Postgres)
 */
import { prisma } from '../lib/prisma';
import { SEED_OPTIONS } from '../lib/pricing';

async function main() {
  console.log('Seeding Maroney Label database (independent, no Base44)...');

  // Options (rich fields for bettered database)
  await prisma.option.deleteMany({});
  await prisma.option.createMany({
    data: SEED_OPTIONS.map((o) => ({
      oem: o.oem || 'GM',
      code: o.code,
      name: o.name,
      price: o.price,
      description: o.description || null,
      category: o.category || null,
      yearFrom: o.yearFrom || null,
      yearTo: o.yearTo || null,
      applicableMakes: o.applicableMakes || null,
      sortOrder: 100,
      active: true,
    })),
  });
  console.log(`Seeded ${SEED_OPTIONS.length} factory options (with categories & applicability).`);

  // Destination charges (historical + modern) — used as reference / future lookup
  await prisma.destinationCharge.deleteMany({});
  const dests = [
    { make: 'Chevrolet', year: null, amount: 995 },
    { make: 'GMC', year: null, amount: 995 },
    { make: 'Ford', year: null, amount: 1195 },
    { make: 'Ram', year: null, amount: 1495 },
    { make: 'Chevrolet', year: 2002, amount: 625 },
    { make: 'GMC', year: 2002, amount: 625 },
    { make: 'Chevrolet', year: 2018, amount: 1195 },
    { make: 'Ford', year: 2019, amount: 1195 },
  ];
  await prisma.destinationCharge.createMany({ data: dests });
  console.log('Seeded destination charges.');

  // Demo admin user (optional)
  const admin = await prisma.user.upsert({
    where: { email: 'admin@maroney.test' },
    update: { isAdmin: true, credits: 999 },
    create: { email: 'admin@maroney.test', name: 'Admin', isAdmin: true, credits: 999 },
  });
  console.log('Admin user ready:', admin.email);

  console.log('Seed complete.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
