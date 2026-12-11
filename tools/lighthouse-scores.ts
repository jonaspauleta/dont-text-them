// The pure part of `npm run lighthouse`: reading scores from Lighthouse reports, taking the median and judging it.
// resources/js/lighthouse/lighthouse-scores.test.ts covers it.

export const THRESHOLDS = { performance: 90, accessibility: 95 } as const;

export type Category = keyof typeof THRESHOLDS;
export type Scores = Record<Category, number>;

interface Report {
    categories: Record<Category, { score: number | null }>;
}

/** The scores of one report, out of 100. A category Lighthouse could not score counts as 0. */
export function scoresOf(report: Report): Scores {
    const score = (category: Category) => Math.round((report.categories[category].score ?? 0) * 100);

    return { performance: score('performance'), accessibility: score('accessibility') };
}

/** The run with the median performance score, as Lighthouse advises for an odd number of runs. */
export function medianRun<T extends Scores>(runs: readonly T[]): T {
    if (runs.length === 0) {
        throw new Error('no runs to take the median of');
    }

    const sorted = [...runs].sort((a, b) => a.performance - b.performance);

    return sorted[Math.floor(sorted.length / 2)];
}

/** One line per category, naming each that falls below its threshold. */
export function shortfalls(scores: Scores): string[] {
    return (Object.keys(THRESHOLDS) as Category[])
        .filter((category) => scores[category] < THRESHOLDS[category])
        .map((category) => `${category} ${scores[category]} is below ${THRESHOLDS[category]}`);
}
