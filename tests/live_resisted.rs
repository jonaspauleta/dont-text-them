use laravel::testing::prelude::*;
use laravel::time::Timestamp;

const PAGE: &str = "0123456789abcdef";
const OTHER_PAGE: &str = "fedcba9876543210";

fn at(text: &str) -> Timestamp {
    text.parse().unwrap()
}

fn page(n: u32) -> String {
    format!("{n:016x}")
}

#[laravel::test]
async fn each_page_resists_one_urge_a_day_and_the_count_starts_again_each_utc_day(app: Application) {
    app.travel_to(at("2026-12-11T23:59:00Z"));
    app.post("/api/live/resisted")
        .json(json!({ "id": PAGE }))
        .await
        .assert_ok()
        .assert_exact_json(json!({ "resisted": 1 }));
    app.post("/api/live/resisted")
        .json(json!({ "id": PAGE }))
        .await
        .assert_ok()
        .assert_exact_json(json!({ "resisted": 1 }));
    app.post("/api/live/resisted")
        .with_ip([203, 0, 113, 7])
        .json(json!({ "id": OTHER_PAGE }))
        .await
        .assert_exact_json(json!({ "resisted": 2 }));

    app.travel_to(at("2026-12-12T00:00:30Z"));
    app.get("/api/live/state?offset=0")
        .await
        .assert_json_path("resisted", 0);
    app.post("/api/live/resisted")
        .json(json!({ "id": PAGE }))
        .await
        .assert_exact_json(json!({ "resisted": 1 }));
}

#[laravel::test]
async fn a_win_reported_across_midnight_counts_on_the_day_it_was_read(app: Application) {
    app.travel_to(at("2026-12-12T00:00:00Z"));
    let yesterday = "2026-12-11".parse().unwrap();

    assert_eq!(app::live::resisted::add_on(PAGE, yesterday).await.unwrap(), 1);
    assert_eq!(app::live::resisted::add_on(PAGE, yesterday).await.unwrap(), 1);
    app.get("/api/live/state?offset=0")
        .await
        .assert_json_path("resisted", 0);
}

#[laravel::test]
async fn a_win_needs_the_pages_id(app: Application) {
    for body in [
        json!({}),
        json!({ "id": "not-hex-at-all!!" }),
        json!({ "id": "0123456789abcdef0" }),
    ] {
        app.post("/api/live/resisted").json(body).await.assert_status(422);
    }

    app.get("/api/live/state?offset=0")
        .await
        .assert_json_path("resisted", 0);
}

#[laravel::test]
async fn an_address_reports_a_few_wins_an_hour(app: Application) {
    app.travel_to(at("2026-12-11T10:00:00Z"));
    for n in 0..5 {
        app.post("/api/live/resisted")
            .json(json!({ "id": page(n) }))
            .await
            .assert_ok();
    }

    app.post("/api/live/resisted")
        .json(json!({ "id": page(5) }))
        .await
        .assert_status(429);
    app.post("/api/live/resisted")
        .with_ip([203, 0, 113, 7])
        .json(json!({ "id": page(5) }))
        .await
        .assert_ok();

    app.travel_to(at("2026-12-11T11:00:00Z"));
    app.post("/api/live/resisted")
        .json(json!({ "id": page(6) }))
        .await
        .assert_ok()
        .assert_exact_json(json!({ "resisted": 7 }));
}
