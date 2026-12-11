//! The "U UP?" boss: one shared health pool per band, alive only during the band's 2am hour.

use laravel::cache;
use laravel::prelude::*;
use laravel::time::Timestamp;
use serde::Serialize;
use serde::de::DeserializeOwned;

use super::{band, echoes, presence};

/// The health of a boss only the visitor landing the first hit is awake for: 100 seconds of tapping four times a second.
pub const FIRST_PERSON_HEALTH: u64 = 400;

/// What each other person awake in the band when the first hit lands adds. Many of them are still picking flags, or
/// never come, so one visitor tapping four times a second still brings down a boss sized for 40 in about 8 minutes.
pub const HEALTH_PER_OTHER_PERSON: u64 = 40;

/// The largest boss, reached at 91 awake: about 17 minutes of one visitor tapping four times a second, inside the hour
/// it lives.
pub const MOST_HEALTH: u64 = 4_000;

/// The most hits one request may carry: a quarter second of very fast tapping.
pub const MOST_HITS_PER_BATCH: u32 = 20;

/// Long enough to outlast the hour the boss lives in.
const KEPT_HOURS: i64 = 2;

/// The boss as everyone in the band sees it.
#[derive(Debug, Clone, Serialize)]
pub struct Boss {
    pub offset: i32,
    /// When the server first saw this boss, in milliseconds. A boss lost with the cache, or the next night's, is born
    /// later, so a browser can tell a new boss from a late answer about the one it shows.
    pub generation: i64,
    pub health: u64,
    pub max_health: u64,
    pub hits: u64,
}

/// The boss's health when the first hit lands, from how many people are awake in the band then. Nobody awake still
/// means the visitor landing the hit.
pub fn max_health(awake: u64) -> u64 {
    let others = awake.saturating_sub(1);

    FIRST_PERSON_HEALTH
        .saturating_add(others.saturating_mul(HEALTH_PER_OTHER_PERSON))
        .min(MOST_HEALTH)
}

/// The band's boss now, or `None` outside the band's 2am hour. Before the first hit its health is what the first hit
/// would create.
pub async fn find(offset: i32) -> laravel::Result<Option<Boss>> {
    let now = laravel::now().timestamp();
    if !band::is_2am(offset, now) {
        return Ok(None);
    }

    let night = band::night(offset, now);
    let generation = generation(offset, night, now).await?;
    let stored: Vec<Option<u64>> = cache::many([max_health_key(offset, night), hits_key(offset, night)]).await?;
    let max_health = match stored[0] {
        Some(max_health) => max_health,
        None => max_health(presence::awake_in(offset).await?),
    };

    Ok(Some(boss(offset, generation, max_health, stored[1].unwrap_or(0))))
}

/// Lands up to `MOST_HITS_PER_BATCH` hits on the band's boss and returns it, or `None` outside the band's 2am hour.
/// Hits on a boss that is already down change nothing.
pub async fn hit(offset: i32, count: u32) -> laravel::Result<Option<Boss>> {
    let now = laravel::now().timestamp();
    if !band::is_2am(offset, now) {
        return Ok(None);
    }

    let night = band::night(offset, now);
    let generation = generation(offset, night, now).await?;
    let max_health = health_pool(offset, night).await?;
    let count = count.min(MOST_HITS_PER_BATCH);
    // One increment both takes the batch and says what was left before it, so two batches that finish the boss
    // together cannot both land in full...
    let hits = cache::increment_or_add(&hits_key(offset, night), i64::from(count), KEPT_HOURS.hours()).await?;
    let hits = u64::try_from(hits).unwrap_or(0);

    let landed = landed(max_health, hits, count);
    if landed > 0
        && let Err(error) = echoes::record(offset, night, band::second_of_hour(offset, now), landed).await
    {
        // The hits have landed: a lost echo must not turn them into a failed request...
        laravel::report(error);
    }

    Ok(Some(boss(offset, generation, max_health, hits)))
}

/// How many of a batch of `count` hits landed, when the band's hit counter reads `hits` with the batch included: only
/// what the boss had left before it.
pub fn landed(max_health: u64, hits: u64, count: u32) -> u32 {
    let before = hits.saturating_sub(u64::from(count));

    u32::try_from(max_health.saturating_sub(before).min(u64::from(count))).unwrap_or(count)
}

/// The night's health pool, created by the first hit from the band's awake count then.
async fn health_pool(offset: i32, night: i64) -> laravel::Result<u64> {
    let key = max_health_key(offset, night);
    if let Some(max_health) = cache::get(&key).await? {
        return Ok(max_health);
    }

    first_kept(&key, max_health(presence::awake_in(offset).await?)).await
}

/// When the server first saw the night's boss, set by whoever asks first.
async fn generation(offset: i32, night: i64, now: Timestamp) -> laravel::Result<i64> {
    let key = format!("live:uup:{offset}:{night}:generation");
    if let Some(generation) = cache::get(&key).await? {
        return Ok(generation);
    }

    first_kept(&key, now.as_millisecond()).await
}

/// Keeps `value` under `key` unless another request kept one a moment earlier, and returns whichever is kept.
async fn first_kept<T>(key: &str, value: T) -> laravel::Result<T>
where
    T: Serialize + DeserializeOwned + Clone + Send + Sync + 'static,
{
    if cache::add(key, value.clone(), KEPT_HOURS.hours()).await? {
        return Ok(value);
    }

    Ok(cache::get(key).await?.unwrap_or(value))
}

/// The boss after `hits`. The counter keeps taking batches once the boss is down, but only the hits that landed count.
fn boss(offset: i32, generation: i64, max_health: u64, hits: u64) -> Boss {
    let hits = hits.min(max_health);

    Boss {
        offset,
        generation,
        health: max_health - hits,
        max_health,
        hits,
    }
}

fn max_health_key(offset: i32, night: i64) -> String {
    format!("live:uup:{offset}:{night}:max_health")
}

fn hits_key(offset: i32, night: i64) -> String {
    format!("live:uup:{offset}:{night}:hits")
}

#[cfg(test)]
mod tests {
    use super::*;

    /// How long one visitor tapping four times a second takes to bring down a boss with `health`.
    fn alone(health: u64) -> u64 {
        health.div_ceil(4)
    }

    #[test]
    fn health_grows_with_each_person_awake_and_never_starts_at_nothing() {
        assert_eq!(max_health(0), 400);
        assert_eq!(max_health(1), 400);
        assert_eq!(max_health(3), 480);
        assert!(max_health(41) > max_health(40));
    }

    #[test]
    fn one_visitor_beats_a_boss_sized_for_40_awake_pages_in_under_10_minutes() {
        assert!(alone(max_health(40)) < 10 * 60, "{} seconds", alone(max_health(40)));
    }

    #[test]
    fn one_visitor_beats_the_largest_boss_in_under_20_minutes() {
        assert_eq!(max_health(u64::MAX), max_health(1_000_000));
        assert!(
            alone(max_health(u64::MAX)) < 20 * 60,
            "{} seconds",
            alone(max_health(u64::MAX))
        );
    }

    #[test]
    fn health_falls_with_the_hits_and_stops_at_zero() {
        assert_eq!(boss(60, 0, 400, 0).health, 400);
        assert_eq!(boss(60, 0, 400, 399).health, 1);
        assert_eq!(boss(60, 0, 400, 415).health, 0);
        assert_eq!(boss(60, 0, 400, 415).hits, 400);
    }

    #[test]
    fn a_batch_lands_only_what_the_boss_had_left_before_it() {
        assert_eq!(landed(400, 20, 20), 20);
        assert_eq!(landed(400, 390, 20), 20);
        assert_eq!(landed(400, 410, 20), 10);
        assert_eq!(landed(400, 420, 20), 0);
        assert_eq!(landed(400, 900, 20), 0);
    }
}
