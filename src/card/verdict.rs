use std::sync::LazyLock;

use serde::Deserialize;

use crate::sprite::{Prng, data, seed_from};

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Outcome {
    Win,
    Lose,
}

#[derive(Deserialize)]
struct Copy {
    share: Share,
}

#[derive(Deserialize)]
struct Share {
    win: Vec<String>,
    lose: Vec<String>,
}

static SHARE: LazyLock<Share> = LazyLock::new(|| {
    serde_json::from_str::<Copy>(include_str!("../../resources/data/copy.json"))
        .expect("copy.json is valid")
        .share
});

/// The randomness stream the verdict draws from (see `seed_from`).
const VERDICT_STREAM: &str = "verdict";

const TIME: &str = "{time}";

/// Stands in for the time in a line that needs one, when the visitor shared none.
const UNTIMED: &str = "a while";

/// One line from `share.win` or `share.lose` in `copy.json`, chosen by the seed key, with the monster's name and
/// the fight's length (as minutes and seconds) filled in. Without a length, lines that need one are skipped.
pub fn verdict(seed_key: &str, outcome: Outcome, monster: &str, seconds: Option<u32>) -> String {
    let lines = match outcome {
        Outcome::Win => &SHARE.win,
        Outcome::Lose => &SHARE.lose,
    };
    let untimed: Vec<&String> = lines.iter().filter(|line| !line.contains(TIME)).collect();
    let candidates = if seconds.is_none() && !untimed.is_empty() {
        untimed
    } else {
        lines.iter().collect()
    };
    let mut random = Prng::new(seed_from(seed_key, data().version, VERDICT_STREAM));
    let time = seconds.map_or_else(
        || UNTIMED.to_owned(),
        |seconds| format!("{}:{:02}", seconds / 60, seconds % 60),
    );

    candidates[random.below(candidates.len())]
        .replace("{monster}", monster)
        .replace(TIME, &time)
}

#[cfg(test)]
mod tests {
    use super::*;

    const KEY: &str = "always-busy.brings-up-2019.closure-coffee";

    #[test]
    fn a_timed_verdict_names_the_monster_and_the_time() {
        let line = verdict(KEY, Outcome::Win, "THE TEST", Some(65));

        assert!(line.contains("THE TEST") && line.contains("1:05"), "{line}");
    }

    #[test]
    fn an_untimed_loss_never_mentions_a_time() {
        for line in SHARE.lose.iter().filter(|line| line.contains(TIME)) {
            assert_ne!(verdict(KEY, Outcome::Lose, "X", None), line.replace("{monster}", "X"));
        }
        assert!(!verdict(KEY, Outcome::Lose, "X", None).contains(UNTIMED));
    }

    #[test]
    fn the_same_key_gives_the_same_verdict() {
        assert_eq!(
            verdict(KEY, Outcome::Win, "X", Some(9)),
            verdict(KEY, Outcome::Win, "X", Some(9))
        );
    }
}
