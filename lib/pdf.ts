/**
 * PDF Generation — Pixel-perfect OEM Monroney via React + Puppeteer
 * Uses the exact same <MonroneyLabel> component for forensic layout fidelity.
 *
 * Strategy:
 *  - Render component to static HTML (ReactDOMServer)
 *  - Wrap with full document + critical CSS (Tailwind + monroney rules)
 *  - puppeteer-core + @sparticuz/chromium for Vercel + local compatibility
 *  - High DPI, accurate print CSS
 */

import React from 'react';
import puppeteer, { Browser } from 'puppeteer-core';
import chromium from '@sparticuz/chromium';
import type { LabelConfig, OptionItem } from '../types';

// Dynamic import to satisfy Next.js/Turbopack server component rules for react-dom/server
async function renderLabelToHtml(config: LabelConfig, options: OptionItem[], dealer?: any) {
  const { renderToStaticMarkup } = await import('react-dom/server');
  // Import the label component (no 'use client' directive)
  const MonroneyLabel = (await import('../components/MonroneyLabel')).default;
  const labelElement = React.createElement(MonroneyLabel as any, { config, options, dealer, forPrint: true });
  return renderToStaticMarkup(labelElement);
}

let browserPromise: Promise<Browser> | null = null;

async function getBrowser(): Promise<Browser> {
  if (browserPromise) return browserPromise;

  const isProd = process.env.NODE_ENV === 'production';
  const executablePath = await chromium.executablePath();

  browserPromise = puppeteer.launch({
    args: chromium.args,
    executablePath: executablePath || process.env.PUPPETEER_EXECUTABLE_PATH,
    headless: true,
  });

  return browserPromise;
}

export async function generateMonroneyPdf(
  config: LabelConfig,
  options: OptionItem[],
  dealer?: { name?: string; phone?: string; address?: string }
): Promise<Buffer> {
  const labelHtml = await renderLabelToHtml(config, options, dealer);

  // Self-contained document with critical styles (no external network)
  const fullHtml = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Monroney Label ${config.year} ${config.make} ${config.model}</title>
  <style>
    @page { size: 8.5in 11in; margin: 0.4in; }
    html, body { margin:0; padding:0; background:#f8f9fa; font-family: Arial, Helvetica, system-ui, sans-serif; }
    ${CRITICAL_MONRONEY_CSS}
    .page { width: 8.5in; padding: 0.25in; box-sizing: border-box; }
  </style>
</head>
<body>
  <div class="page">${labelHtml}</div>
</body>
</html>`;

  const browser = await getBrowser();
  const page = await browser.newPage();

  await page.setContent(fullHtml, { waitUntil: 'load' });
  await page.emulateMediaType('print');

  const pdf = await page.pdf({
    format: 'letter',
    printBackground: true,
    preferCSSPageSize: true,
    margin: { top: '0.3in', right: '0.3in', bottom: '0.3in', left: '0.3in' },
  });

  await page.close();
  // Note: we intentionally do NOT close the browser (reuse for speed across requests)

  return Buffer.from(pdf);
}

// Extracted critical CSS (subset of globals.css + label rules for self-contained PDF)
const CRITICAL_MONRONEY_CSS = `
.monroney-label { width:100%; max-width:820px; margin:0 auto; background:#fff; color:#000; font-family:Arial,Helvetica,"Helvetica Neue",system-ui,sans-serif; font-size:12px; line-height:1.25; border:3px solid #000; overflow:hidden; }
.monroney-header { background:#1a3560; color:#fff; padding:8px 12px 6px; display:flex; justify-content:space-between; align-items:flex-end; }
.monroney-header.gmc { background:#0f294f; }
.monroney-header.ford { background:#003478; }
.monroney-header.ram { background:#1c2a4a; }
.monroney-brand { font-size:22px; font-weight:900; letter-spacing:2.5px; line-height:1; text-transform:uppercase; }
.monroney-brand-sub { font-size:7px; letter-spacing:2.5px; color:#c0c8d8; text-transform:uppercase; margin-top:1px; }
.monroney-vin-bar { background:#e8eef8; border-bottom:2px solid #1a3560; border-top:1px solid #b0bbcc; padding:5px 12px; display:flex; justify-content:space-between; align-items:center; font-size:8px; }
.monroney-vin { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace; letter-spacing:1.8px; font-size:9.5px; font-weight:700; }
.monroney-powertrain { background:#1a3560; color:#c0d0e8; padding:3px 12px; font-size:7.5px; letter-spacing:0.4px; display:flex; gap:14px; flex-wrap:wrap; }
.monroney-powertrain.gmc { background:#0f294f; }
.monroney-powertrain.ford { background:#003478; }
.monroney-powertrain.ram { background:#1c2a4a; }
.monroney-body { display:flex; border-bottom:1px solid #ccc; }
.monroney-col { flex:1; padding:6px 9px; font-size:7.5px; border-right:1.5px solid #ccc; }
.monroney-col:last-child { border-right:none; flex:0 0 168px; }
.monroney-section-title { font-size:7.5px; font-weight:900; text-transform:uppercase; letter-spacing:1px; border-bottom:2px solid #1a3560; padding-bottom:2px; margin-bottom:3px; color:#1a3560; }
.monroney-equip-item { padding:1px 0; display:flex; gap:3px; border-bottom:1px dotted #e5e5e5; font-size:7.5px; }
.monroney-option-row { display:flex; justify-content:space-between; padding:1px 0; border-bottom:1px dotted #ccc; }
.monroney-price-box { margin-top:6px; border:2px solid #1a3560; }
.monroney-price-header { background:#1a3560; color:#fff; font-size:7.5px; font-weight:700; text-align:center; padding:3px 4px; letter-spacing:0.8px; text-transform:uppercase; }
.monroney-price-row { display:flex; justify-content:space-between; padding:2px 6px; font-size:8.5px; border-top:1px solid #d0d8e8; }
.monroney-price-row.bold { font-weight:700; background:#e8eef8; font-size:9px; }
.monroney-epa { border-top:2px solid #1a3560; border-bottom:2px solid #1a3560; display:flex; background:#fff; }
.monroney-epa-side { background:#e8eef8; padding:6px 8px; display:flex; align-items:center; gap:8px; font-size:7px; }
.monroney-epa-vertical { writing-mode:vertical-rl; transform:rotate(180deg); font-weight:900; letter-spacing:1px; color:#1a3560; font-size:7px; white-space:nowrap; }
.monroney-mpg { text-align:center; font-size:26px; font-weight:900; line-height:1; }
.monroney-mpg-label { font-size:6.5px; text-transform:uppercase; letter-spacing:0.5px; color:#555; }
.monroney-epa-notes { flex:1; padding:5px 8px; border-left:1px solid #ccc; font-size:6.2px; line-height:1.35; color:#444; }
.monroney-barcode-area { min-width:78px; padding:5px 6px; border-left:1px solid #ccc; display:flex; flex-direction:column; align-items:center; justify-content:center; font-size:6px; }
.monroney-safety { background:#f8f8f8; border-bottom:1px solid #ccc; padding:4px 10px; font-size:7px; display:flex; justify-content:space-between; align-items:center; }
.monroney-warranty { padding:4px 10px; font-size:7px; border-bottom:1px solid #ccc; }
.monroney-disclaimer { background:#f0f0f0; border-top:1px solid #ccc; padding:5px 10px; font-size:6.2px; text-align:center; line-height:1.4; color:#444; }
.monroney-disclaimer strong { color:#9f1c1c; font-weight:700; }
.monroney-dealer { background:#fafafa; padding:4px 10px; font-size:7px; border-top:1px solid #ddd; color:#333; }
`;
