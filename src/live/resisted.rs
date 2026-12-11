//! The urges resisted today: sessions that ended in a win, counted at most once a page per UTC day.

use laravel::cache;
use laravel::prelude::*;

use super::digest;

/// Counts the page's win as one more resisted urge, unless the page already counted one today, and returns today's
/// count.
pub async fn add(id: &str) -> laravel::Result<u64> {
    let today = laravel::time::today().to_string();
    let counted = format!("live:resisted:{today}:{}", digest::keyed(id, today.as_bytes()));
    if !cache::add(&counted, true, 1.days()).await? {
        return self::today().await;
    }

    let count = cache::increment_or_add(&today_key(), 1, 2.days()).await?;

    Ok(u64::try_from(count).unwrap_or(0))
}

pub async fn today() -> laravel::Result<u64> {
    Ok(cache::get(&today_key()).await?.unwrap_or(0))
}

fn today_key() -> String {
    format!("live:resisted:{}", laravel::time::today())
}
