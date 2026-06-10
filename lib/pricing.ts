/**
 * Pricing + Options Engine (standalone)
 * - Base MSRP
 * - Selected factory options (RPO codes)
 * - Destination & delivery
 * - Total MSRP
 * - Support for dealer custom options (positive or negative adjustments)
 */

import type { OptionItem, LabelConfig } from '../types';

export const DEFAULT_DESTINATION_CHARGE = 995;

export function calculateOptionsTotal(options: OptionItem[], selectedCodes: string[]): number {
  return selectedCodes.reduce((sum, code) => {
    const opt = options.find((o) => o.code === code);
    return sum + (opt ? opt.price : 0);
  }, 0);
}

export function calculateTotalMsrp(
  baseMsrp: number,
  selectedOptions: OptionItem[],
  selectedCodes: string[],
  destinationCharge: number = DEFAULT_DESTINATION_CHARGE
): number {
  const optsTotal = calculateOptionsTotal(selectedOptions, selectedCodes);
  return Math.round(baseMsrp + optsTotal + destinationCharge);
}

export function formatUSD(amount: number): string {
  return amount.toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 0 });
}

export function getSelectedOptionsDetails(allOptions: OptionItem[], codes: string[]): OptionItem[] {
  return codes
    .map((code) => allOptions.find((o) => o.code === code))
    .filter(Boolean) as OptionItem[];
}

/**
 * Seed data for GM (primary) + a few cross-OEM examples.
 * Prices are representative of historical window sticker values (not live retail).
 */
export const SEED_OPTIONS: OptionItem[] = [
  // Classic S-10 / Jimmy era (high fidelity to original data)
  { code: 'YF5', name: 'California Emissions', price: 95, oem: 'GM' },
  { code: 'NHT', name: 'Max Towing Package', price: 395, oem: 'GM' },
  { code: 'G92', name: 'Performance Rear Axle Ratio', price: 45, oem: 'GM' },
  { code: 'A31', name: 'Power Windows', price: 315, oem: 'GM' },
  { code: 'AU3', name: 'Power Door Locks', price: 215, oem: 'GM' },
  { code: 'A45', name: 'Rear Bench Seat Delete', price: -200, oem: 'GM' },
  { code: 'CF5', name: 'Sliding Rear Window', price: 155, oem: 'GM' },
  { code: 'C36', name: 'Air Conditioning', price: 895, oem: 'GM' },
  { code: 'UK3', name: 'Tilt Steering Wheel', price: 115, oem: 'GM' },
  { code: 'U1C', name: 'AM/FM Cassette Stereo', price: 235, oem: 'GM' },
  { code: 'UW6', name: 'AM/FM CD Stereo', price: 295, oem: 'GM' },
  { code: 'BX3', name: 'Skid Plate Package', price: 175, oem: 'GM' },
  { code: 'Z85', name: 'Enhanced Suspension Package', price: 265, oem: 'GM' },
  { code: 'Z82', name: 'Trailering Special Equipment', price: 340, oem: 'GM' },

  // Silverado / Tahoe / modern GM
  { code: 'Z71', name: 'Off-Road Suspension Package', price: 1495, oem: 'GM' },
  { code: 'L83', name: '5.3L EcoTec3 V8', price: 1295, oem: 'GM' },
  { code: 'L87', name: '6.2L V8 (420 hp)', price: 2495, oem: 'GM' },
  { code: 'G80', name: 'Auto-Locking Rear Differential', price: 395, oem: 'GM' },
  { code: 'UQA', name: 'Bose Premium Audio', price: 895, oem: 'GM' },
  { code: 'IO6', name: 'Chevrolet Infotainment 3 Premium', price: 495, oem: 'GM' },
  { code: 'C5Z', name: 'LTZ Plus Package', price: 2495, oem: 'GM' },
  { code: 'PDA', name: 'Safety Package II', price: 695, oem: 'GM' },
  { code: 'UV2', name: 'Sunroof, Power Tilt-Sliding', price: 995, oem: 'GM' },
  { code: 'KQV', name: 'Heated & Ventilated Front Seats', price: 650, oem: 'GM' },
  { code: 'NHT', name: 'Max Trailering Package', price: 1295, oem: 'GM' },

  // Ford examples (for future multi-OEM)
  { code: '50S', name: 'Ford Co-Pilot360 2.0', price: 795, oem: 'Ford' },
  { code: '53C', name: 'FX4 Off-Road Package', price: 1495, oem: 'Ford' },
  { code: '53B', name: 'Bed Utility Package', price: 395, oem: 'Ford' },

  // Chrysler / Ram
  { code: 'ADB', name: 'Premium Alpine Audio', price: 995, oem: 'Ram' },
  { code: 'AJB', name: 'Safety Group', price: 895, oem: 'Ram' },
];

export const DEFAULT_GM_BASE_MSRP: Record<string, number> = {
  'S-10': 14595,
  'Jimmy': 19245,
  'Silverado': 28995,
  'Tahoe': 38995,
  'Sierra': 29995,
  'Yukon': 39995,
};

export function getBaseMsrpForModel(model: string, year: number): number {
  const key = Object.keys(DEFAULT_GM_BASE_MSRP).find((k) => model.toLowerCase().includes(k.toLowerCase()));
  const base = key ? DEFAULT_GM_BASE_MSRP[key] : 19995;
  // crude inflation / era adjustment
  if (year < 1995) return Math.round(base * 0.72);
  if (year < 2005) return Math.round(base * 0.85);
  return base;
}

export function getDestinationFor(make: string, year: number): number {
  if (year <= 2004) return 625;
  if (year <= 2015) return 895;
  return 1195;
}
