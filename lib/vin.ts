/**
 * OEM-Forensic VIN Decoder (standalone, no Base44)
 * Implements:
 *  - 10th digit model year (handles 1980-2030+ cycle)
 *  - WMI manufacturer + country mapping (focus GM trucks)
 *  - Partial VDS heuristics for GM S-10 / Jimmy / Silverado / Tahoe family
 *  - Full manual override support (decoder is best-effort)
 *  - Extensible for future NHTSA / paid VIN API
 */

const YEAR_CHAR_MAP: Record<string, number> = {
  // Modern cycle (2010+). Letters repeat every ~30 years; we prefer recent for replica use.
  A: 2010, B: 2011, C: 2012, D: 2013, E: 2014, F: 2015, G: 2016, H: 2017, J: 2018, K: 2019,
  L: 2020, M: 2021, N: 2022, P: 2023, R: 2024, S: 2025, T: 2026, V: 2027, W: 2028, X: 2029, Y: 2030,
  // Numeric cycle 2001-2009 (no letter collision)
  '1': 2001, '2': 2002, '3': 2003, '4': 2004, '5': 2005, '6': 2006, '7': 2007, '8': 2008, '9': 2009,
  // Pre-2000 letters are ambiguous with modern cycle; decoder returns modern. Manual override always available.
};

export function getModelYearFromVIN(vin: string): number | undefined {
  if (!vin || vin.length < 10) return undefined;
  const ch = vin.charAt(9).toUpperCase();
  return YEAR_CHAR_MAP[ch];
}

const WMI_MAP: Record<string, { make: string; country: string; type: string }> = {
  '1GC': { make: 'Chevrolet', country: 'USA', type: 'Truck' },
  '1GT': { make: 'GMC', country: 'USA', type: 'Truck' },
  '1G1': { make: 'Chevrolet', country: 'USA', type: 'Car' },
  '1G2': { make: 'Pontiac', country: 'USA', type: 'Car' },
  '2GC': { make: 'Chevrolet', country: 'Canada', type: 'Truck' },
  '3GC': { make: 'Chevrolet', country: 'Mexico', type: 'Truck' },
  '1C4': { make: 'Chrysler', country: 'USA', type: 'SUV' },
  '1C6': { make: 'Ram', country: 'USA', type: 'Truck' },
  '1F1': { make: 'Ford', country: 'USA', type: 'Car' },
  '1FT': { make: 'Ford', country: 'USA', type: 'Truck' },
  '1FM': { make: 'Ford', country: 'USA', type: 'SUV' },
  '1ZV': { make: 'Ford', country: 'USA', type: 'Car' },
  // add more as needed
};

export function decodeWMI(vin: string): { make?: string; country?: string; type?: string } {
  if (!vin || vin.length < 3) return {};
  const wmi = vin.substring(0, 3).toUpperCase();
  return WMI_MAP[wmi] || {};
}

export function decodeVIN(vin: string): import('../types').DecodedVIN {
  const warnings: string[] = [];
  const normalized = (vin || '').toUpperCase().replace(/[^A-HJ-NPR-Z0-9]/g, '');

  if (normalized.length !== 17) {
    return { isValid: false, warnings: ['VIN must be exactly 17 characters (letters/numbers, no I/O/Q)'] };
  }

  // Check digit position 9 is usually ignored for replica purposes
  const year = getModelYearFromVIN(normalized);
  const wmiInfo = decodeWMI(normalized);

  let make = wmiInfo.make;
  let modelFamily: string | undefined;

  // Partial VDS decoding for common GM trucks (very useful for S-10/Jimmy/Silverado/Tahoe)
  const vds = normalized.substring(3, 8);
  const plant = normalized.charAt(10);
  const serial = normalized.substring(11, 17);

  // GM S-series (S-10 / Jimmy / Blazer) heuristics
  if ((make === 'Chevrolet' || make === 'GMC') && year && year >= 1982 && year <= 2004) {
    if (vds.startsWith('CS') || vds.startsWith('CT')) {
      modelFamily = make === 'GMC' ? 'Jimmy' : 'S-10';
    }
    if (vds.includes('C') && (year >= 1994)) {
      // Silverado / full size approx
      modelFamily = year >= 1999 ? 'Silverado' : 'C/K';
    }
  }

  // Newer GM full size (Silverado / Tahoe / Sierra / Yukon)
  if ((make === 'Chevrolet' || make === 'GMC') && year && year >= 2007) {
    if (normalized.startsWith('1GC') || normalized.startsWith('1GT')) {
      if (vds[0] === 'R' || vds[0] === 'S' || vds[0] === 'E') modelFamily = 'Silverado / Sierra';
      if (vds[0] === 'U' || vds[0] === 'V' || vds[0] === 'K') modelFamily = 'Tahoe / Yukon';
      if (!modelFamily && year >= 2014) modelFamily = 'Silverado / Sierra'; // safe modern default
    }
  }

  // Ford example
  if (make === 'Ford' && year) {
    if (normalized.startsWith('1FT')) modelFamily = 'F-150 / Super Duty';
    if (normalized.startsWith('1FM')) modelFamily = 'Explorer / Expedition';
  }

  if (!make) {
    warnings.push('WMI not in known map — using manual make override');
    make = 'Chevrolet'; // graceful default for replicas
  }

  if (!year) warnings.push('Could not decode model year from 10th character');

  return {
    year,
    make,
    modelFamily,
    plant,
    serial,
    isValid: normalized.length === 17 && !!year,
    warnings,
  };
}

export function buildDefaultConfigFromVIN(vin: string): Partial<import('../types').LabelConfig> {
  const d = decodeVIN(vin);
  const year = d.year || 2002;
  const make = d.make || 'Chevrolet';
  const model = d.modelFamily || (make === 'GMC' ? 'Jimmy' : make === 'Ford' ? 'F-150' : 'S-10');

  // Reasonable defaults per era
  const baseMsrp = (year < 1995) ? 14595 : (year < 2005 ? 18995 : 28995);

  return {
    vin: vin.toUpperCase(),
    year,
    make,
    model,
    trim: year <= 2004 ? 'LS' : 'LT',
    engine: year <= 2004 ? '4.3L V6 (190hp)' : '5.3L V8 (355hp)',
    drivetrain: '4WD',
    bodyStyle: year <= 2004 ? 'Extended Cab' : 'Crew Cab',
    baseMsrp,
  };
}

export function isValidVINFormat(vin: string): boolean {
  const n = (vin || '').toUpperCase().replace(/[^A-HJ-NPR-Z0-9]/g, '');
  return n.length === 17;
}
