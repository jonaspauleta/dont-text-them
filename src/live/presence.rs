//! Who is awake, without knowing who anyone is. Each open page sends a beat every 30 seconds with a random id that lives
//! only in its memory. The cache counts each page once a minute, overall and in the page's band, under a digest of its
//! id that changes every minute, so the id itself is never kept.

use laravel::cache;
use laravel::prelude::*;
use laravel::time::Timestamp;
use sha2::{Digest, Sha256};

/// Long enough to read the last full minute while the next one fills.
const KEPT_MINUTES: i64 = 3;

/// Counts a page's beat, once a minute however often it beats, and returns how many people are awake now.
pub async fn beat(id: &str, offset: i32) -> laravel::Result<u64> {
    let minute = minute_of(laravel::now().timestamp());

    let seen = format!("live:beat:{minute}:{}", seen_as(id, minute));
    if cache::add(&seen, true, 2.minutes()).await? {
        cache::increment_or_add(&count_key("all", minute), 1, KEPT_MINUTES.minutes()).await?;
        cache::increment_or_add(&count_key(&offset.to_string(), minute), 1, KEPT_MINUTES.minutes()).await?;
    }

    awake().await
}

/// How many people are awake now, across every band.
pub async fn awake() -> laravel::Result<u64> {
    awake_by("all").await
}

/// How many people are awake now in the band.
pub async fn awake_in(offset: i32) -> laravel::Result<u64> {
    awake_by(&offset.to_string()).await
}

/// The minute whose count is "awake now" at `at`: the last full one. The minute still filling would count only the
/// pages that have beaten in it so far.
pub fn estimate_minute(at: Timestamp) -> i64 {
    minute_of(at) - 1
}

async fn awake_by(group: &str) -> laravel::Result<u64> {
    let minute = estimate_minute(laravel::now().timestamp());

    Ok(cache::get(&count_key(group, minute)).await?.unwrap_or(0))
}

/// The page as one minute's counts know it: a digest of its id keyed with the application key and the minute. A page
/// cannot be followed from one minute to the next, and the id cannot be read back.
fn seen_as(id: &str, minute: i64) -> String {
    let key = laravel::config().app.key.clone().unwrap_or_default();
    let digest = Sha256::new()
        .chain_update(key)
        .chain_update(minute.to_be_bytes())
        .chain_update(id)
        .finalize();

    digest[..16].iter().map(|byte| format!("{byte:02x}")).collect()
}

fn count_key(group: &str, minute: i64) -> String {
    format!("live:awake:{group}:{minute}")
}

fn minute_of(at: Timestamp) -> i64 {
    at.as_second().div_euclid(60)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn at(text: &str) -> Timestamp {
        text.parse().expect("a timestamp")
    }

    #[test]
    fn the_estimate_reads_the_last_full_minute() {
        let ten = minute_of(at("2026-12-11T10:00:00Z"));

        assert_eq!(estimate_minute(at("2026-12-11T10:00:00Z")), ten - 1);
        assert_eq!(estimate_minute(at("2026-12-11T10:00:59Z")), ten - 1);
        assert_eq!(estimate_minute(at("2026-12-11T10:01:00Z")), ten);
    }
}
