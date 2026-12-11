use laravel::prelude::*;
use serde_json::{Value, json};

use crate::live::resisted;

/// A session ended in a win: one more urge resisted today. The page sends this at most once a load.
pub async fn store() -> laravel::Result<Json<Value>> {
    let resisted = resisted::add_one().await?;

    Ok(Json(json!({ "resisted": resisted })))
}
