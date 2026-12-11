use serde::{Deserialize, Serialize};

/// `slop/ledger.json`: what the agents used, planning and build, and the messages the owner typed. The build keeps it
/// current, so a row added to the file shows on the page without a code change.
#[derive(Debug, Deserialize, Serialize)]
pub struct Ledger {
    pub planning: Planning,
    pub build: Build,
    pub human_messages: HumanMessages,
}

#[derive(Debug, Deserialize, Serialize)]
pub struct Planning {
    pub runs: Vec<Run>,
    pub totals: Totals,
    pub not_counted: String,
}

#[derive(Debug, Deserialize, Serialize)]
pub struct Run {
    pub name: String,
    #[serde(flatten)]
    pub used: Totals,
}

#[derive(Debug, Deserialize, Serialize)]
pub struct Build {
    pub note: String,
    pub reviewer: String,
    pub tasks: Vec<Task>,
    pub totals: BuildTotals,
    pub not_counted: String,
}

#[derive(Debug, Deserialize, Serialize)]
pub struct Task {
    pub task: String,
    pub implementer: String,
    #[serde(flatten)]
    pub used: Totals,
    pub review_rounds: u64,
    pub findings_fixed: u64,
}

/// What the agents of one run or one task used.
#[derive(Debug, Deserialize, Serialize)]
pub struct Totals {
    pub agents: u64,
    pub subagent_tokens: u64,
    pub tool_calls: u64,
}

#[derive(Debug, Deserialize, Serialize)]
pub struct BuildTotals {
    #[serde(flatten)]
    pub used: Totals,
    pub review_rounds: u64,
    pub findings_fixed: u64,
}

#[derive(Debug, Deserialize, Serialize)]
pub struct HumanMessages {
    pub approved_for_publication: String,
    pub messages: Vec<String>,
}

impl Ledger {
    pub fn parse(json: &str) -> Result<Self, serde_json::Error> {
        serde_json::from_str(json)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn ledger() -> Ledger {
        Ledger::parse(include_str!("../../slop/ledger.json")).expect("ledger.json is valid")
    }

    #[test]
    fn the_planning_totals_are_the_sum_of_the_runs() {
        let planning = ledger().planning;
        let sum = |measure: fn(&Run) -> u64| planning.runs.iter().map(measure).sum::<u64>();

        assert_eq!(planning.totals.agents, sum(|run| run.used.agents));
        assert_eq!(planning.totals.subagent_tokens, sum(|run| run.used.subagent_tokens));
        assert_eq!(planning.totals.tool_calls, sum(|run| run.used.tool_calls));
    }

    // The page prints the totals, so a task added without its share of them would print a number its rows do not back.
    #[test]
    fn the_build_totals_are_the_sum_of_the_tasks() {
        let build = ledger().build;
        let sum = |measure: fn(&Task) -> u64| build.tasks.iter().map(measure).sum::<u64>();

        assert_eq!(build.totals.used.agents, sum(|task| task.used.agents));
        assert_eq!(build.totals.used.subagent_tokens, sum(|task| task.used.subagent_tokens));
        assert_eq!(build.totals.used.tool_calls, sum(|task| task.used.tool_calls));
        assert_eq!(build.totals.review_rounds, sum(|task| task.review_rounds));
        assert_eq!(build.totals.findings_fixed, sum(|task| task.findings_fixed));
    }

    #[test]
    fn a_missing_measure_is_an_error() {
        assert!(Ledger::parse(r#"{"planning":{"runs":[]}}"#).is_err());
    }
}
