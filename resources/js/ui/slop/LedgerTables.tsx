import { Table } from './Table.tsx';
import type { Ledger } from './types.ts';

/** The planning runs and the build tasks, one row each, as the ledger has them. */
export function LedgerTables({ ledger }: { ledger: Ledger }) {
    const { planning, build } = ledger;

    return (
        <div className="flex flex-col gap-6">
            <div className="flex flex-col gap-2">
                <Table
                    caption="Planning, by run"
                    head={['Planning run', 'Agents', 'Tokens', 'Tool calls']}
                    rows={planning.runs.map((run) => [run.name, run.agents, run.subagent_tokens, run.tool_calls])}
                    total={[
                        'Planning total',
                        planning.totals.agents,
                        planning.totals.subagent_tokens,
                        planning.totals.tool_calls,
                    ]}
                />
                <p className="m-0 text-xs text-dust">Not counted: {planning.not_counted}.</p>
            </div>
            <div className="flex flex-col gap-2">
                <Table
                    caption="Build, by task"
                    head={[
                        'Build task',
                        'Written by',
                        'Agents',
                        'Tokens',
                        'Tool calls',
                        'Review rounds',
                        'Findings fixed',
                    ]}
                    rows={build.tasks.map((task) => [
                        task.task,
                        task.implementer,
                        task.agents,
                        task.subagent_tokens,
                        task.tool_calls,
                        task.review_rounds,
                        task.findings_fixed,
                    ])}
                    total={[
                        'Build total',
                        '',
                        build.totals.agents,
                        build.totals.subagent_tokens,
                        build.totals.tool_calls,
                        build.totals.review_rounds,
                        build.totals.findings_fixed,
                    ]}
                />
                <p className="m-0 text-xs text-dust">
                    Reviewer: {build.reviewer}. Not counted: {build.not_counted}.
                </p>
            </div>
        </div>
    );
}
