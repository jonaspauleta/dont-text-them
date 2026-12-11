/** A count the way level 5 writes it: 12 is 1.2e1. */
export function scientific(value: number): string {
    return value.toExponential(1).replace('e+', 'e');
}
