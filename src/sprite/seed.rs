use std::fmt;

use super::data::{Flag, flags};

const FLAGS_PER_MONSTER: usize = 3;
const SEPARATOR: char = '.';

/// A seed key that is not three known, different flag ids in alphabetical order.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct InvalidSeedKey(pub String);

impl fmt::Display for InvalidSeedKey {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(formatter, "invalid seed key \"{}\"", self.0)
    }
}

impl std::error::Error for InvalidSeedKey {}

/// The three flags of a seed key, in key order. Unknown, repeated, missing or unsorted ids are rejected.
pub fn parse_seed_key(seed_key: &str) -> Result<[&'static Flag; FLAGS_PER_MONSTER], InvalidSeedKey> {
    let invalid = || InvalidSeedKey(seed_key.to_owned());
    let ids: Vec<&str> = seed_key.split(SEPARATOR).collect();
    let known = ids
        .iter()
        .map(|id| flags().iter().find(|flag| flag.id == *id))
        .collect::<Option<Vec<_>>>()
        .ok_or_else(invalid)?;

    if !ids.is_sorted_by(|a, b| a < b) {
        return Err(invalid());
    }

    known.try_into().map_err(|_| invalid())
}

/// Every seed key, 2,024 of them, in alphabetical order.
pub fn all_seed_keys() -> Vec<String> {
    let mut ids: Vec<&str> = flags().iter().map(|flag| flag.id.as_str()).collect();
    ids.sort_unstable();

    let mut keys = Vec::new();
    for (a, first) in ids.iter().enumerate() {
        for (b, second) in ids.iter().enumerate().skip(a + 1) {
            for third in &ids[b + 1..] {
                keys.push([*first, *second, *third].join(&SEPARATOR.to_string()));
            }
        }
    }

    keys
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_key_is_three_known_ids_in_order() {
        let key = &all_seed_keys()[0];
        let ids: Vec<&str> = key.split('.').collect();

        assert!(parse_seed_key(key).is_ok());
        assert!(parse_seed_key(&[ids[1], ids[0], ids[2]].join(".")).is_err());
        assert!(parse_seed_key(&[ids[0], ids[0], ids[2]].join(".")).is_err());
        assert!(parse_seed_key(&[ids[0], ids[1]].join(".")).is_err());
        assert!(parse_seed_key(&format!("{key}.zzz")).is_err());
        assert!(parse_seed_key(&[ids[0], ids[1], "no-such-flag"].join(".")).is_err());
        assert!(parse_seed_key("").is_err());
    }
}
