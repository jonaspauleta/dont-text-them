//! Who is awake, without knowing who anyone is. Each open page sends a beat every 30 seconds with a random id that lives
//! only in its memory. The cache counts each id once a minute, overall and in the page's band.

use laravel::cache;
use laravel::prelude::*;

/// Long enough to read the last full minute while the next one fills.
const KEPT_MINUTES: i64 = 3;

/// Counts a page's beat, once a minute however often it beats, and returns how many people are awake now.
pub async fn beat(id: &str, offset: i32) -> laravel::Result<u64> {
    let minute = current_minute();

    if cache::add(&format!("live:beat:{minute}:{id}"), true, 2.minutes()).await? {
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

/// The estimate of who is awake now: the pages seen in the last full minute. A minute that has already seen more is
/// the better count, such as the first minute after a quiet one.
pub fn estimate(last_full_minute: u64, this_minute: u64) -> u64 {
    last_full_minute.max(this_minute)
}

async fn awake_by(group: &str) -> laravel::Result<u64> {
    let minute = current_minute();
    let counts: Vec<Option<u64>> = cache::many([count_key(group, minute - 1), count_key(group, minute)]).await?;

    Ok(estimate(counts[0].unwrap_or(0), counts[1].unwrap_or(0)))
}

fn count_key(group: &str, minute: i64) -> String {
    format!("live:awake:{group}:{minute}")
}

fn current_minute() -> i64 {
    laravel::now().timestamp().as_second().div_euclid(60)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_estimate_is_the_last_full_minute_unless_this_one_has_seen_more() {
        assert_eq!(estimate(0, 0), 0);
        assert_eq!(estimate(12, 3), 12);
        assert_eq!(estimate(12, 12), 12);
        assert_eq!(estimate(0, 1), 1);
        assert_eq!(estimate(4, 9), 9);
    }
}
