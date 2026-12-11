// The pure part of `npm run lighthouse`: reading scores from Lighthouse reports, taking the medians and judging them.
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

/** The median of each category on its own, so one run's good score in one category never carries another's. */
export function medianScores(runs: readonly Scores[]): Scores {
    if (runs.length === 0) {
        throw new Error('no runs to take the median of');
    }

    const median = (category: Category) =>
        runs.map((run) => run[category]).sort((a, b) => a - b)[Math.floor(runs.length / 2)];

    return { performance: median('performance'), accessibility: median('accessibility') };
}

/** One line per category, naming each that falls below its threshold. */
export function shortfalls(scores: Scores): string[] {
    return (Object.keys(THRESHOLDS) as Category[])
        .filter((category) => scores[category] < THRESHOLDS[category])
        .map((category) => `${category} ${scores[category]} is below ${THRESHOLDS[category]}`);
}
