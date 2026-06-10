import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { prisma } from '@/lib/prisma';

// Very lightweight admin guard (expand with proper RBAC later)
async function requireAdmin() {
  const session = await getServerSession();
  const email = session?.user?.email;
  if (!email) return null;
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user?.isAdmin) return null;
  return user;
}

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: 'Admin only' }, { status: 403 });

  const options = await prisma.option.findMany({ orderBy: { code: 'asc' } });
  return NextResponse.json({ options });
}

export async function POST(req: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: 'Admin only' }, { status: 403 });

  const body = await req.json();
  const { code, name, price, oem = 'GM' } = body;

  if (!code || !name || typeof price !== 'number') {
    return NextResponse.json({ error: 'code, name, and numeric price are required' }, { status: 400 });
  }

  const created = await prisma.option.create({
    data: {
      code: String(code).toUpperCase().trim(),
      name: String(name).trim(),
      price: Math.round(price),
      oem: String(oem).trim() || 'GM',
      active: true,
    },
  });

  return NextResponse.json({ option: created });
}
