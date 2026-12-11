use laravel::prelude::*;
use serde_json::{Value, json};

use crate::live::resisted;

#[laravel::input]
#[validate(anyone)]
pub struct Win {
    /// The page's random id, the one its beats carry.
    #[validate(required, regex(r"\A[0-9a-f]{16}\z"))]
    id: String,
}

/// A session ended in a win: one more urge resisted today, once a page however often it says so.
pub async fn store(Valid(win): Valid<Win>) -> laravel::Result<Json<Value>> {
    let resisted = resisted::add(&win.id).await?;

    Ok(Json(json!({ "resisted": resisted })))
}
