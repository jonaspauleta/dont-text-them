import { SectionHeading } from './SectionHeading.tsx';
import { grouped } from './format.ts';
import { BUILD_FACTS, onGitHub } from './links.ts';
import type { Facts } from './types.ts';

const link = 'underline underline-offset-2';

/** A short technical note whose numbers all come from slop/build.json. */
export function HowItWasMade({ facts }: { facts: Facts }) {
    const { tests, first_load, lines, stack_proof: proof } = facts;
    const rows: [string, string][] = [
        ['Rust', `${grouped(lines.rust)} lines`],
        ['TypeScript', `${grouped(lines.typescript)} lines`],
        [
            'Tests',
            `${grouped(tests.total)}: ${grouped(tests.rust)} Rust, ${grouped(tests.unit)} unit, ${grouped(tests.browser)} in a browser`,
        ],
        [
            'First load',
            `${grouped(first_load.bytes)} bytes gzipped, of a budget of ${grouped(first_load.budget_bytes)}`,
        ],
        ['Loaded later', first_load.later.map(({ part, bytes }) => `${part} ${grouped(bytes)} bytes`).join(', ')],
        [
            'Live proof',
            `${grouped(proof.clients)} simulated visitors held for ${grouped(proof.seconds)} seconds, at ${grouped(proof.broadcasts_per_second)} broadcasts a second`,
        ],
        [
            'Messages',
            `${grouped(proof.messages_expected)} expected, ${grouped(proof.messages_received)} received, ${grouped(proof.dropped)} connections dropped`,
        ],
        ['p95 latency', `${grouped(proof.p95_ms)} ms`],
    ];

    return (
        <section aria-labelledby="how" className="flex flex-col gap-4">
            <SectionHeading id="how">How it was made</SectionHeading>
            <p className="m-0 text-sm leading-snug">
                Written with Claude Code. The models were Claude Opus, Sonnet and Haiku, and Codex reviewed every task.
            </p>
            <dl className="m-0 flex flex-col gap-3 text-sm">
                {rows.map(([label, value]) => (
                    <div key={label} className="flex flex-col gap-0.5 sm:grid sm:grid-cols-[8rem_1fr] sm:gap-4">
                        <dt className="text-dust">{label}</dt>
                        <dd className="m-0 tabular-nums">{value}</dd>
                    </div>
                ))}
            </dl>
            <p className="m-0 text-sm leading-snug">
                The sources are public:{' '}
                <a className={link} href={onGitHub('harness/routing.md')} target="_blank" rel="noopener noreferrer">
                    which model did which work
                </a>
                ,{' '}
                <a className={link} href={onGitHub('harness/build-log.md')} target="_blank" rel="noopener noreferrer">
                    what happened in each task
                </a>
                ,{' '}
                <a className={link} href={onGitHub('docs/stack-proof.md')} target="_blank" rel="noopener noreferrer">
                    the live proof
                </a>
                ,{' '}
                <a className={link} href={onGitHub('slop/ledger.json')} target="_blank" rel="noopener noreferrer">
                    the ledger
                </a>{' '}
                and{' '}
                <a className={link} href={BUILD_FACTS}>
                    the build facts
                </a>
                .
            </p>
        </section>
    );
}
