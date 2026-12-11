//! The urges resisted today: sessions that ended in a win, counted once a page load by the page, per UTC day.

use laravel::cache;
use laravel::prelude::*;

/// Counts one more resisted urge and returns today's count.
pub async fn add_one() -> laravel::Result<u64> {
    let count = cache::increment_or_add(&today_key(), 1, 2.days()).await?;

    Ok(u64::try_from(count).unwrap_or(0))
}

pub async fn today() -> laravel::Result<u64> {
    Ok(cache::get(&today_key()).await?.unwrap_or(0))
}

fn today_key() -> String {
    format!("live:resisted:{}", laravel::time::today())
}
