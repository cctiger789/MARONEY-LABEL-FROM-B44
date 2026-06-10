export interface LabelConfig {
  vin?: string;
  year: number | string;
  make: string;           // Chevrolet | GMC | Ford | Ram | etc.
  model: string;
  trim?: string;
  engine?: string;
  drivetrain?: string;    // RWD | 4WD | AWD | 2WD
  bodyStyle?: string;
  exteriorColor?: string;
  interiorColor?: string;
  baseMsrp: number;       // USD
  selectedOptionCodes: string[];
  dealerName?: string;
  dealerPhone?: string;
  dealerAddress?: string;
  template?: string;
}

export interface OptionItem {
  id?: string;
  code: string;
  name: string;
  price: number;          // USD
  oem?: string;
  description?: string;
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
