//! The urges resisted today: sessions that ended in a win, counted at most once a page per UTC day.

use laravel::cache;
use laravel::prelude::*;
use laravel::time::civil::Date;

use super::digest;

/// Counts the page's win as one more resisted urge, unless the page already counted one today, and returns today's
/// count.
pub async fn add(id: &str) -> laravel::Result<u64> {
    add_on(id, laravel::time::today()).await
}

/// Counts the page's win on `day`. The day is read once, so a win reported across midnight is counted, deduplicated and
/// answered on the same day.
pub async fn add_on(id: &str, day: Date) -> laravel::Result<u64> {
    let day = day.to_string();
    let counted = format!("live:resisted:{day}:{}", digest::keyed(id, day.as_bytes()));
    if !cache::add(&counted, true, 1.days()).await? {
        return on(&day).await;
    }

    let count = cache::increment_or_add(&key(&day), 1, 2.days()).await?;

    Ok(u64::try_from(count).unwrap_or(0))
}

pub async fn today() -> laravel::Result<u64> {
    on(&laravel::time::today().to_string()).await
}

async fn on(day: &str) -> laravel::Result<u64> {
    Ok(cache::get(&key(day)).await?.unwrap_or(0))
}

fn key(day: &str) -> String {
    format!("live:resisted:{day}")
}
