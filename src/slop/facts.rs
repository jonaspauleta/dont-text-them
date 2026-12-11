use serde::{Deserialize, Serialize};

/// `slop/build.json`, written by `tools/slop-stats.mjs`: measurements of the build itself.
#[derive(Debug, Deserialize, Serialize)]
pub struct Facts {
    /// The commit the measures were taken at, so the commit count says which revision it counts.
    pub revision: String,
    pub commits: u64,
    pub tests: Tests,
    pub first_load: FirstLoad,
    pub lines: Lines,
    pub stack_proof: StackProof,
}

#[derive(Debug, Deserialize, Serialize)]
pub struct Tests {
    pub rust: u64,
    pub unit: u64,
    pub browser: u64,
    pub total: u64,
}

#[derive(Debug, Deserialize, Serialize)]
pub struct FirstLoad {
    pub bytes: u64,
    pub budget_bytes: u64,
    /// The parts kept out of the first load, each with the gzipped bytes it adds when it loads.
    pub later: Vec<LaterPart>,
}

#[derive(Debug, Deserialize, Serialize)]
pub struct LaterPart {
    pub part: String,
    pub bytes: u64,
}

#[derive(Debug, Deserialize, Serialize)]
pub struct Lines {
    pub rust: u64,
    pub typescript: u64,
}

/// The live-transport proof of `docs/stack-proof.md`.
#[derive(Debug, Deserialize, Serialize)]
pub struct StackProof {
    pub clients: u64,
    pub seconds: u64,
    pub broadcasts_per_second: u64,
    pub messages_expected: u64,
    pub messages_received: u64,
    pub dropped: u64,
    pub p95_ms: u64,
}

impl Facts {
    pub fn parse(json: &str) -> Result<Self, serde_json::Error> {
        serde_json::from_str(json)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_test_total_is_the_sum_of_the_kinds() {
        let facts = Facts::parse(crate::slop::BUILD_FACTS).expect("build.json is valid");

        assert_eq!(
            facts.tests.total,
            facts.tests.rust + facts.tests.unit + facts.tests.browser
        );
    }
}
