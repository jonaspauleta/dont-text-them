use laravel::testing::prelude::*;

const PAGE: &str = "0123456789abcdef";

async fn resisted_today(app: &Application) -> u64 {
    app.get("/api/live/state?offset=0").await.json()["resisted"]
        .as_u64()
        .unwrap()
}

#[laravel::test]
async fn a_body_larger_than_a_live_call_needs_is_refused_before_the_handler_runs(app: Application) {
    let padding = "x".repeat(1_000);

    app.post("/api/live/resisted")
        .json(json!({ "id": PAGE, "padding": padding }))
        .await
        .assert_status(413);
    app.post("/api/live/beat")
        .json(json!({ "id": PAGE, "offset": 0, "padding": padding }))
        .await
        .assert_status(413);

    assert_eq!(resisted_today(&app).await, 0);
}

#[laravel::test]
async fn a_live_call_takes_json_and_nothing_else(app: Application) {
    app.post("/api/live/resisted")
        .form([("id", PAGE)])
        .await
        .assert_status(415);
    app.post("/api/live/beat")
        .form([("id", PAGE), ("offset", "0")])
        .await
        .assert_status(415);
    app.post("/api/live/uup/60/hits")
        .header("content-type", "text/plain")
        .body(r#"{"id":"0123456789abcdef","count":1}"#)
        .await
        .assert_status(415);

    assert_eq!(resisted_today(&app).await, 0);
}

#[laravel::test]
async fn a_post_stays_a_post_whatever_it_asks_to_be(app: Application) {
    app.post("/api/live/resisted")
        .header("x-http-method-override", "DELETE")
        .json(json!({ "id": PAGE }))
        .await
        .assert_ok();
}
