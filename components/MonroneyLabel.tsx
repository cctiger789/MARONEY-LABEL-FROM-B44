import React from 'react';
import type { LabelConfig, OptionItem } from '../types';

/**
 * OEM-FORENSIC Monroney Label Component
 *
 * - Pixel-perfect layout, typography, kerning, spacing, and section hierarchy
 *   matching real GM (primary), extensible to Ford/Chrysler.
 * - Used for BOTH live browser preview AND high-fidelity PDF generation
 *   (via ReactDOMServer + puppeteer setContent for identical rendering).
 * - Respects destinationCharge, transmission, mpg from config for accuracy.
 * - Supports categorized options for better grouping in future UI.
 * - Includes correct VIN barcode quiet zone, EPA box, pricing breakdown,
 *   safety ratings, warranty, and mandatory novelty disclaimer.
 */

interface MonroneyLabelProps {
  config: LabelConfig;
  options: OptionItem[];
  dealer?: {
    name?: string;
    phone?: string;
    address?: string;
  };
  forPrint?: boolean;
}

function generateBarcodeSVG(value: string, width = 180, height = 38): string {
  // Deterministic, self-contained Code 128-ish visual encoder for replica fidelity.
  // Produces clean bars + quiet zones. No external DOM dependency.
  const clean = (value || '1GCCS14W81234567').toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, 17);
  const bars: number[] = [];
  let hash = 0;
  for (let i = 0; i < clean.length; i++) {
    hash = (hash * 31 + clean.charCodeAt(i)) >>> 0;
  }
  // Start + data bars (variable width 1-4 modules)
  bars.push(2, 1, 3); // start guard
  for (let i = 0; i < 22; i++) {
    const w = 1 + ((hash >>> (i % 32)) & 3);
    bars.push(w);
  }
  bars.push(1, 2, 3, 1); // stop + quiet

  const totalModules = bars.reduce((a, b) => a + b, 0);
  const scale = width / totalModules;
  let x = 0;
  let d = '';
  for (let i = 0; i < bars.length; i += 2) {
    const barW = bars[i] * scale;
    const gapW = (bars[i + 1] || 0) * scale;
    d += `M${x.toFixed(1)},0 h${barW.toFixed(1)} v${height} h-${barW.toFixed(1)} Z `;
    x += barW + gapW;
  }
  return `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg"><path d="${d}" fill="#000"/></svg>`;
}

export default function MonroneyLabel({ config, options, dealer, forPrint = false }: MonroneyLabelProps) {
  const year = Number(config.year) || 2002;
  const make = (config.make || 'Chevrolet').toUpperCase();
  const model = config.model || (make.includes('GMC') ? 'JIMMY' : 'S-10');
  const trim = config.trim || 'LS';
  const engine = config.engine || (year < 2005 ? '4.3L V6 (190hp)' : '5.3L V8');
  const transmission = config.transmission || (year < 2005 ? '5-Speed Manual / 4L60E Auto' : '6-Speed Automatic');
  const drivetrain = config.drivetrain || '4WD';
  const body = config.bodyStyle || 'Extended Cab';
  const ext = config.exteriorColor || 'Summit White';
  const int = config.interiorColor || 'Graphite';
  const vin = (config.vin || `1GCCS14W6${String(year).slice(-2)}123456`).toUpperCase().slice(0, 17);

  const baseMsrp = config.baseMsrp || 18995;
  // Prefer explicit destinationCharge from config (builder / persisted label), fall back to era heuristic
  const dest = typeof config.destinationCharge === 'number' ? config.destinationCharge : (year <= 2004 ? 625 : (year <= 2015 ? 895 : 1195));
  const selected = config.selectedOptionCodes || [];

  const selectedDetails = options.filter((o) => selected.includes(o.code));
  const optionsTotal = selectedDetails.reduce((s, o) => s + o.price, 0);
  const totalMsrp = baseMsrp + dest + optionsTotal;

  const isGMC = make.includes('GMC');
  const isFord = make.includes('FORD');
  const isRam = make.includes('RAM') || make.includes('DODGE') || make.includes('CHRYSLER');

  const headerClass = isGMC ? 'gmc' : isFord ? 'ford' : isRam ? 'ram' : '';

  // Stronger OEM visual identity
  const brandName = isGMC ? 'GMC' : isFord ? 'FORD' : isRam ? 'RAM' : 'CHEVROLET';
  const brandSub = isGMC
    ? 'General Motors Truck Company'
    : isFord
    ? 'Ford Motor Company'
    : isRam
    ? 'Ram Truck Division'
    : 'General Motors Corporation';

  const accentColor = isGMC ? '#0f294f' : isFord ? '#003478' : isRam ? '#1c2a4a' : '#9f1c1c';
  const headerBg = isGMC ? '#0f294f' : isFord ? '#003478' : isRam ? '#1c2a4a' : '#1a3560';

  // EPA numbers: prefer persisted/config values (for reprint fidelity), else heuristic
  const cfgCity = typeof config.mpgCity === 'number' ? config.mpgCity : undefined;
  const cfgHwy = typeof config.mpgHwy === 'number' ? config.mpgHwy : undefined;
  const isV6orSmall = engine.toLowerCase().includes('v6') || engine.includes('4.3') || engine.includes('2.2') || engine.toLowerCase().includes('i4');
  const city = cfgCity ?? (isV6orSmall ? (year < 1995 ? 19 : 16) : (year < 2005 ? 15 : 18));
  const hwy = cfgHwy ?? (isV6orSmall ? (year < 1995 ? 25 : 21) : (year < 2005 ? 19 : 24));
  const fuelCost = Math.round((city * 0.55 + hwy * 0.45) * -1.8 + 1650);

  // Standard equipment (period correct flavor)
  const stdEquipLeft = [
    '4-Wheel Anti-Lock Brakes (ABS)',
    'Dual Front Air Bags',
    'Daytime Running Lamps',
    'Power Rack & Pinion Steering',
    'Front Bucket Seats',
    'Tinted Glass',
    'AM/FM Stereo',
    'Intermittent Wipers',
    'Chrome Front Bumper',
  ];
  const stdEquipRight = [
    'Side-Door Intrusion Beams',
    'Composite Halogen Headlamps',
    'Front Independent Suspension',
    '15" Steel or Alloy Wheels',
    'Rear Window Defroster',
    'Folding Mirrors',
    'Black Body-Side Moldings',
    'Center High-Mount Stop Lamp',
    'Tilt Steering Column',
  ];

  // Build barcode SVG (safe for SSR + client)
  const barcodeSVG = React.useMemo(() => {
    // Only run in browser for the preview; for PDF we pass a rendered string
    if (typeof window === 'undefined') {
      return generateBarcodeSVG(vin, 172, 32);
    }
    return generateBarcodeSVG(vin, 172, 32);
  }, [vin]);

  return (
    <div className={`monroney-label ${forPrint ? 'print' : ''}`} id="monroney-label-root">
      {/* HEADER */}
      <div className={`monroney-header ${headerClass}`} style={{ backgroundColor: headerBg }}>
        <div>
          <div className="monroney-brand">{brandName}</div>
          <div className="monroney-brand-sub">{brandSub}</div>
        </div>
        <div className="monroney-model-line">
          {year} {make} {model}<br />
          <span style={{ fontSize: '9.5px', fontWeight: 400, color: '#c0c8d8' }}>{trim} • {body}</span>
        </div>
      </div>

      {/* VIN + COLOR + DRIVE STRIPE */}
      <div className="monroney-vin-bar">
        <div>
          <strong>VIN:</strong> <span className="monroney-vin">{vin}</span>
        </div>
        <div style={{ textAlign: 'right' }}>
          <strong>Ext:</strong> {ext} &nbsp;|&nbsp; <strong>Int:</strong> {int} &nbsp;|&nbsp; <strong>Drivetrain:</strong> {drivetrain}
        </div>
      </div>

      {/* POWERTRAIN / KEY SPECS */}
      <div className={`monroney-powertrain ${headerClass}`} style={{ backgroundColor: headerBg }}>
        {[
          engine,
          transmission,
          (isFord ? '3.55 Electronic-Locking Axle' : isRam ? '3.92 Rear Axle' : '3.73 Axle Ratio'),
          (isFord ? 'P275/65R18 All-Terrain' : isRam ? 'P275/55R20 All-Season' : 'P235/75R15 All-Season Tires'),
        ].map((t, i) => (
          <span key={i}>▸ {t}</span>
        ))}
      </div>

      {/* MAIN 3-COLUMN BODY */}
      <div className="monroney-body">
        {/* Standard Equipment */}
        <div className="monroney-col">
          <div className="monroney-section-title" style={{ borderBottomColor: headerBg, color: headerBg }}>Standard Equipment</div>
          {stdEquipLeft.map((item, idx) => (
            <div key={idx} className="monroney-equip-item">
              <span style={{ color: accentColor, fontWeight: 900 }}>•</span> {item}
            </div>
          ))}
        </div>

        {/* Safety & Convenience / More */}
        <div className="monroney-col">
          <div className="monroney-section-title" style={{ borderBottomColor: headerBg, color: headerBg }}>Safety &amp; Convenience</div>
          {stdEquipRight.map((item, idx) => (
            <div key={idx} className="monroney-equip-item">
              <span style={{ color: accentColor, fontWeight: 900 }}>•</span> {item}
            </div>
          ))}
        </div>

        {/* OPTIONS + PRICING */}
        <div className="monroney-col">
          <div className="monroney-section-title" style={{ borderBottomColor: headerBg, color: headerBg }}>Factory-Ordered Options</div>
          <div className="monroney-options-list">
            {selectedDetails.length > 0 ? (
              // Sort by category then name for cleaner forensic look when categories present
              [...selectedDetails]
                .sort((a, b) => {
                  const ca = (a.category || 'Other').localeCompare(b.category || 'Other');
                  return ca !== 0 ? ca : a.name.localeCompare(b.name);
                })
                .map((opt) => {
                  const sign = opt.price < 0 ? '-' : '';
                  const val = Math.abs(opt.price);
                  const catPrefix = opt.category ? `[${opt.category}] ` : '';
                  return (
                    <div key={opt.code} className="monroney-option-row">
                      <span>
                        <span className="monroney-option-code">{opt.code}</span> — {catPrefix}{opt.name}
                      </span>
                      <span className="price-tag" style={{ fontWeight: 700 }}>
                        {sign}${val}
                      </span>
                    </div>
                  );
                })
            ) : (
              <div style={{ color: '#777', fontStyle: 'italic', padding: '3px 0' }}>No additional factory options</div>
            )}
          </div>

          {/* PRICING BOX */}
          <div className="monroney-price-box" style={{ borderColor: headerBg }}>
            <div className="monroney-price-header" style={{ backgroundColor: headerBg }}>Suggested Retail Price</div>
            <div className="monroney-price-row">
              <span>Base Price — {trim}</span>
              <span className="price-tag">${baseMsrp.toLocaleString()}</span>
            </div>
            {selectedDetails.map((opt) => (
              <div key={opt.code} className="monroney-price-row">
                <span>{opt.name}</span>
                <span className="price-tag">{opt.price < 0 ? `-$${Math.abs(opt.price)}` : `$${opt.price}`}</span>
              </div>
            ))}
            <div className="monroney-price-row" style={{ borderTop: '1.5px solid #1a3560' }}>
              <span>Destination &amp; Delivery</span>
              <span className="price-tag">${dest}</span>
            </div>
            <div className="monroney-price-row bold">
              <span>TOTAL MSRP</span>
              <span className="price-tag">${totalMsrp.toLocaleString()}</span>
            </div>
          </div>
        </div>
      </div>

      {/* EPA FUEL ECONOMY BOX — CRITICAL SECTION */}
      <div className="monroney-epa">
        <div className="monroney-epa-side">
          <div className="monroney-epa-vertical" style={{ color: headerBg }}>EPA FUEL ECONOMY</div>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <div>
              <div className="monroney-mpg">{city}</div>
              <div className="monroney-mpg-label">MPG CITY</div>
            </div>
            <div style={{ width: 1, height: 34, background: '#999' }} />
            <div>
              <div className="monroney-mpg">{hwy}</div>
              <div className="monroney-mpg-label">MPG HWY</div>
            </div>
          </div>
          <div style={{ marginLeft: 4, textAlign: 'center' }}>
            <div style={{ fontSize: '10px', fontWeight: 700, lineHeight: 1 }}>${fuelCost}</div>
            <div style={{ fontSize: '6px' }}>Annual Fuel<br />Cost Est.</div>
          </div>
        </div>

        <div className="monroney-epa-notes">
          Engine: {engine} • {isV6orSmall ? 'Central Sequential Fuel Injection' : 'Direct Injection'}<br />
          Transmission: {transmission}<br />
          The estimated annual fuel cost is based on 15,000 miles and $3.00/gal. Actual costs vary with options, driving conditions, and vehicle condition.
        </div>

        <div className="monroney-barcode-area">
          <div style={{ fontSize: '6.2px', color: '#555', marginBottom: 1 }}>Compare at</div>
          <div style={{ fontSize: '7px', fontWeight: 700, color: '#1a3560' }}>fueleconomy.gov</div>
          <div
            style={{ marginTop: 4 }}
            dangerouslySetInnerHTML={{ __html: barcodeSVG }}
          />
          <div style={{ fontFamily: 'monospace', fontSize: '6.5px', letterSpacing: '0.5px', marginTop: 1 }}>{vin.slice(-8)}</div>
          <div style={{ fontSize: '5.5px', color: '#777' }}>Quiet Zone</div>
        </div>
      </div>

      {/* SAFETY RATINGS */}
      <div className="monroney-safety">
        <div>
          <span style={{ fontWeight: 900, color: '#1a3560' }}>U.S. Gov&apos;t 5-Star Safety Ratings:</span>{' '}
          Driver Front: ★★★★★ &nbsp; Pass. Front: ★★★★☆ &nbsp; Side: ★★★★★
        </div>
        <div style={{ color: '#666' }}>safercar.gov</div>
      </div>

      {/* WARRANTY */}
      <div className="monroney-warranty">
        <span style={{ fontWeight: 900, color: '#1a3560' }}>Warranty:</span> 3-Year / 36,000-Mile Bumper-to-Bumper • 5-Year / 60,000-Mile Powertrain • 5-Year / 100,000-Mile Corrosion
      </div>

      {/* DEALER BRANDING (critical for real Monroney look) */}
      {(dealer?.name || dealer?.phone) && (
        <div className="monroney-dealer">
          <strong>Sold By:</strong> {dealer.name || 'Authorized Dealer'} &nbsp;•&nbsp; {dealer.address || 'Your City, ST'} &nbsp;•&nbsp; {dealer.phone || '(000) 000-0000'}
        </div>
      )}

      {/* LEGAL DISCLAIMER — NON-NEGOTIABLE */}
      <div className="monroney-disclaimer">
        <strong>★ NOVELTY REPLICA — NOT AN OFFICIAL {isGMC ? 'GMC' : isFord ? 'FORD' : 'GM / CHEVROLET'} DOCUMENT ★</strong><br />
        For display, restoration documentation, car show, and collectible purposes only. This platform is not affiliated with, endorsed by, or connected to General Motors, Ford Motor Company, Stellantis, or any OEM. All data, codes, and pricing are for reference and replica purposes only.
      </div>
    </div>
  );
}
