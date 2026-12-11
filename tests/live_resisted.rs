use laravel::testing::prelude::*;
use laravel::time::Timestamp;

fn at(text: &str) -> Timestamp {
    text.parse().unwrap()
}

#[laravel::test]
async fn each_win_resists_one_more_urge_and_the_count_starts_again_each_utc_day(app: Application) {
    app.travel_to(at("2026-12-11T23:59:00Z"));
    app.post("/api/live/resisted")
        .json(json!({}))
        .await
        .assert_ok()
        .assert_exact_json(json!({ "resisted": 1 }));
    app.post("/api/live/resisted")
        .json(json!({}))
        .with_ip([203, 0, 113, 7])
        .await
        .assert_exact_json(json!({ "resisted": 2 }));

    app.travel_to(at("2026-12-12T00:00:30Z"));
    app.get("/api/live/state?offset=0")
        .await
        .assert_json_path("resisted", 0);
    app.post("/api/live/resisted")
        .json(json!({}))
        .await
        .assert_exact_json(json!({ "resisted": 1 }));
}

#[laravel::test]
async fn resisting_is_rate_limited_per_client(app: Application) {
    for _ in 0..10 {
        app.post("/api/live/resisted").json(json!({})).await.assert_ok();
    }

    app.post("/api/live/resisted").json(json!({})).await.assert_status(429);
    app.post("/api/live/resisted")
        .json(json!({}))
        .with_ip([203, 0, 113, 7])
        .await
        .assert_ok();
}
