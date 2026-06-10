'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useSession, signIn, signOut } from 'next-auth/react';
import { Download, CreditCard, LogIn, LogOut, RefreshCw, Save, AlertTriangle } from 'lucide-react';
import MonroneyLabel from '@/components/MonroneyLabel';
import type { LabelConfig, OptionItem } from '@/types';
import { calculateTotalMsrp, getBaseMsrpForModel, getDestinationFor, filterOptionsForVehicle, groupOptionsByCategory } from '@/lib/pricing';
import { buildDefaultConfigFromVIN, decodeVIN, isValidVINFormat } from '@/lib/vin';

// Dynamic options — loaded from DB when available, falls back to high-quality seed
let OPTIONS: OptionItem[] = [];

async function loadOptions(): Promise<OptionItem[]> {
  try {
    const res = await fetch('/api/options', { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.options) && data.options.length > 0) {
        return data.options;
      }
    }
  } catch {}
  // Fallback to seed (imported dynamically to avoid bundling issues)
  const mod = await import('@/lib/pricing');
  return mod.SEED_OPTIONS;
}

export default function BuilderPage() {
  const { data: session, status } = useSession();
  const user = session?.user as any;
  const isAuthed = !!user;
  const credits = user?.credits ?? 0;

  const [config, setConfig] = useState<LabelConfig>({
    year: 2002,
    make: 'Chevrolet',
    model: 'S-10',
    trim: 'LS',
    engine: '2.2L 4-Cyl (120hp)',
    transmission: '5-Speed Manual / 4L60E Automatic',
    drivetrain: 'RWD',
    bodyStyle: 'Regular Cab',
    exteriorColor: 'Summit White',
    interiorColor: 'Graphite',
    baseMsrp: 14595,
    destinationCharge: 625,
    selectedOptionCodes: [],
    dealerName: 'Maroney Motors',
    dealerPhone: '(555) 867-5309',
    dealerAddress: '123 Classic Truck Lane, Detroit, MI',
    mpgCity: 16,
    mpgHwy: 21,
    fuelType: 'Gasoline',
  });

  const [vinInput, setVinInput] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [myLabels, setMyLabels] = useState<any[]>([]);
  const [showBuy, setShowBuy] = useState(false);
  const [localCredits, setLocalCredits] = useState<number | null>(null); // optimistic / refreshed credits
  const [options, setOptions] = useState<OptionItem[]>([]);
  // Options UI filters (bettered DB/labels experience)
  const [optSearch, setOptSearch] = useState('');
  const [optOemFilter, setOptOemFilter] = useState<'ALL' | 'GM' | 'Ford' | 'Ram'>('ALL');
  const [showAdvanced, setShowAdvanced] = useState(false);

  const displayedCredits = localCredits ?? credits;

  const selectedOptions = useMemo(
    () => options.filter((o) => config.selectedOptionCodes.includes(o.code)),
    [options, config.selectedOptionCodes]
  );

  const destination = useMemo(
    () => (typeof config.destinationCharge === 'number' ? config.destinationCharge : getDestinationFor(config.make, Number(config.year))),
    [config.destinationCharge, config.make, config.year]
  );
  const totalMsrp = useMemo(
    () => calculateTotalMsrp(config.baseMsrp, selectedOptions, config.selectedOptionCodes, destination),
    [config.baseMsrp, selectedOptions, config.selectedOptionCodes, destination]
  );

  // Live decode on VIN paste / change
  useEffect(() => {
    if (vinInput.length >= 10) {
      const decoded = decodeVIN(vinInput);
      if (decoded.isValid && decoded.year) {
        const partial = buildDefaultConfigFromVIN(vinInput);
        setConfig((prev) => ({
          ...prev,
          ...partial,
          vin: vinInput.toUpperCase(),
          baseMsrp: partial.baseMsrp || prev.baseMsrp,
        }));
      }
    }
  }, [vinInput]);

  const update = (patch: Partial<LabelConfig>) => setConfig((c) => ({ ...c, ...patch }));

  const toggleOption = (code: string) => {
    setConfig((c) => {
      const has = c.selectedOptionCodes.includes(code);
      return {
        ...c,
        selectedOptionCodes: has
          ? c.selectedOptionCodes.filter((c) => c !== code)
          : [...c.selectedOptionCodes, code],
      };
    });
  };

  const handleVIN = (v: string) => {
    const clean = v.toUpperCase().slice(0, 17);
    setVinInput(clean);
    update({ vin: clean });
  };

  const loadMyLabels = async () => {
    if (!isAuthed) return;
    try {
      const res = await fetch('/api/labels');
      if (res.ok) {
        const data = await res.json();
        setMyLabels(data.labels || []);
        if (typeof data.credits === 'number') setLocalCredits(data.credits);
      }
    } catch {}
  };

  useEffect(() => {
    // Load live options (DB or seed fallback)
    loadOptions().then(setOptions).catch(() => {});

    if (isAuthed) loadMyLabels();
    // seed initial local credits from session when available
    if (typeof credits === 'number' && localCredits === null) {
      setLocalCredits(credits);
    }

    // Handle return from successful Stripe checkout
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('success') === '1') {
        // Webhook should have credited the user; refresh
        setTimeout(() => {
          loadMyLabels();
          // clear query param without reload
          window.history.replaceState({}, '', '/builder');
          const el = document.createElement('div');
          el.textContent = '✓ Payment successful — credits updated';
          el.className = 'fixed bottom-4 left-1/2 -translate-x-1/2 bg-emerald-600 text-white text-xs px-4 py-2 rounded shadow';
          document.body.appendChild(el);
          setTimeout(() => el.remove(), 2800);
        }, 800);
      }
    }
  }, [isAuthed, credits]);

  const handleGeneratePDF = async () => {
    if (!isAuthed) {
      // Frictionless demo sign-in
      const email = prompt('Enter your email for demo access (any email works):') || 'demo@maroney.test';
      await signIn('credentials', { email, redirect: false });
      alert('Signed in. Click Generate PDF again to consume a credit and download.');
      return;
    }

    if ((localCredits ?? credits) < 1 && !user?.isAdmin) {
      setShowBuy(true);
      // Still allow client fallback
      await downloadClientPDF();
      return;
    }

    setIsGenerating(true);
    try {
      const payload = {
        config: {
          ...config,
          selectedTotal: selectedOptions.reduce((s, o) => s + o.price, 0),
        },
      };
      const res = await fetch('/api/pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (res.status === 402) {
        setShowBuy(true);
        // Graceful fallback
        await downloadClientPDF();
        throw new Error('No credits remaining — used client preview PDF instead');
      }
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        // On any server error, still give the user a good PDF via client
        await downloadClientPDF();
        throw new Error(err.error || 'Server generation failed — delivered client preview PDF');
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Monroney-${config.year}-${config.make}-${config.model}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      // Optimistically decrement and refresh real data
      setLocalCredits((c) => (c !== null ? Math.max(0, c - 1) : 0));
      await loadMyLabels();

      // Gentle success hint
      const successMsg = document.createElement('div');
      successMsg.textContent = '✓ High-fidelity PDF downloaded (server-rendered)';
      successMsg.className = 'fixed bottom-4 right-4 bg-black text-white text-xs px-4 py-2 rounded shadow';
      document.body.appendChild(successMsg);
      setTimeout(() => successMsg.remove(), 2200);
    } catch (e: any) {
      // Errors are mostly handled with fallbacks above; show non-blocking message if needed
      if (!e.message?.includes('client preview')) {
        // only alert real unexpected issues
        console.warn(e);
      }
    } finally {
      setIsGenerating(false);
    }
  };

  const buyCredit = async () => {
    try {
      const res = await fetch('/api/checkout', { method: 'POST' });
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
      } else {
        alert('Stripe not configured. In real deployment this opens Checkout. For now, admin users have unlimited credits.');
      }
    } catch {
      alert('Payment system not fully configured in this environment. Use admin@maroney.test for testing (unlimited).');
    }
  };

  // Client-side high-fidelity fallback (works even without DB / credits)
  const downloadClientPDF = async () => {
    const { default: html2canvas } = await import('html2canvas');
    const { jsPDF } = await import('jspdf');
    const el = document.getElementById('monroney-label-root');
    if (!el) return alert('Preview not ready');

    const canvas = await html2canvas(el, { scale: 2, backgroundColor: '#ffffff' });
    const img = canvas.toDataURL('image/png');
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'letter' });
    const w = pdf.internal.pageSize.getWidth() - 40;
    const h = (canvas.height * w) / canvas.width;
    pdf.addImage(img, 'PNG', 20, 30, w, h);
    pdf.save(`Monroney-${config.year}-${config.make}-${config.model}-PREVIEW.pdf`);
  };

  return (
    <div className="min-h-screen bg-[#f8f9fa]">
      {/* Top bar */}
      <div className="border-b bg-white">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="font-black text-2xl tracking-tighter">MARONEY</div>
            <div className="text-xs px-2 py-0.5 rounded bg-black text-white font-mono tracking-[3px]">LABEL</div>
            <div className="text-[10px] text-neutral-500">OEM-FORENSIC MONRONEY REPLICAS</div>
          </div>
          <div className="flex items-center gap-3 text-sm">
            {isAuthed ? (
              <>
                <span className="text-xs px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded">Credits: <strong>{displayedCredits}</strong></span>
                <span className="text-neutral-600">{user?.email}</span>
                <button onClick={() => signOut()} className="flex items-center gap-1 px-3 py-1 border rounded hover:bg-neutral-50"><LogOut className="w-3.5 h-3.5" /> Sign out</button>
              </>
            ) : (
              <button onClick={() => signIn('credentials')} className="flex items-center gap-1 px-3 py-1 border rounded hover:bg-neutral-50"><LogIn className="w-3.5 h-3.5" /> Sign in for PDF</button>
            )}
            <a href="/" className="text-xs underline">Home</a>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="mb-6">
          <div className="inline-flex items-center gap-2 text-xs uppercase tracking-[2px] text-[#c8102e] font-semibold">Independent • No Base44 • Production Ready</div>
          <h1 className="text-4xl font-bold tracking-tighter mt-1">Monroney Label Builder</h1>
          <p className="text-neutral-600 max-w-2xl mt-2">Pixel-perfect, OEM-forensic accurate window stickers. Same React component powers live preview and print-ready PDF.</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* FORM */}
          <div className="lg:col-span-5 space-y-5">
            {/* VIN + Decode */}
            <div className="bg-white border rounded-lg p-5">
              <div className="font-semibold mb-3 flex items-center gap-2">VIN Decoder (10th digit + WMI + VDS)</div>
              <input
                value={vinInput}
                onChange={(e) => handleVIN(e.target.value)}
                placeholder="Paste 17-char VIN (e.g. 1GCCS14W612345678)"
                className="w-full font-mono border px-3 py-2 rounded text-sm tracking-[1.5px]"
                maxLength={17}
              />
              <div className="text-[10px] text-neutral-500 mt-1">Auto-decodes year, make, model family. All fields are fully editable below.</div>
            </div>

            {/* Vehicle Identity */}
            <div className="bg-white border rounded-lg p-5 space-y-4">
              <div className="font-semibold flex items-center justify-between">
                Vehicle Identity
                <span className="text-[10px] text-neutral-500 font-normal">Quick presets:</span>
              </div>
              <div className="flex flex-wrap gap-1.5 -mt-1 mb-1">
                {[
                  { label: 'S-10 2002', patch: { year: 2002, make: 'Chevrolet', model: 'S-10', trim: 'LS', engine: '2.2L 4-Cyl (120hp)', transmission: '5-Speed Manual / 4L60E Automatic', destinationCharge: 625, baseMsrp: 14595, bodyStyle: 'Regular Cab', drivetrain: 'RWD', mpgCity: 19, mpgHwy: 25 } },
                  { label: 'Silverado 1500', patch: { year: 2018, make: 'Chevrolet', model: 'Silverado 1500', trim: 'LT', engine: '5.3L V8', transmission: '6-Speed Automatic', destinationCharge: 1195, baseMsrp: 28995, bodyStyle: 'Crew Cab', drivetrain: '4WD', mpgCity: 16, mpgHwy: 22 } },
                  { label: 'Tahoe LS', patch: { year: 2016, make: 'Chevrolet', model: 'Tahoe', trim: 'LS', engine: '5.3L V8', transmission: '6-Speed Automatic', destinationCharge: 1195, baseMsrp: 38995, bodyStyle: '4-Door SUV', drivetrain: '4WD', mpgCity: 15, mpgHwy: 21 } },
                  { label: 'F-150 XLT', patch: { year: 2019, make: 'Ford', model: 'F-150', trim: 'XLT', engine: '5.0L V8', transmission: '10-Speed Automatic', destinationCharge: 1195, baseMsrp: 32995, bodyStyle: 'SuperCrew', drivetrain: '4WD', mpgCity: 17, mpgHwy: 23 } },
                ].map(p => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => update(p.patch as any)}
                    className="text-xs px-2.5 py-0.5 border rounded hover:bg-neutral-50 active:bg-neutral-100"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-neutral-500">Year</label>
                  <input type="number" value={config.year} onChange={(e) => update({ year: parseInt(e.target.value) || 2002 })} className="w-full border px-3 py-2 rounded text-sm" />
                </div>
                <div>
                  <label className="text-xs text-neutral-500">Make</label>
                  <select value={config.make} onChange={(e) => update({ make: e.target.value, model: e.target.value.includes('GMC') ? 'Jimmy' : 'S-10' })} className="w-full border px-3 py-2 rounded text-sm">
                    <option>Chevrolet</option>
                    <option>GMC</option>
                    <option>Ford</option>
                    <option>Ram</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs text-neutral-500">Model</label>
                  <input value={config.model} onChange={(e) => update({ model: e.target.value })} className="w-full border px-3 py-2 rounded text-sm" />
                </div>
                <div>
                  <label className="text-xs text-neutral-500">Trim</label>
                  <input value={config.trim || ''} onChange={(e) => update({ trim: e.target.value })} className="w-full border px-3 py-2 rounded text-sm" />
                </div>
                <div>
                  <label className="text-xs text-neutral-500">Engine</label>
                  <input value={config.engine || ''} onChange={(e) => update({ engine: e.target.value })} className="w-full border px-3 py-2 rounded text-sm" />
                </div>
                <div>
                  <label className="text-xs text-neutral-500">Transmission</label>
                  <input value={config.transmission || ''} onChange={(e) => update({ transmission: e.target.value })} className="w-full border px-3 py-2 rounded text-sm" />
                </div>
                <div>
                  <label className="text-xs text-neutral-500">Drivetrain</label>
                  <select value={config.drivetrain} onChange={(e) => update({ drivetrain: e.target.value })} className="w-full border px-3 py-2 rounded text-sm">
                    <option>RWD</option><option>4WD</option><option>AWD</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs text-neutral-500">Destination Charge</label>
                  <input type="number" value={config.destinationCharge ?? ''} onChange={(e) => update({ destinationCharge: parseInt(e.target.value) || undefined })} className="w-full border px-3 py-2 rounded text-sm" placeholder="e.g. 995" />
                </div>
                <div>
                  <label className="text-xs text-neutral-500">Body Style</label>
                  <input value={config.bodyStyle || ''} onChange={(e) => update({ bodyStyle: e.target.value })} className="w-full border px-3 py-2 rounded text-sm" />
                </div>
                <div>
                  <label className="text-xs text-neutral-500">Base MSRP</label>
                  <input type="number" value={config.baseMsrp} onChange={(e) => update({ baseMsrp: parseInt(e.target.value) || 0 })} className="w-full border px-3 py-2 rounded text-sm" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <div>
                  <label className="text-xs text-neutral-500">Exterior Color</label>
                  <input value={config.exteriorColor || ''} onChange={(e) => update({ exteriorColor: e.target.value })} className="w-full border px-3 py-2 rounded text-sm" />
                </div>
                <div>
                  <label className="text-xs text-neutral-500">Interior Color</label>
                  <input value={config.interiorColor || ''} onChange={(e) => update({ interiorColor: e.target.value })} className="w-full border px-3 py-2 rounded text-sm" />
                </div>
              </div>

              {/* Advanced EPA / fuel snapshot (persisted for label accuracy & reprints) */}
              <div className="pt-2">
                <button type="button" onClick={() => setShowAdvanced(!showAdvanced)} className="text-[11px] text-neutral-500 underline">
                  {showAdvanced ? 'Hide' : 'Show'} Advanced (EPA, Fuel, Override)
                </button>
                {showAdvanced && (
                  <div className="grid grid-cols-3 gap-3 pt-2">
                    <div>
                      <label className="text-xs text-neutral-500">MPG City</label>
                      <input type="number" value={config.mpgCity ?? ''} onChange={(e) => update({ mpgCity: parseInt(e.target.value) || undefined })} className="w-full border px-3 py-1.5 rounded text-sm" />
                    </div>
                    <div>
                      <label className="text-xs text-neutral-500">MPG Hwy</label>
                      <input type="number" value={config.mpgHwy ?? ''} onChange={(e) => update({ mpgHwy: parseInt(e.target.value) || undefined })} className="w-full border px-3 py-1.5 rounded text-sm" />
                    </div>
                    <div>
                      <label className="text-xs text-neutral-500">Fuel Type</label>
                      <input value={config.fuelType || ''} onChange={(e) => update({ fuelType: e.target.value })} className="w-full border px-3 py-1.5 rounded text-sm" />
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Dealer Branding */}
            <div className="bg-white border rounded-lg p-5 space-y-3">
              <div className="font-semibold">Dealer Branding (appears on label)</div>
              <input placeholder="Dealer Name" value={config.dealerName || ''} onChange={(e) => update({ dealerName: e.target.value })} className="w-full border px-3 py-2 rounded text-sm" />
              <input placeholder="Phone" value={config.dealerPhone || ''} onChange={(e) => update({ dealerPhone: e.target.value })} className="w-full border px-3 py-2 rounded text-sm" />
              <input placeholder="Address" value={config.dealerAddress || ''} onChange={(e) => update({ dealerAddress: e.target.value })} className="w-full border px-3 py-2 rounded text-sm" />
            </div>

            {/* Options — bettered with search, OEM filter, vehicle-aware + categories */}
            <div className="bg-white border rounded-lg p-5">
              <div className="font-semibold mb-2 flex items-center justify-between">
                Factory Options (RPO / Option Codes)
                <span className="text-[10px] text-neutral-500 font-normal">{selectedOptions.length} selected • {totalMsrp.toLocaleString()} total</span>
              </div>

              {/* Quick OEM + search filters */}
              <div className="flex flex-wrap gap-1 mb-2">
                {(['ALL','GM','Ford','Ram'] as const).map(oem => (
                  <button key={oem} type="button" onClick={() => setOptOemFilter(oem)}
                    className={`text-[10px] px-2 py-0.5 rounded border ${optOemFilter===oem ? 'bg-black text-white' : 'hover:bg-neutral-100'}`}>
                    {oem}
                  </button>
                ))}
                <input
                  value={optSearch}
                  onChange={e => setOptSearch(e.target.value)}
                  placeholder="Search options..."
                  className="flex-1 min-w-[120px] border px-2 py-0.5 text-xs rounded"
                />
              </div>

              <div className="grid grid-cols-1 gap-1 max-h-[260px] overflow-auto pr-1 text-sm">
                {(() => {
                  let filtered = filterOptionsForVehicle(options, config.make, Number(config.year), config.model);
                  if (optOemFilter !== 'ALL') {
                    filtered = filtered.filter(o => (o.oem || 'GM').toUpperCase().includes(optOemFilter.toUpperCase()));
                  }
                  if (optSearch.trim()) {
                    const q = optSearch.toLowerCase();
                    filtered = filtered.filter(o => o.code.toLowerCase().includes(q) || o.name.toLowerCase().includes(q) || (o.category || '').toLowerCase().includes(q));
                  }
                  if (filtered.length === 0) return <div className="text-xs text-neutral-500 p-2">No matching options. Try clearing filters or add more via Admin.</div>;
                  return filtered.slice(0, 40).map((opt) => {
                    const checked = config.selectedOptionCodes.includes(opt.code);
                    const cat = opt.category ? <span className="text-[9px] px-1 text-neutral-400">[{opt.category}]</span> : null;
                    return (
                      <label key={opt.code} className="flex items-center justify-between border rounded px-2.5 py-1 hover:bg-neutral-50 cursor-pointer">
                        <div className="flex items-center gap-2 min-w-0">
                          <input type="checkbox" checked={checked} onChange={() => toggleOption(opt.code)} className="option-checkbox" />
                          <span className="font-mono text-xs w-8 text-neutral-500 shrink-0">{opt.code}</span>
                          <span className="truncate">{opt.name} {cat}</span>
                        </div>
                        <span className={`price-tag text-xs font-bold shrink-0 ${opt.price < 0 ? 'text-emerald-600' : ''}`}>
                          {opt.price < 0 ? `-$${Math.abs(opt.price)}` : `+$${opt.price}`}
                        </span>
                      </label>
                    );
                  });
                })()}
              </div>
              <div className="text-[10px] text-neutral-500 mt-2">Live catalog from DB (or seed). Admin adds options instantly. Use filters for large catalogs. Destination &amp; options affect TOTAL MSRP.</div>
            </div>

            {/* Actions */}
            <div className="flex flex-col gap-2">
              <button
                onClick={handleGeneratePDF}
                disabled={isGenerating}
                className="w-full flex items-center justify-center gap-2 bg-black text-white font-semibold py-3 rounded-lg hover:bg-neutral-800 disabled:opacity-60"
              >
                {isGenerating ? <RefreshCw className="animate-spin w-4 h-4" /> : <Download className="w-4 h-4" />}
                {isAuthed
                  ? ((displayedCredits > 0 || user?.isAdmin) ? 'GENERATE & DOWNLOAD PDF (1 credit)' : 'BUY CREDIT + GENERATE (client fallback)')
                  : 'SIGN IN & GENERATE PDF'}
              </button>

              <button onClick={downloadClientPDF} className="w-full flex items-center justify-center gap-2 border py-2.5 rounded-lg text-sm hover:bg-white">
                <Download className="w-3.5 h-3.5" /> Client-side Preview PDF (no credit / instant)
              </button>

              {showBuy && (
                <button onClick={buyCredit} className="flex items-center justify-center gap-2 bg-[#1a3560] text-white py-2 rounded">
                  <CreditCard className="w-4 h-4" /> Purchase 1 Label Credit — $9.99 (Stripe)
                </button>
              )}

              <div className="text-[10px] text-center text-neutral-500 flex items-center justify-center gap-1 pt-1">
                <AlertTriangle className="w-3 h-3" /> All output is clearly marked as NOVELTY REPLICA. Not affiliated with any OEM.
              </div>
            </div>

            {/* My Labels (history) */}
            {isAuthed && myLabels.length > 0 && (
              <div className="bg-white border rounded-lg p-4 text-xs">
                <div className="font-semibold mb-2">Your Recent Labels</div>
                <ul className="space-y-1">
                  {myLabels.slice(0, 6).map((l) => (
                    <li key={l.id} className="flex justify-between border-b last:border-0 py-1">
                      <span>{l.year} {l.make} {l.model}</span>
                      <span className="text-neutral-500">{new Date(l.createdAt).toLocaleDateString()}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* LIVE PREVIEW — uses exact same component as PDF */}
          <div className="lg:col-span-7">
            <div className="sticky top-4">
              <div className="flex items-center justify-between mb-2 px-1">
                <div className="font-semibold text-sm tracking-wide">LIVE PREVIEW — Identical to PDF</div>
                <div className="text-[10px] px-2 py-0.5 bg-white border rounded">TOTAL MSRP <span className="font-mono font-bold">${totalMsrp.toLocaleString()}</span></div>
              </div>

              <div className="label-preview-container">
                <MonroneyLabel
                  config={config}
                  options={options}
                  dealer={{ name: config.dealerName, phone: config.dealerPhone, address: config.dealerAddress }}
                />
              </div>

              <div className="mt-3 text-[10px] text-neutral-500 px-1">
                Typography, spacing, EPA box, barcode quiet zone, pricing grid, and disclaimer are engineered for OEM forensic accuracy. The PDF uses the identical React tree rendered at print resolution.
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="border-t py-8 text-center text-xs text-neutral-500">
        Maroney Label — Fully independent Monroney SaaS • GM template primary • Extensible to Ford / Chrysler • No Base44 code remains.
      </div>
    </div>
  );
}
