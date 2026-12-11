use app::events::UupHealth;
use laravel::broadcast as broadcasts;
use laravel::task;
use laravel::testing::prelude::*;
use laravel::time::Timestamp;

/// 02:30 in the +1:00 band.
const TWO_THIRTY_IN_PLUS_ONE: &str = "2026-12-11T01:30:00Z";
const TWO_THIRTY_MS: i64 = 1_796_952_600_000;

fn at(text: &str) -> Timestamp {
    text.parse().unwrap()
}

async fn beats(app: &Application, pages: u32, offset: i32) {
    for page in 0..pages {
        app.post("/api/live/beat")
            .json(json!({ "id": format!("{page:016x}"), "offset": offset }))
            .await
            .assert_ok();
    }
}

#[laravel::test]
async fn the_first_hit_creates_the_health_from_the_bands_awake_count(app: Application) {
    // Awake now is the last full minute.
    app.travel_to(at("2026-12-11T01:29:30Z"));
    beats(&app, 3, 60).await;
    beats(&app, 9, 0).await;
    app.travel_to(at(TWO_THIRTY_IN_PLUS_ONE));

    app.post("/api/live/uup/60/hits")
        .json(json!({ "count": 5 }))
        .await
        .assert_ok()
        .assert_exact_json(
            json!({ "offset": 60, "generation": TWO_THIRTY_MS, "health": 1_195, "max_health": 1_200, "hits": 5 }),
        );

    // More people arriving later do not grow a boss that already exists.
    beats(&app, 10, 60).await;
    app.travel_to(at("2026-12-11T01:31:00Z"));
    app.post("/api/live/uup/60/hits")
        .json(json!({ "count": 7 }))
        .await
        .assert_exact_json(
            json!({ "offset": 60, "generation": TWO_THIRTY_MS, "health": 1_188, "max_health": 1_200, "hits": 12 }),
        );
}

#[laravel::test]
async fn a_batch_counts_at_most_20_hits_and_at_least_1(app: Application) {
    app.travel_to(at(TWO_THIRTY_IN_PLUS_ONE));

    app.post("/api/live/uup/60/hits")
        .json(json!({ "count": 5_000 }))
        .await
        .assert_ok()
        .assert_json_path("hits", 20);
    for body in [
        json!({ "count": 0 }),
        json!({ "count": -3 }),
        json!({ "count": "lots" }),
        json!({}),
    ] {
        app.post("/api/live/uup/60/hits").json(body).await.assert_status(422);
    }
}

#[laravel::test]
async fn a_boss_that_is_down_stays_down(app: Application) {
    app.travel_to(at(TWO_THIRTY_IN_PLUS_ONE));
    for _ in 0..20 {
        app.post("/api/live/uup/60/hits")
            .json(json!({ "count": 20 }))
            .await
            .assert_ok();
    }

    app.post("/api/live/uup/60/hits")
        .json(json!({ "count": 20 }))
        .await
        .assert_ok()
        .assert_exact_json(
            json!({ "offset": 60, "generation": TWO_THIRTY_MS, "health": 0, "max_health": 400, "hits": 400 }),
        );
}

#[laravel::test]
async fn there_is_no_boss_outside_the_bands_2am_hour(app: Application) {
    app.travel_to(at("2026-12-11T00:59:59Z"));
    app.post("/api/live/uup/60/hits")
        .json(json!({ "count": 1 }))
        .await
        .assert_not_found();

    app.travel_to(at("2026-12-11T01:00:00Z"));
    app.post("/api/live/uup/60/hits")
        .json(json!({ "count": 1 }))
        .await
        .assert_ok();

    app.travel_to(at("2026-12-11T02:00:00Z"));
    app.post("/api/live/uup/60/hits")
        .json(json!({ "count": 1 }))
        .await
        .assert_not_found();
}

#[laravel::test]
async fn each_night_has_a_boss_of_its_own(app: Application) {
    app.travel_to(at(TWO_THIRTY_IN_PLUS_ONE));
    app.post("/api/live/uup/60/hits")
        .json(json!({ "count": 9 }))
        .await
        .assert_ok();

    app.travel_to(at("2026-12-12T01:30:00Z"));
    app.post("/api/live/uup/60/hits")
        .json(json!({ "count": 1 }))
        .await
        .assert_json_path("hits", 1)
        .assert_json_path("generation", TWO_THIRTY_MS + 86_400_000);
}

#[laravel::test]
async fn offsets_that_are_not_real_have_no_boss(app: Application) {
    // 02:30 in +14:15 and in -8:20, if those were bands.
    app.travel_to(at("2026-12-10T12:15:00Z"));
    app.post("/api/live/uup/855/hits")
        .json(json!({ "count": 1 }))
        .await
        .assert_not_found();
    app.travel_to(at("2026-12-11T10:50:00Z"));
    app.post("/api/live/uup/-500/hits")
        .json(json!({ "count": 1 }))
        .await
        .assert_not_found();
    app.post("/api/live/uup/late/hits")
        .json(json!({ "count": 1 }))
        .await
        .assert_not_found();
}

#[laravel::test]
async fn half_and_three_quarter_hour_bands_have_bosses(app: Application) {
    app.travel_to(at("2026-12-11T20:40:00Z"));
    app.post("/api/live/uup/330/hits")
        .json(json!({ "count": 1 }))
        .await
        .assert_ok();
    app.post("/api/live/uup/345/hits")
        .json(json!({ "count": 1 }))
        .await
        .assert_ok();
    app.post("/api/live/uup/300/hits")
        .json(json!({ "count": 1 }))
        .await
        .assert_not_found();
}

#[laravel::test]
async fn hits_are_rate_limited_per_client(app: Application) {
    app.travel_to(at(TWO_THIRTY_IN_PLUS_ONE));
    for _ in 0..480 {
        app.post("/api/live/uup/60/hits")
            .json(json!({ "count": 1 }))
            .await
            .assert_ok();
    }

    app.post("/api/live/uup/60/hits")
        .json(json!({ "count": 1 }))
        .await
        .assert_status(429);
    app.post("/api/live/uup/60/hits")
        .with_ip([203, 0, 113, 7])
        .json(json!({ "count": 1 }))
        .await
        .assert_ok();
}

#[laravel::test]
async fn the_band_hears_its_boss_on_its_own_channel(app: Application) {
    let sent = broadcasts::fake();
    app.travel_to(at(TWO_THIRTY_IN_PLUS_ONE));

    app.post("/api/live/uup/60/hits")
        .json(json!({ "count": 3 }))
        .await
        .assert_ok();

    sent.assert_broadcasted_where::<UupHealth>(|event| {
        event.channels == ["uup.60"]
            && event.payload
                == json!({ "offset": 60, "generation": TWO_THIRTY_MS, "health": 397, "max_health": 400, "hits": 3 })
    });
}

#[laravel::test]
async fn batches_that_finish_the_boss_together_land_only_what_it_had_left(app: Application) {
    app.travel_to(at(TWO_THIRTY_IN_PLUS_ONE));
    for _ in 0..19 {
        app.post("/api/live/uup/60/hits")
            .json(json!({ "count": 20 }))
            .await
            .assert_ok();
    }
    app.post("/api/live/uup/60/hits")
        .json(json!({ "count": 10 }))
        .await
        .assert_ok();

    let finishing = || app.post("/api/live/uup/60/hits").json(json!({ "count": 20 }));
    let (first, second) = task::join!(finishing(), finishing());
    first.assert_ok().assert_json_path("health", 0);
    second.assert_ok().assert_json_path("health", 0);

    // The next night replays only the hits that landed.
    app.travel_to(at("2026-12-12T01:30:00Z"));
    app.get("/api/live/state?offset=60")
        .await
        .assert_json_path("boss.echoes.total", 400);
}

#[laravel::test]
async fn a_band_hears_at_most_one_message_a_second_and_only_of_a_change(app: Application) {
    let sent = broadcasts::fake();
    app.travel_to(at(TWO_THIRTY_IN_PLUS_ONE));

    for _ in 0..3 {
        app.post("/api/live/uup/60/hits")
            .json(json!({ "count": 1 }))
            .await
            .assert_ok();
    }
    sent.assert_broadcasted_times::<UupHealth>(1);
    sent.assert_broadcasted_where::<UupHealth>(|event| event.payload["hits"] == 1);

    // The follow-up the held-back hits left goes out once a second has passed.
    app.travel_to(at("2026-12-11T01:30:01Z"));
    task::sleep(1_500.milliseconds()).await;
    sent.assert_broadcasted_times::<UupHealth>(2);
    sent.assert_broadcasted_where::<UupHealth>(|event| event.payload["hits"] == 3);

    // Nothing changed since, so nothing more is sent.
    app.travel_to(at("2026-12-11T01:30:05Z"));
    app.get("/api/live/state?offset=60").await.assert_ok();
    task::sleep(1_500.milliseconds()).await;
    sent.assert_broadcasted_times::<UupHealth>(2);
}

#[laravel::test]
async fn a_change_a_second_after_the_last_message_goes_out_at_once(app: Application) {
    let sent = broadcasts::fake();
    app.travel_to(at(TWO_THIRTY_IN_PLUS_ONE));
    app.post("/api/live/uup/60/hits")
        .json(json!({ "count": 1 }))
        .await
        .assert_ok();

    app.travel_to(at("2026-12-11T01:30:01Z"));
    app.post("/api/live/uup/60/hits")
        .json(json!({ "count": 1 }))
        .await
        .assert_ok();

    sent.assert_broadcasted_times::<UupHealth>(2);
}
