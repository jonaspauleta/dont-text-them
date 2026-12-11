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
    #[serde(rename = "winUntimed")]
    win_untimed: Vec<String>,
    lose: Vec<String>,
}

static SHARE: LazyLock<Share> = LazyLock::new(|| {
    serde_json::from_str::<Copy>(include_str!("../../resources/data/copy.json"))
        .expect("copy.json is valid")
        .share
});

/// The randomness stream the verdict draws from (see `seed_from`).
const VERDICT_STREAM: &str = "verdict";

/// One line from `share.win`, `share.winUntimed` or `share.lose` in `copy.json`, chosen by the seed key, with the
/// monster's name and the fight's length (as minutes and seconds) filled in. A win shared without a length uses
/// `share.winUntimed`, whose lines need none.
pub fn verdict(seed_key: &str, outcome: Outcome, monster: &str, seconds: Option<u32>) -> String {
    let lines = match (outcome, seconds) {
        (Outcome::Win, Some(_)) => &SHARE.win,
        (Outcome::Win, None) => &SHARE.win_untimed,
        (Outcome::Lose, _) => &SHARE.lose,
    };
    let mut random = Prng::new(seed_from(seed_key, data().version, VERDICT_STREAM));
    let line = lines[random.below(lines.len())].replace("{monster}", monster);

    match seconds {
        Some(seconds) => line.replace("{time}", &format!("{}:{:02}", seconds / 60, seconds % 60)),
        None => line,
    }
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
    fn an_untimed_win_comes_from_the_untimed_lines() {
        let line = verdict(KEY, Outcome::Win, "X", None);

        assert!(
            SHARE
                .win_untimed
                .iter()
                .any(|template| template.replace("{monster}", "X") == line),
            "{line}"
        );
    }

    #[test]
    fn a_loss_comes_from_the_losing_lines() {
        let line = verdict(KEY, Outcome::Lose, "X", Some(9));

        assert!(
            SHARE
                .lose
                .iter()
                .any(|template| template.replace("{monster}", "X") == line),
            "{line}"
        );
    }

    #[test]
    fn the_same_key_gives_the_same_verdict() {
        assert_eq!(
            verdict(KEY, Outcome::Win, "X", Some(9)),
            verdict(KEY, Outcome::Win, "X", Some(9))
        );
    }
}
