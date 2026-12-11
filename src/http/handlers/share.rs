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
    /// The fight's length in seconds.
    t: Option<u32>,
}

const SECONDS: std::ops::RangeInclusive<u32> = 1..=5999;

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
    let seconds = query.t.map(|t| t.clamp(*SECONDS.start(), *SECONDS.end()));
    let png = card::render(format, &seed_key, outcome, seconds, &laravel::config().app.url)
        .map_err(|_| laravel::abort(404))?;

    Ok(png.with_headers([
        ("content-type", "image/png"),
        ("cache-control", "public, max-age=31536000, immutable"),
    ]))
}
