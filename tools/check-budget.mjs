// Usage: after npm run build, run npm run budget. Fails when first-load JS and CSS exceed 150 KB gzipped.
import { BUDGET_BYTES, firstLoadBytes } from './first-load.mjs';

const total = firstLoadBytes();
const kilobytes = (bytes) => (bytes / 1000).toFixed(1);

console.log(`First load: ${kilobytes(total)} KB gzipped JavaScript and CSS (budget ${kilobytes(BUDGET_BYTES)} KB).`);

if (total > BUDGET_BYTES) {
    console.error('Over budget.');
    process.exit(1);
}
