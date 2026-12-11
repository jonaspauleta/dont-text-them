//! What the /slop page shows. The ledger and the build facts are read at compile time, so the page needs nothing at
//! run time, and the lines of `slop.json` that quote their numbers are filled in here.

mod facts;
mod ledger;
mod receipts;

use std::sync::LazyLock;

use serde::{Deserialize, Serialize};

use facts::Facts;
use ledger::Ledger;
use receipts::Receipts;

/// How the page opens. The words are the owner's: this is why the project exists.
const ORIGIN: &str = "A bored developer had not used all of his Claude Code credits by the end of the week. He had some to spare. So here we are, building slop.";

static LEDGER: LazyLock<Ledger> =
    LazyLock::new(|| Ledger::parse(include_str!("../../slop/ledger.json")).expect("ledger.json is valid"));

static FACTS: LazyLock<Facts> =
    LazyLock::new(|| Facts::parse(include_str!("../../slop/build.json")).expect("build.json is valid"));

static RECEIPTS: LazyLock<Receipts> = LazyLock::new(|| Receipts::new(&LEDGER, &FACTS));

#[derive(Deserialize)]
struct Copy {
    footer: Vec<String>,
    lines: Vec<String>,
}

static COPY: LazyLock<Copy> =
    LazyLock::new(|| serde_json::from_str(include_str!("../../resources/data/slop.json")).expect("slop.json is valid"));

/// The props of the `Slop` page.
#[derive(Serialize)]
pub struct Slop {
    origin: &'static str,
    receipts: &'static Receipts,
    /// The `lines` of `slop.json`, with their numbers filled in.
    lines: Vec<String>,
    ledger: &'static Ledger,
    facts: &'static Facts,
}

pub fn page() -> Slop {
    Slop {
        origin: ORIGIN,
        receipts: &RECEIPTS,
        lines: COPY.lines.iter().map(|line| RECEIPTS.fill(line)).collect(),
        ledger: &LEDGER,
        facts: &FACTS,
    }
}

/// The line under every page: one of the `footer` lines of `slop.json`, filled in, that changes with the second it was asked for.
pub fn footer_line(second: usize) -> String {
    RECEIPTS.fill(&COPY.footer[second % COPY.footer.len()])
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_line_and_footer_is_filled_in_completely() {
        let page = page();

        assert_eq!(page.lines.len(), COPY.lines.len());
        for line in page
            .lines
            .iter()
            .chain((0..COPY.footer.len()).map(footer_line).collect::<Vec<_>>().iter())
        {
            assert!(!line.contains(['{', '}']), "{line}");
        }
    }

    #[test]
    fn the_footer_visits_every_line() {
        let seen: std::collections::HashSet<String> = (0..COPY.footer.len()).map(footer_line).collect();

        assert_eq!(seen.len(), COPY.footer.len());
    }
}
