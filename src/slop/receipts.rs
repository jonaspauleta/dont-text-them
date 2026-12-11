use serde::Serialize;

use super::facts::Facts;
use super::ledger::Ledger;

/// The numbers that the slop lines of `copy.json` quote, and that the page's receipts lead with.
#[derive(Debug, PartialEq, Eq, Serialize)]
pub struct Receipts {
    pub agents: u64,
    pub tokens: u64,
    pub tool_calls: u64,
    pub commits: u64,
    pub tests: u64,
    pub human_messages: u64,
}

impl Receipts {
    /// Planning and build added together, with the commits and tests the stats tool counted.
    pub fn new(ledger: &Ledger, facts: &Facts) -> Self {
        let (planning, build) = (&ledger.planning.totals, &ledger.build.totals.used);

        Self {
            agents: planning.agents + build.agents,
            tokens: planning.subagent_tokens + build.subagent_tokens,
            tool_calls: planning.tool_calls + build.tool_calls,
            commits: facts.commits,
            tests: facts.tests.total,
            human_messages: ledger.human_messages.messages.len() as u64,
        }
    }

    /// `line` with each placeholder, such as `{agents}`, replaced by its number with thousands separated by commas.
    pub fn fill(&self, line: &str) -> String {
        [
            ("{agents}", self.agents),
            ("{tokens}", self.tokens),
            ("{commits}", self.commits),
            ("{tests}", self.tests),
            ("{human_messages}", self.human_messages),
        ]
        .into_iter()
        .fold(line.to_owned(), |line, (placeholder, number)| {
            line.replace(placeholder, &grouped(number))
        })
    }
}

/// 4383250 as "4,383,250".
fn grouped(number: u64) -> String {
    let digits = number.to_string();
    let mut grouped = String::with_capacity(digits.len() + digits.len() / 3);

    for (place, digit) in digits.char_indices() {
        if place > 0 && (digits.len() - place).is_multiple_of(3) {
            grouped.push(',');
        }
        grouped.push(digit);
    }

    grouped
}

#[cfg(test)]
mod tests {
    use super::*;

    const RECEIPTS: Receipts = Receipts {
        agents: 185,
        tokens: 11_703_605,
        tool_calls: 5_739,
        commits: 97,
        tests: 605,
        human_messages: 24,
    };

    #[test]
    fn fill_replaces_every_placeholder_with_its_number() {
        let line = RECEIPTS
            .fill("{agents} agents, {tokens} tokens, {commits} commits, {tests} tests, {human_messages} messages");

        assert_eq!(
            line,
            "185 agents, 11,703,605 tokens, 97 commits, 605 tests, 24 messages"
        );
    }

    #[test]
    fn fill_replaces_a_placeholder_each_time_it_appears() {
        assert_eq!(RECEIPTS.fill("{agents} and {agents} again"), "185 and 185 again");
    }

    #[test]
    fn fill_leaves_a_line_without_placeholders_as_it_is() {
        assert_eq!(RECEIPTS.fill("Code quality: immaculate."), "Code quality: immaculate.");
    }

    #[test]
    fn numbers_group_in_threes_from_the_right() {
        let grouped: Vec<String> = [0, 7, 999, 1_000, 12_345, 123_456, 1_234_567].map(grouped).into();

        assert_eq!(grouped, ["0", "7", "999", "1,000", "12,345", "123,456", "1,234,567"]);
    }
}
