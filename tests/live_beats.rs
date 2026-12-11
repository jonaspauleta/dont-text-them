use laravel::testing::prelude::*;
use laravel::time::Timestamp;

const PAGE: &str = "0123456789abcdef";
const OTHER_PAGE: &str = "fedcba9876543210";

fn at(text: &str) -> Timestamp {
    text.parse().unwrap()
}

async fn beat(app: &Application, id: &str, offset: i32) -> u64 {
    let response = app
        .post("/api/live/beat")
        .json(json!({ "id": id, "offset": offset }))
        .await;
    response.assert_ok().assert_header_missing("set-cookie");

    response.json()["awake"].as_u64().unwrap()
}

#[laravel::test]
async fn a_page_counts_once_a_minute_however_often_it_beats(app: Application) {
    app.travel_to(at("2026-12-11T10:00:05Z"));
    beat(&app, PAGE, 60).await;
    app.travel_to(at("2026-12-11T10:00:35Z"));
    beat(&app, PAGE, 60).await;
    beat(&app, OTHER_PAGE, -300).await;

    app.travel_to(at("2026-12-11T10:01:05Z"));
    assert_eq!(beat(&app, PAGE, 60).await, 2);
}

#[laravel::test]
async fn awake_comes_from_the_last_full_minute(app: Application) {
    app.travel_to(at("2026-12-11T10:00:05Z"));
    assert_eq!(beat(&app, PAGE, 60).await, 0);
    beat(&app, OTHER_PAGE, 60).await;

    // The minute still filling does not count, however many it has seen.
    app.travel_to(at("2026-12-11T10:00:59Z"));
    assert_eq!(beat(&app, PAGE, 60).await, 0);

    // A new minute in which only one page has beaten so far still counts both from the minute before.
    app.travel_to(at("2026-12-11T10:01:05Z"));
    assert_eq!(beat(&app, PAGE, 60).await, 2);

    // Two minutes on, the other page has not beaten for a whole minute.
    app.travel_to(at("2026-12-11T10:02:05Z"));
    assert_eq!(beat(&app, PAGE, 60).await, 1);

    // And a page that stops beating is gone once its last minute is.
    app.travel_to(at("2026-12-11T10:04:05Z"));
    app.get("/api/live/state?offset=60")
        .await
        .assert_ok()
        .assert_json_path("awake", 0);
}

#[laravel::test]
async fn one_address_adds_at_most_four_pages_to_a_minute(app: Application) {
    app.travel_to(at("2026-12-11T10:00:05Z"));
    for page in 0..6 {
        app.post("/api/live/beat")
            .json(json!({ "id": format!("{page:016x}"), "offset": 60 }))
            .await
            .assert_ok();
    }
    app.post("/api/live/beat")
        .with_ip([203, 0, 113, 7])
        .json(json!({ "id": PAGE, "offset": 60 }))
        .await
        .assert_ok();

    app.travel_to(at("2026-12-11T10:01:05Z"));
    app.get("/api/live/state?offset=60").await.assert_json_path("awake", 5);

    // The next minute, the address may add four again.
    for page in 0..4 {
        app.post("/api/live/beat")
            .json(json!({ "id": format!("{page:016x}"), "offset": 60 }))
            .await
            .assert_ok();
    }
    app.travel_to(at("2026-12-11T10:02:05Z"));
    app.get("/api/live/state?offset=60").await.assert_json_path("awake", 4);
}

#[laravel::test]
async fn a_beat_needs_a_page_id_and_a_real_offset(app: Application) {
    for body in [
        json!({ "offset": 60 }),
        json!({ "id": "not-hex-at-all!!", "offset": 60 }),
        json!({ "id": "0123456789abcdef0", "offset": 60 }),
        json!({ "id": PAGE }),
    ] {
        app.post("/api/live/beat").json(body).await.assert_status(422);
    }
    for offset in [20, -735, 855, 1] {
        app.post("/api/live/beat")
            .json(json!({ "id": PAGE, "offset": offset }))
            .await
            .assert_status(422)
            .assert_invalid(&["offset"]);
    }
}

#[laravel::test]
async fn beats_are_rate_limited_per_client_with_a_line_from_the_copy(app: Application) {
    let lines = rate_limit_lines();
    for _ in 0..30 {
        app.post("/api/live/beat")
            .json(json!({ "id": PAGE, "offset": 0 }))
            .await
            .assert_ok();
    }

    let refused = app
        .post("/api/live/beat")
        .json(json!({ "id": PAGE, "offset": 0 }))
        .await;
    refused.assert_status(429).assert_header_missing("set-cookie");
    assert!(lines.contains(&refused.json()["message"].as_str().unwrap().to_owned()));

    app.post("/api/live/beat")
        .with_ip([203, 0, 113, 7])
        .json(json!({ "id": PAGE, "offset": 0 }))
        .await
        .assert_ok();
}

fn rate_limit_lines() -> Vec<String> {
    let copy: serde_json::Value = serde_json::from_str(include_str!("../resources/data/copy.json")).unwrap();

    serde_json::from_value(copy["system"]["rateLimit"].clone()).unwrap()
}
