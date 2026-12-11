use super::data::data;
use super::prng::{Prng, seed_from};
use super::seed::{InvalidSeedKey, parse_seed_key};

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct MonsterName {
    pub name: String,
    pub level: u32,
}

/// The randomness stream the name draws from (see `seed_from`).
const NAME_STREAM: &str = "name";

const MAX_LEVEL: usize = 99;

/// "THE {adjective} {archetype}" from two different flags of the key, plus a level from 1 to 99, drawn as
/// `monsterName` in `resources/js/sprite/name.ts` describes.
pub fn monster_name(seed_key: &str) -> Result<MonsterName, InvalidSeedKey> {
    let flags = parse_seed_key(seed_key)?;
    let mut random = Prng::new(seed_from(seed_key, data().version, NAME_STREAM));
    let adjective = random.below(flags.len());
    let archetype = (adjective + 1 + random.below(flags.len() - 1)) % flags.len();
    let level = 1 + random.below(MAX_LEVEL);
    let archetype = &flags[archetype].archetype;

    Ok(MonsterName {
        name: format!(
            "THE {} {}",
            flags[adjective].adjective,
            archetype.strip_prefix("THE ").unwrap_or(archetype)
        ),
        level: u32::try_from(level).expect("levels stop at 99"),
    })
}
