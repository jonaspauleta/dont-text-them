// Usage: after npm run build, run npm run budget. Fails when first-load JS and CSS exceed 150 KB gzipped, or when the
// first load carries a part that must load only later (the fight, the chaos, the live layer or the debug panel).
import { BUDGET_BYTES, firstLoadBytes, laterParts } from './first-load.mjs';

const total = firstLoadBytes();
const kilobytes = (bytes) => (bytes / 1000).toFixed(1);

console.log(`First load: ${kilobytes(total)} KB gzipped JavaScript and CSS (budget ${kilobytes(BUDGET_BYTES)} KB).`);

const parts = laterParts();
for (const { part, bytes, inFirstLoad } of parts) {
    console.log(`  later, ${part}: ${kilobytes(bytes)} KB${inFirstLoad ? ' (IN THE FIRST LOAD)' : ''}`);
}

if (total > BUDGET_BYTES) {
    console.error('Over budget.');
    process.exit(1);
}

if (parts.some(({ inFirstLoad }) => inFirstLoad)) {
    console.error('A part that must load later is in the first load.');
    process.exit(1);
}
