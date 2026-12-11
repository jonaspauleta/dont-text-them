//! The "U UP?" boss: one shared health pool per band, alive only during the band's 2am hour.

use laravel::cache;
use laravel::prelude::*;
use serde::Serialize;

use super::{band, echoes, presence};

/// Each person awake in the band when the first hit lands adds this much health. At four taps a second, a band that
/// all taps together brings it down in 100 seconds, however many it is.
pub const HEALTH_PER_PERSON: u64 = 400;

/// The most hits one request may carry: a quarter second of very fast tapping.
pub const MOST_HITS_PER_BATCH: u32 = 20;

/// Long enough to outlast the hour the boss lives in.
const KEPT_HOURS: i64 = 2;

/// The boss as everyone in the band sees it.
#[derive(Debug, Clone, Serialize)]
pub struct Boss {
    pub offset: i32,
    pub health: u64,
    pub max_health: u64,
    pub hits: u64,
}

/// The boss's health when the first hit lands, from how many people are awake in the band then. Nobody awake still
/// means the visitor landing the hit.
pub fn max_health(awake: u64) -> u64 {
    HEALTH_PER_PERSON * awake.max(1)
}

/// The band's boss now, or `None` outside the band's 2am hour. Before the first hit its health is what the first hit
/// would create.
pub async fn find(offset: i32) -> laravel::Result<Option<Boss>> {
    let now = laravel::now().timestamp();
    if !band::is_2am(offset, now) {
        return Ok(None);
    }

    let night = band::night(offset, now);
    let stored: Vec<Option<u64>> = cache::many([max_health_key(offset, night), hits_key(offset, night)]).await?;
    let max_health = match stored[0] {
        Some(max_health) => max_health,
        None => max_health(presence::awake_in(offset).await?),
    };

    Ok(Some(boss(offset, max_health, stored[1].unwrap_or(0))))
}

/// Lands up to `MOST_HITS_PER_BATCH` hits on the band's boss and returns it, or `None` outside the band's 2am hour.
/// Hits on a boss that is already down change nothing.
pub async fn hit(offset: i32, count: u32) -> laravel::Result<Option<Boss>> {
    let now = laravel::now().timestamp();
    if !band::is_2am(offset, now) {
        return Ok(None);
    }

    let night = band::night(offset, now);
    let max_health = health_pool(offset, night).await?;
    let hits: u64 = cache::get(&hits_key(offset, night)).await?.unwrap_or(0);
    if hits >= max_health {
        return Ok(Some(boss(offset, max_health, hits)));
    }

    let count = count.min(MOST_HITS_PER_BATCH);
    let hits = cache::increment_or_add(&hits_key(offset, night), i64::from(count), KEPT_HOURS.hours()).await?;
    echoes::record(offset, night, band::second_of_hour(offset, now), count).await?;

    Ok(Some(boss(offset, max_health, u64::try_from(hits).unwrap_or(0))))
}

/// The night's health pool, created by the first hit from the band's awake count then.
async fn health_pool(offset: i32, night: i64) -> laravel::Result<u64> {
    let key = max_health_key(offset, night);
    if let Some(max_health) = cache::get(&key).await? {
        return Ok(max_health);
    }

    let created = max_health(presence::awake_in(offset).await?);
    if cache::add(&key, created, KEPT_HOURS.hours()).await? {
        return Ok(created);
    }

    // Another first hit created it a moment earlier...
    Ok(cache::get(&key).await?.unwrap_or(created))
}

fn boss(offset: i32, max_health: u64, hits: u64) -> Boss {
    Boss {
        offset,
        health: max_health.saturating_sub(hits),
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

    #[test]
    fn health_grows_with_each_person_awake_and_never_starts_at_nothing() {
        assert_eq!(max_health(0), 400);
        assert_eq!(max_health(1), 400);
        assert_eq!(max_health(3), 1_200);
        assert_eq!(max_health(250), 100_000);
    }

    #[test]
    fn health_falls_with_the_hits_and_stops_at_zero() {
        assert_eq!(boss(60, 400, 0).health, 400);
        assert_eq!(boss(60, 400, 399).health, 1);
        assert_eq!(boss(60, 400, 415).health, 0);
    }
}
