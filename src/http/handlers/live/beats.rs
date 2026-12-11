use laravel::prelude::*;
use laravel::validation::{ValidRequest, invalid};
use serde_json::{Value, json};

use crate::live::{band, presence};

#[laravel::input]
#[validate(anyone)]
pub struct Beat {
    /// The page's random id, held only in its memory.
    #[validate(required, regex(r"\A[0-9a-f]{16}\z"))]
    id: String,
    /// The page's UTC offset in minutes.
    offset: i32,
}

/// An open page says it is still here. The answer is how many people are awake now.
pub async fn store(beat: ValidRequest<Beat>) -> laravel::Result<Json<Value>> {
    if !band::is_real(beat.offset) {
        invalid!(offset => "The offset must be a real UTC offset.");
    }

    let awake = presence::beat(&beat.id, beat.offset, beat.request().ip()).await?;

    Ok(Json(json!({ "awake": awake })))
}
