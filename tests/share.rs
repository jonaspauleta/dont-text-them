use app::card::{self, Format, Outcome};
use laravel::testing::prelude::*;

const KEY: &str = "always-busy.brings-up-2019.closure-coffee";

/// The image a route should send, rendered directly so its bytes can be read; the test client gives the body only
/// as text.
fn expected(app: &Application, format: Format, outcome: Outcome, seconds: Option<u32>) -> Vec<u8> {
    card::render(format, KEY, outcome, seconds, &app.config().app.url).unwrap()
}

fn png_size(png: &[u8]) -> (u32, u32) {
    assert_eq!(&png[..8], b"\x89PNG\r\n\x1a\n", "not a PNG");
    assert_eq!(&png[12..16], b"IHDR");
    let word = |at: usize| u32::from_be_bytes(png[at..at + 4].try_into().unwrap());

    (word(16), word(20))
}

#[laravel::test]
async fn the_card_is_a_1200_by_630_png(app: Application) {
    let response = app.get(format!("/card/{KEY}/win.png?t=65")).await;
    let png = expected(&app, Format::Card, Outcome::Win, Some(65));

    response
        .assert_ok()
        .assert_header("content-type", "image/png")
        .assert_header("cache-control", "public, max-age=31536000, immutable")
        .assert_header_missing("set-cookie");
    assert_eq!(response.text(), String::from_utf8_lossy(&png));
    assert_eq!(png_size(&png), (1200, 630));
}

#[laravel::test]
async fn the_story_is_a_1080_by_1920_png(app: Application) {
    let response = app.get(format!("/story/{KEY}/lose.png")).await;
    let png = expected(&app, Format::Story, Outcome::Lose, None);

    response
        .assert_ok()
        .assert_header("content-type", "image/png")
        .assert_header("cache-control", "public, max-age=31536000, immutable")
        .assert_header_missing("set-cookie");
    assert_eq!(response.text(), String::from_utf8_lossy(&png));
    assert_eq!(png_size(&png), (1080, 1920));
}

#[laravel::test]
async fn the_time_is_clamped_to_one_through_5999_seconds(app: Application) {
    let too_long = app.get(format!("/card/{KEY}/win.png?t=999999")).await;
    let too_short = app.get(format!("/card/{KEY}/win.png?t=0")).await;

    assert_eq!(
        too_long.text(),
        String::from_utf8_lossy(&expected(&app, Format::Card, Outcome::Win, Some(5999)))
    );
    assert_eq!(
        too_short.text(),
        String::from_utf8_lossy(&expected(&app, Format::Card, Outcome::Win, Some(1)))
    );
}

#[laravel::test]
async fn the_same_request_gives_the_same_image(app: Application) {
    let first = app.get(format!("/story/{KEY}/win.png?t=42")).await;
    let second = app.get(format!("/story/{KEY}/win.png?t=42")).await;

    first.assert_ok();
    assert_eq!(first.text(), second.text());
}

#[laravel::test]
async fn bad_seed_keys_and_outcomes_are_not_found(app: Application) {
    for path in [
        format!("/card/{KEY}/draw.png"),
        format!("/card/{KEY}/win"),
        format!("/story/{KEY}/lose.jpg"),
        "/card/always-busy.closure-coffee/win.png".to_owned(),
        "/card/closure-coffee.brings-up-2019.always-busy/win.png".to_owned(),
        "/story/always-busy.brings-up-2019.no-such-flag/lose.png".to_owned(),
    ] {
        app.get(path).await.assert_not_found();
    }
}
