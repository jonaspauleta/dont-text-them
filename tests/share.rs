use laravel::axum::body::{Body, to_bytes};
use laravel::axum::http::Request;
use laravel::testing::prelude::*;
use tower::ServiceExt;

const KEY: &str = "always-busy.brings-up-2019.closure-coffee";

/// The raw body of a GET request. The test client gives the body only as lossy text, so this sends the request
/// through the application's router directly.
async fn body(app: &Application, path: &str) -> Vec<u8> {
    let request = Request::get(path).body(Body::empty()).unwrap();
    let response = app.clone().into_router().oneshot(request).await.unwrap();

    to_bytes(response.into_body(), usize::MAX).await.unwrap().to_vec()
}

/// Decodes a PNG fully and returns its width and height.
fn png_size(png: &[u8]) -> (u32, u32) {
    let mut reader = png::Decoder::new(std::io::Cursor::new(png))
        .read_info()
        .expect("a PNG header");
    let mut pixels = vec![0; reader.output_buffer_size().expect("a sane size")];
    let frame = reader.next_frame(&mut pixels).expect("PNG pixel data");
    reader.finish().expect("a complete PNG through IEND");

    (frame.width, frame.height)
}

#[laravel::test]
async fn the_card_is_a_1200_by_630_png(app: Application) {
    let response = app.get(format!("/card/{KEY}/win.png?t=65")).await;

    response
        .assert_ok()
        .assert_header("content-type", "image/png")
        .assert_header("cache-control", "public, max-age=86400")
        .assert_header_missing("set-cookie");
    assert_eq!(
        png_size(&body(&app, &format!("/card/{KEY}/win.png?t=65")).await),
        (1200, 630)
    );
}

#[laravel::test]
async fn the_story_is_a_1080_by_1920_png(app: Application) {
    let response = app.get(format!("/story/{KEY}/lose.png")).await;

    response
        .assert_ok()
        .assert_header("content-type", "image/png")
        .assert_header("cache-control", "public, max-age=86400")
        .assert_header_missing("set-cookie");
    assert_eq!(
        png_size(&body(&app, &format!("/story/{KEY}/lose.png")).await),
        (1080, 1920)
    );
}

#[laravel::test]
async fn a_time_under_a_second_reads_as_one_second(app: Application) {
    let shortest = body(&app, &format!("/card/{KEY}/win.png?t=1")).await;

    for t in ["0", "-1", "-99999999999999999999999"] {
        assert!(
            body(&app, &format!("/card/{KEY}/win.png?t={t}")).await == shortest,
            "t={t}"
        );
    }
}

#[laravel::test]
async fn a_win_longer_than_99_59_gets_the_untimed_verdict(app: Application) {
    let untimed = body(&app, &format!("/card/{KEY}/win.png")).await;
    let longest = body(&app, &format!("/card/{KEY}/win.png?t=5999")).await;

    assert!(untimed != longest, "the longest time is drawn as no time");
    for t in ["6000", "4294967296", "99999999999999999999999"] {
        assert!(
            body(&app, &format!("/card/{KEY}/win.png?t={t}")).await == untimed,
            "t={t}"
        );
    }
}

#[laravel::test]
async fn the_time_may_carry_a_plus_sign_and_surrounding_spaces(app: Application) {
    let plain = body(&app, &format!("/card/{KEY}/win.png?t=65")).await;

    for t in ["%2B65", "%2065%20"] {
        assert!(
            body(&app, &format!("/card/{KEY}/win.png?t={t}")).await == plain,
            "t={t}"
        );
    }
}

#[laravel::test]
async fn the_same_request_gives_the_same_image(app: Application) {
    let path = format!("/story/{KEY}/win.png?t=42");
    let first = body(&app, &path).await;

    assert_eq!(png_size(&first), (1080, 1920));
    assert!(first == body(&app, &path).await, "the second response differs");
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
        format!("/card/{KEY}/win.png?t=soon"),
    ] {
        app.get(path).await.assert_not_found();
    }
}
