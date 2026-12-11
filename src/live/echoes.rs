//! Echoes: a rolling record of each band's hits by when in the 2am hour they landed, with nothing about who landed
//! them. A quiet night replays the night before.

use laravel::cache;
use laravel::prelude::*;
use serde::Serialize;

/// Hits are recorded to the nearest 10 seconds of the hour.
pub const SLOT_SECONDS: u32 = 10;
const SLOTS: u32 = 3_600 / SLOT_SECONDS;

/// Kept long enough for the next night's hour to replay them.
const KEPT_DAYS: i64 = 2;

/// One night's echoes in a band.
#[derive(Debug, Serialize)]
pub struct Echoes {
    /// Every hit the band landed that night.
    pub total: u64,
    /// The hits by when they landed: the second of the hour each slot starts at, and the hits in it.
    pub hits: Vec<(u32, u64)>,
}

/// Records `count` hits that landed in the band at `second_of_hour` on `night`.
pub async fn record(offset: i32, night: i64, second_of_hour: u32, count: u32) -> laravel::Result<()> {
    let slot = second_of_hour / SLOT_SECONDS;

    cache::increment_or_add(&slot_key(offset, night, slot), i64::from(count), KEPT_DAYS.days()).await?;
    cache::increment_or_add(&total_key(offset, night), i64::from(count), KEPT_DAYS.days()).await?;

    Ok(())
}

/// The band's echoes from the night before `night`, or `None` when nobody hit anything then.
pub async fn night_before(offset: i32, night: i64) -> laravel::Result<Option<Echoes>> {
    let night = night - 1;
    let total: u64 = cache::get(&total_key(offset, night)).await?.unwrap_or(0);
    if total == 0 {
        return Ok(None);
    }

    let counts: Vec<Option<u64>> = cache::many((0..SLOTS).map(|slot| slot_key(offset, night, slot))).await?;
    let hits = (0..SLOTS)
        .zip(counts)
        .filter_map(|(slot, count)| {
            count
                .filter(|&count| count > 0)
                .map(|count| (slot * SLOT_SECONDS, count))
        })
        .collect();

    Ok(Some(Echoes { total, hits }))
}

fn slot_key(offset: i32, night: i64, slot: u32) -> String {
    format!("live:echoes:{offset}:{night}:{slot}")
}

fn total_key(offset: i32, night: i64) -> String {
    format!("live:echoes:{offset}:{night}:total")
}
