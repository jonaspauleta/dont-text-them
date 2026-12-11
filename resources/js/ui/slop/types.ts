/** The props of the Slop page, as src/slop/mod.rs sends them. */
export interface SlopProps {
    origin: string;
    receipts: Receipts;
    /** The slop lines of copy.json, with their numbers filled in. */
    lines: string[];
    ledger: Ledger;
    facts: Facts;
}

/** Planning and build added together, with the commits and tests of the stats tool. */
export interface Receipts {
    agents: number;
    tokens: number;
    tool_calls: number;
    commits: number;
    tests: number;
    human_messages: number;
}

export interface Used {
    agents: number;
    subagent_tokens: number;
    tool_calls: number;
}

export interface Ledger {
    planning: {
        runs: (Used & { name: string })[];
        totals: Used;
        not_counted: string;
    };
    build: {
        note: string;
        reviewer: string;
        tasks: (Used & { task: string; implementer: string; review_rounds: number; findings_fixed: number })[];
        totals: Used & { review_rounds: number; findings_fixed: number };
        not_counted: string;
    };
    human_messages: {
        approved_for_publication: string;
        messages: string[];
    };
}

export interface Facts {
    /** The commit the facts were measured at. */
    revision: string;
    commits: number;
    tests: { rust: number; unit: number; browser: number; total: number };
    first_load: { bytes: number; budget_bytes: number; later: { part: string; bytes: number }[] };
    lines: { rust: number; typescript: number };
    stack_proof: {
        clients: number;
        seconds: number;
        broadcasts_per_second: number;
        messages_expected: number;
        messages_received: number;
        dropped: number;
        p95_ms: number;
    };
}
