use laravel::testing::prelude::*;
use laravel::time::Timestamp;

fn at(text: &str) -> Timestamp {
    text.parse().unwrap()
}

/// Beats from `pages` pages, each behind an address of its own.
async fn beats(app: &Application, pages: u8, offset: i32) {
    for page in 0..pages {
        app.post("/api/live/beat")
            .with_ip([198, 51, 100, page])
            .json(json!({ "id": format!("{page:016x}"), "offset": offset }))
            .await
            .assert_ok();
    }
}

#[laravel::test]
async fn the_state_is_who_is_awake_and_the_urges_resisted_today(app: Application) {
    app.travel_to(at("2026-12-11T10:00:05Z"));
    beats(&app, 3, 60).await;
    app.post("/api/live/resisted")
        .json(json!({ "id": "0123456789abcdef" }))
        .await
        .assert_ok();
    app.travel_to(at("2026-12-11T10:01:05Z"));

    app.get("/api/live/state?offset=60")
        .await
        .assert_ok()
        .assert_header_missing("set-cookie")
        .assert_exact_json(json!({ "awake": 3, "resisted": 1, "boss": null }));
}

#[laravel::test]
async fn no_shared_cache_may_keep_one_bands_state_for_another(app: Application) {
    app.get("/api/live/state?offset=60")
        .await
        .assert_ok()
        .assert_header("cache-control", "private, no-store");
}

#[laravel::test]
async fn the_boss_shows_only_during_the_bands_2am_hour(app: Application) {
    app.travel_to(at("2026-12-11T01:29:30Z"));
    beats(&app, 6, 60).await;
    app.travel_to(at("2026-12-11T01:30:00Z"));

    app.get("/api/live/state?offset=60")
        .await
        .assert_ok()
        .assert_json(json!({
            "boss": { "offset": 60, "generation": 1_796_952_600_000_i64, "awake": 6, "health": 2_400, "max_health": 2_400, "hits": 0, "echoes": null }
        }));
    app.get("/api/live/state?offset=0")
        .await
        .assert_json_path("boss", json!(null));
    app.get("/api/live/state?offset=330")
        .await
        .assert_json_path("boss", json!(null));
}

#[laravel::test]
async fn a_boss_the_cache_lost_comes_back_as_a_later_generation(app: Application) {
    app.travel_to(at("2026-12-11T01:30:00Z"));
    for _ in 0..20 {
        app.post("/api/live/uup/60/hits")
            .json(json!({ "id": "0123456789abcdef", "count": 20 }))
            .await
            .assert_ok();
    }

    laravel::cache::flush().await.unwrap();
    app.travel_to(at("2026-12-11T01:31:00Z"));

    app.get("/api/live/state?offset=60")
        .await
        .assert_json_path("boss.generation", 1_796_952_660_000_i64)
        .assert_json_path("boss.health", 400);
    app.travel_to(at("2026-12-11T01:32:00Z"));
    app.post("/api/live/uup/60/hits")
        .json(json!({ "id": "0123456789abcdef", "count": 1 }))
        .await
        .assert_json_path("generation", 1_796_952_660_000_i64);
}

#[laravel::test]
async fn a_quiet_night_hears_the_night_befores_echoes(app: Application) {
    app.travel_to(at("2026-12-10T20:44:31Z"));
    for count in [3, 4] {
        app.post("/api/live/uup/330/hits")
            .json(json!({ "id": "0123456789abcdef", "count": count }))
            .await
            .assert_ok();
    }
    app.travel_to(at("2026-12-10T21:01:02Z"));
    app.post("/api/live/uup/330/hits")
        .json(json!({ "id": "0123456789abcdef", "count": 5 }))
        .await
        .assert_ok();

    app.travel_to(at("2026-12-11T20:35:00Z"));
    app.get("/api/live/state?offset=330")
        .await
        .assert_ok()
        .assert_json_path("boss.echoes", json!({ "total": 12, "hits": [[870, 7], [1_860, 5]] }));
}

#[laravel::test]
async fn a_busy_night_has_no_echoes(app: Application) {
    app.travel_to(at("2026-12-10T20:44:31Z"));
    app.post("/api/live/uup/330/hits")
        .json(json!({ "id": "0123456789abcdef", "count": 3 }))
        .await
        .assert_ok();

    app.travel_to(at("2026-12-11T20:34:30Z"));
    beats(&app, 5, 330).await;
    app.travel_to(at("2026-12-11T20:35:00Z"));
    app.get("/api/live/state?offset=330")
        .await
        .assert_json_path("boss.echoes", json!(null));
}

#[laravel::test]
async fn the_state_needs_a_real_offset(app: Application) {
    app.get("/api/live/state").await.assert_status(400);
    app.get("/api/live/state?offset=soon").await.assert_status(400);
    for offset in ["7", "-735", "855"] {
        app.get(format!("/api/live/state?offset={offset}"))
            .await
            .assert_status(422)
            .assert_invalid(&["offset"]);
    }
}

#[laravel::test]
async fn the_state_is_rate_limited_per_client(app: Application) {
    for _ in 0..60 {
        app.get("/api/live/state?offset=0").await.assert_ok();
    }

    app.get("/api/live/state?offset=0").await.assert_status(429);
}
