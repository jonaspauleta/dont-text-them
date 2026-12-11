use laravel::prelude::*;
use serde::Deserialize;

use crate::card::{self, Format, Outcome};
use crate::http::renders::Renders;
use crate::sprite::parse_seed_key;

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

/// How long the edge and browsers keep an image, or the move to its address.
const CACHED: &str = "public, max-age=86400";

/// When a client turned away for want of a place to draw in may ask again, in seconds.
const RETRY_AFTER: &str = "5";

pub async fn card(
    Params(path): Params<(String, ShareImage)>,
    Query(query): Query<ShareQuery>,
    renders: Inject<Renders>,
    request: Request,
) -> laravel::Result<Response> {
    show(Format::Card, path, query, &renders, &request).await
}

pub async fn story(
    Params(path): Params<(String, ShareImage)>,
    Query(query): Query<ShareQuery>,
    renders: Inject<Renders>,
    request: Request,
) -> laravel::Result<Response> {
    show(Format::Story, path, query, &renders, &request).await
}

/// Draws the picture the address asks for. Addresses that draw the same picture are moved to the one address it has,
/// so the edge keeps one copy of each, and a picture that finds every place to draw in taken is turned away.
async fn show(
    format: Format,
    (seed_key, image): (String, ShareImage),
    query: ShareQuery,
    renders: &Renders,
    request: &Request,
) -> laravel::Result<Response> {
    let picture = Picture::read(format, seed_key, image, query.t.as_deref())?;
    let address = picture.address();
    if asked_for(request) != address {
        return Ok((
            StatusCode::MOVED_PERMANENTLY,
            [("location", address.as_str()), ("cache-control", CACHED)],
        )
            .into_response());
    }

    let Some(place) = renders.admit().await else {
        return Ok(busy());
    };
    let app_url = laravel::config().app.url.clone();
    let png = place.draw(move || picture.render(&app_url)).await??;

    Ok(png.with_headers([("content-type", "image/png"), ("cache-control", CACHED)]))
}

/// Everything that changes a share image, read from its address and checked before anything is drawn.
struct Picture {
    format: Format,
    seed_key: String,
    outcome: Outcome,
    /// The time a win writes. A loss writes none.
    seconds: Option<u32>,
}

impl Picture {
    fn read(format: Format, seed_key: String, image: ShareImage, t: Option<&str>) -> laravel::Result<Self> {
        parse_seed_key(&seed_key).map_err(|_| laravel::abort(404))?;
        let (outcome, seconds) = match (image, t) {
            (ShareImage::Win, Some(t)) => (Outcome::Win, written_seconds(t).ok_or_else(|| laravel::abort(404))?),
            (ShareImage::Win, None) => (Outcome::Win, None),
            (ShareImage::Lose, _) => (Outcome::Lose, None),
        };

        Ok(Self {
            format,
            seed_key,
            outcome,
            seconds,
        })
    }

    /// The one address that draws this picture.
    fn address(&self) -> String {
        let format = match self.format {
            Format::Card => "card",
            Format::Story => "story",
        };
        let image = match (self.outcome, self.seconds) {
            (Outcome::Win, Some(seconds)) => format!("win.png?t={seconds}"),
            (Outcome::Win, None) => "win.png".to_owned(),
            (Outcome::Lose, _) => "lose.png".to_owned(),
        };

        format!("/{format}/{}/{image}", self.seed_key)
    }

    fn render(&self, app_url: &str) -> laravel::Result<Vec<u8>> {
        card::render(self.format, &self.seed_key, self.outcome, self.seconds, app_url).map_err(|_| laravel::abort(404))
    }
}

/// The path and query the client sent, as it sent them.
fn asked_for(request: &Request) -> String {
    match request.uri().query() {
        Some(query) => format!("{}?{query}", request.path()),
        None => request.path().to_owned(),
    }
}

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

/// Every place to draw in stayed taken. Nothing has been drawn, and the edge must not keep this answer.
fn busy() -> Response {
    (
        StatusCode::SERVICE_UNAVAILABLE,
        [("retry-after", RETRY_AFTER), ("cache-control", "no-store")],
    )
        .into_response()
}
