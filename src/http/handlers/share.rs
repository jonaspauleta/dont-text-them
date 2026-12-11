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
    /// The fight's length in seconds, as any whole number.
    t: Option<String>,
}

/// The times a share image writes: up to 99:59.
const SECONDS: std::ops::RangeInclusive<u32> = 1..=5999;

/// The seconds a share image writes for `t`, a whole number however far outside `SECONDS`. Less than a second reads as
/// one, and a fight longer than the image can write gets no time at all (`Some(None)`), never a wrong one. Like the
/// framework's integer query values, it allows surrounding whitespace and a leading `+`. Anything that is not a whole
/// number is `None`.
fn written_seconds(t: &str) -> Option<Option<u32>> {
    let t = t.trim();
    let (negative, digits) = match t.strip_prefix('-') {
        Some(digits) => (true, digits),
        None => (false, t.strip_prefix('+').unwrap_or(t)),
    };
    if digits.is_empty() || !digits.bytes().all(|byte| byte.is_ascii_digit()) {
        return None;
    }

    Some(match (negative, digits.parse::<u32>()) {
        (false, Ok(seconds)) if seconds > *SECONDS.end() => None,
        (false, Ok(seconds)) => Some(seconds.max(*SECONDS.start())),
        (false, Err(_)) => None,
        (true, _) => Some(*SECONDS.start()),
    })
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
        Some(t) => written_seconds(&t).ok_or_else(|| laravel::abort(404))?,
        None => None,
    };
    let png = card::render(format, &seed_key, outcome, seconds, &laravel::config().app.url)
        .map_err(|_| laravel::abort(404))?;

    Ok(png.with_headers([
        ("content-type", "image/png"),
        ("cache-control", "public, max-age=86400"),
    ]))
}
