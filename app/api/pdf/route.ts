import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { prisma } from '@/lib/prisma';
import { generateMonroneyPdf } from '@/lib/pdf';
import { SEED_OPTIONS } from '@/lib/pricing';
import type { LabelConfig } from '@/types';

export async function POST(req: NextRequest) {
  const session = await getServerSession();
  if (!session?.user?.email) {
    return NextResponse.json({ error: 'Sign in required to generate PDF' }, { status: 401 });
  }

  const user = await prisma.user.findUnique({ where: { email: session.user.email } });
  if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

  const body = await req.json();

  // --- REPRINT PATH (from history / dashboard): no new credit consumption ---
  if (body.labelId) {
    const existing = await prisma.label.findUnique({
      where: { id: body.labelId },
      include: { user: true },
    });

    if (!existing || existing.userId !== user.id) {
      return NextResponse.json({ error: 'Label not found or access denied' }, { status: 404 });
    }

    // Reconstruct config from stored snapshot
    const selectedCodes: string[] = (() => {
      try { return JSON.parse(existing.optionsJson || '[]'); } catch { return []; }
    })();

    const reprintConfig: LabelConfig = {
      vin: existing.vin || undefined,
      year: existing.year,
      make: existing.make,
      model: existing.model,
      trim: existing.trim || undefined,
      engine: existing.engine || undefined,
      drivetrain: existing.drivetrain || undefined,
      bodyStyle: existing.bodyStyle || undefined,
      exteriorColor: existing.exteriorColor || undefined,
      interiorColor: existing.interiorColor || undefined,
      baseMsrp: existing.baseMsrp,
      selectedOptionCodes: selectedCodes,
      dealerName: existing.dealerName || undefined,
      dealerPhone: existing.dealerPhone || undefined,
      dealerAddress: existing.dealerAddress || undefined,
      template: existing.template || 'gm_2000s',
    };

    const dealer = {
      name: existing.dealerName || undefined,
      phone: existing.dealerPhone || undefined,
      address: existing.dealerAddress || undefined,
    };

    try {
      const pdfBuffer = await generateMonroneyPdf(reprintConfig, SEED_OPTIONS, dealer);
      return new Response(new Uint8Array(pdfBuffer), {
        status: 200,
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `attachment; filename="Monroney-${existing.year}-${existing.make}-${existing.model}.pdf"`,
          'Cache-Control': 'no-store',
        },
      });
    } catch (err: any) {
      console.error('Reprint PDF generation failed', err);
      return NextResponse.json({ error: 'PDF generation failed: ' + err.message }, { status: 500 });
    }
  }

  // --- NEW GENERATION PATH ---
  const config: LabelConfig = body.config;

  if (!config || !config.year || !config.make || !config.model) {
    return NextResponse.json({ error: 'Invalid label configuration' }, { status: 400 });
  }

  // Consume credit (demo: allow if >0 or admin)
  if (user.credits < 1 && !user.isAdmin) {
    return NextResponse.json({ error: 'No credits remaining. Purchase a label credit to continue.' }, { status: 402 });
  }

  // Create persistent Label record
  const label = await prisma.label.create({
    data: {
      userId: user.id,
      vin: config.vin || null,
      year: Number(config.year),
      make: config.make,
      model: config.model,
      trim: config.trim || null,
      engine: config.engine || null,
      drivetrain: config.drivetrain || null,
      bodyStyle: config.bodyStyle || null,
      exteriorColor: config.exteriorColor || null,
      interiorColor: config.interiorColor || null,
      baseMsrp: config.baseMsrp,
      destinationCharge: 625,
      optionsJson: JSON.stringify(config.selectedOptionCodes || []),
      totalMsrp: config.baseMsrp + 625 + (body.selectedTotal || 0),
      dealerName: config.dealerName || null,
      dealerPhone: config.dealerPhone || null,
      dealerAddress: config.dealerAddress || null,
      template: config.template || 'gm_2000s',
    },
  });

  if (!user.isAdmin) {
    await prisma.user.update({ where: { id: user.id }, data: { credits: { decrement: 1 } } });
  }

  try {
    const dealer = {
      name: config.dealerName,
      phone: config.dealerPhone,
      address: config.dealerAddress,
    };
    const pdfBuffer = await generateMonroneyPdf(config, SEED_OPTIONS, dealer);

    // Best-effort: could track download counts if schema extended
    await prisma.label.update({ where: { id: label.id }, data: {} }).catch(() => {});

    return new Response(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="Monroney-${config.year}-${config.make}-${config.model}.pdf"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (err: any) {
    console.error('PDF generation failed', err);
    return NextResponse.json({ error: 'PDF generation failed: ' + err.message }, { status: 500 });
  }
}
