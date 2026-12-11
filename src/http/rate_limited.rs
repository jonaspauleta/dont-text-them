use std::sync::LazyLock;

use laravel::prelude::*;
use serde::Deserialize;
use serde_json::json;

#[derive(Deserialize)]
struct Copy {
    system: System,
}

#[derive(Deserialize)]
struct System {
    #[serde(rename = "rateLimit")]
    rate_limit: Vec<String>,
}

static LINES: LazyLock<Vec<String>> = LazyLock::new(|| {
    serde_json::from_str::<Copy>(include_str!("../../resources/data/copy.json"))
        .expect("copy.json is valid")
        .system
        .rate_limit
});

/// The answer to a request over its rate limit: the status, and a line from `system.rateLimit` in `copy.json` that
/// changes with the second it was refused in.
pub fn response(status: StatusCode) -> Response {
    let second = usize::try_from(laravel::now().timestamp().as_second()).unwrap_or(0);

    (status, Json(json!({ "message": LINES[second % LINES.len()] }))).into_response()
}
