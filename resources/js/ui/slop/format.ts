const NUMBERS = new Intl.NumberFormat('en-US');

/** 4383250 as "4,383,250", the same way on every machine. */
export const grouped = (number: number): string => NUMBERS.format(number);
