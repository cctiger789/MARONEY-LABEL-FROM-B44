export interface LabelConfig {
  vin?: string;
  year: number | string;
  make: string;           // Chevrolet | GMC | Ford | Ram | etc.
  model: string;
  trim?: string;
  engine?: string;
  transmission?: string;
  drivetrain?: string;    // RWD | 4WD | AWD | 2WD
  bodyStyle?: string;
  exteriorColor?: string;
  interiorColor?: string;
  baseMsrp: number;       // USD
  destinationCharge?: number;
  selectedOptionCodes: string[];
  dealerName?: string;
  dealerPhone?: string;
  dealerAddress?: string;
  template?: string;
  // Optional per-label EPA / fuel for forensic accuracy & persistence
  mpgCity?: number;
  mpgHwy?: number;
  fuelType?: string;
}

export interface OptionItem {
  id?: string;
  code: string;
  name: string;
  price: number;          // USD
  oem?: string;
  description?: string;
  category?: string;      // e.g. 'Powertrain', 'Comfort', 'Appearance', 'Safety', 'Package', 'Audio', 'Wheels'
  yearFrom?: number;
  yearTo?: number;
  applicableMakes?: string; // comma-separated or '*'
}

export interface DecodedVIN {
  year?: number;
  make?: string;
  modelFamily?: string;
  plant?: string;
  serial?: string;
  isValid: boolean;
  warnings: string[];
}
