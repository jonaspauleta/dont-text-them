use laravel::prelude::*;
use laravel::rate_limit::{self, Limit};

use crate::live::{band, boss, broadcast};

/// Each page may send a batch every 250 milliseconds. Pages behind one address also share the route's ceiling.
const BATCHES_PER_PAGE: Limit = Limit::per_minute(480);

#[laravel::input]
#[validate(anyone)]
pub struct Hits {
    /// The page's random id, the one its beats carry.
    #[validate(required, regex(r"\A[0-9a-f]{16}\z"))]
    id: String,
    /// The taps of one batch. More than `boss::MOST_HITS_PER_BATCH` count as that many.
    #[validate(required, min_value(1))]
    count: u32,
}

/// A batch of taps on the band's boss. A band that is not real, or not in its 2am hour, has no boss to hit.
pub async fn store(Params(offset): Params<i32>, Valid(hits): Valid<Hits>) -> laravel::Result<Json<boss::Boss>> {
    rate_limit::attempt(&format!("live-hits|page:{}", hits.id), BATCHES_PER_PAGE).await??;
    if !band::is_real(offset) {
        return Err(laravel::abort(404));
    }
    let boss = boss::hit(offset, hits.count)
        .await?
        .ok_or_else(|| laravel::abort(404))?;

    // The hit has landed whether or not the browsers watching hear of it...
    if let Err(error) = broadcast::publish(offset).await {
        laravel::report(error);
    }

    Ok(Json(boss))
}
