import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { SEED_OPTIONS } from '@/lib/pricing';

// Public endpoint for the option catalog.
// Falls back to seed data when DB is unavailable (demo / no-DB mode).
export async function GET() {
  try {
    // Try DB first
    const dbOptions = await prisma.option.findMany({
      where: { active: true },
      orderBy: [{ oem: 'asc' }, { code: 'asc' }],
    });

    if (dbOptions && dbOptions.length > 0) {
      return NextResponse.json({ options: dbOptions, source: 'db' });
    }
  } catch (e) {
    // DB not available or error — graceful fallback
  }

  // Fallback to in-memory seed (always works)
  return NextResponse.json({ options: SEED_OPTIONS, source: 'seed' });
}
