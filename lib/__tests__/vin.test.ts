import { describe, it, expect } from 'vitest'; // optional; we use plain asserts for zero extra deps
import { getModelYearFromVIN, decodeVIN, buildDefaultConfigFromVIN, isValidVINFormat } from '../vin';

console.log('Running VIN decoder tests (tsx)...');

function assert(cond: any, msg: string) {
  if (!cond) throw new Error('FAIL: ' + msg);
  console.log('PASS:', msg);
}

const v1 = '1GCCS14W6' + '2' + '1234567'; // 2002
assert(getModelYearFromVIN(v1) === 2002, '10th digit 2 -> 2002');

const d = decodeVIN('1GCCS14W621234567');
assert(d.isValid, 'valid length + year');
assert(d.year === 2002, 'year decoded');
assert(d.make === 'Chevrolet', 'WMI -> Chevrolet');

const cfg = buildDefaultConfigFromVIN('1GTCS14W6' + '2' + '1234567');
assert(cfg.make === 'GMC', 'GMC WMI');

assert(isValidVINFormat('1GCCS14W621234567'), 'format check');

console.log('All VIN tests passed.');
