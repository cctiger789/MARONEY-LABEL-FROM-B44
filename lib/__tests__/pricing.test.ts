import { SEED_OPTIONS, calculateTotalMsrp, calculateOptionsTotal } from '../pricing';

console.log('Running pricing engine tests...');

function assert(cond: any, msg: string) { if (!cond) throw new Error('FAIL: ' + msg); console.log('PASS:', msg); }

const opts = SEED_OPTIONS;
const selected = ['C36', 'A31'];
const totalOpts = calculateOptionsTotal(opts, selected);
assert(totalOpts === 895 + 315, 'options sum correct');

const total = calculateTotalMsrp(14595, opts, selected, 625);
assert(total === 14595 + 1210 + 625, 'full MSRP calc');

console.log('All pricing tests passed.');
