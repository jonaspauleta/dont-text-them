use laravel::prelude::*;
use serde::Deserialize;

use crate::card::{self, Format, Outcome};

/// The last segment of a share image's path. Anything else is a 404.
#[derive(Deserialize)]
pub enum ShareImage {
    #[serde(rename = "win.png")]
    Win,
    #[serde(rename = "lose.png")]
    Lose,
}

#[laravel::query]
pub struct ShareQuery {
    /// The fight's length in seconds, as any whole number; it is clamped before use.
    t: Option<String>,
}

const SECONDS: std::ops::RangeInclusive<u32> = 1..=5999;

/// Clamps a whole number of seconds to `SECONDS`, however far outside it the number is. Anything that is not a
/// whole number is `None`.
fn clamp_seconds(t: &str) -> Option<u32> {
    let (negative, digits) = t.strip_prefix('-').map_or((false, t), |digits| (true, digits));
    if digits.is_empty() || !digits.bytes().all(|byte| byte.is_ascii_digit()) {
        return None;
    }
    let seconds = match (negative, digits.parse::<u32>()) {
        (true, _) => *SECONDS.start(),
        (false, Ok(seconds)) => seconds,
        (false, Err(_)) => *SECONDS.end(),
    };

    Some(seconds.clamp(*SECONDS.start(), *SECONDS.end()))
}

pub async fn card(
    Params(path): Params<(String, ShareImage)>,
    Query(query): Query<ShareQuery>,
) -> laravel::Result<Response> {
    render(Format::Card, path, query)
}

pub async fn story(
    Params(path): Params<(String, ShareImage)>,
    Query(query): Query<ShareQuery>,
) -> laravel::Result<Response> {
    render(Format::Story, path, query)
}

fn render(format: Format, (seed_key, image): (String, ShareImage), query: ShareQuery) -> laravel::Result<Response> {
    let outcome = match image {
        ShareImage::Win => Outcome::Win,
        ShareImage::Lose => Outcome::Lose,
    };
    let seconds = match query.t {
        Some(t) => Some(clamp_seconds(&t).ok_or_else(|| laravel::abort(404))?),
        None => None,
    };
    let png = card::render(format, &seed_key, outcome, seconds, &laravel::config().app.url)
        .map_err(|_| laravel::abort(404))?;

    Ok(png.with_headers([
        ("content-type", "image/png"),
        ("cache-control", "public, max-age=31536000, immutable"),
    ]))
}
