use laravel::prelude::*;

use crate::live::{band, boss, broadcast};

#[laravel::input]
#[validate(anyone)]
pub struct Hits {
    /// The taps of one batch. More than `boss::MOST_HITS_PER_BATCH` count as that many.
    #[validate(required, min_value(1))]
    count: u32,
}

/// A batch of taps on the band's boss. A band that is not real, or not in its 2am hour, has no boss to hit.
pub async fn store(Params(offset): Params<i32>, Valid(hits): Valid<Hits>) -> laravel::Result<Json<boss::Boss>> {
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
