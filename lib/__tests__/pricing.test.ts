import { SEED_OPTIONS, calculateTotalMsrp, calculateOptionsTotal, groupOptionsByCategory, filterOptionsForVehicle, getDestinationFor } from '../pricing';

console.log('Running pricing engine tests...');

function assert(cond: any, msg: string) { if (!cond) throw new Error('FAIL: ' + msg); console.log('PASS:', msg); }

const opts = SEED_OPTIONS;
const selected = ['C36', 'A31'];
const totalOpts = calculateOptionsTotal(opts, selected);
assert(totalOpts === 895 + 315, 'options sum correct');

const total = calculateTotalMsrp(14595, opts, selected, 625);
assert(total === 14595 + 1210 + 625, 'full MSRP calc');

// New DB/label helpers
const groups = groupOptionsByCategory(opts);
assert(Object.keys(groups).length >= 3, 'groups options by category');

const gmOnly = filterOptionsForVehicle(opts, 'Chevrolet', 2002);
assert(gmOnly.length >= 10, 'vehicle filter returns relevant options');

const dest02 = getDestinationFor('Chevrolet', 2002);
assert(dest02 === 625, 'era dest 2002');
const dest19 = getDestinationFor('Ford', 2019);
assert(dest19 === 1195, 'modern ford dest');

console.log('All pricing tests passed.');
