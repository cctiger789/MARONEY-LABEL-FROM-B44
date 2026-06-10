import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient | undefined };

function createPrismaClient() {
  // During build / static generation with dummy DATABASE_URL we return a proxy to avoid
  // Prisma 7+ "client" engine adapter requirement crashing page data collection.
  if (!process.env.DATABASE_URL || process.env.DATABASE_URL.includes('dummy')) {
    return new Proxy({} as PrismaClient, {
      get() {
        return () => Promise.resolve([]);
      },
    }) as PrismaClient;
  }
  return new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  });
}

export const prisma =
  globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;
