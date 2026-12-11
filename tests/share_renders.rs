use std::time::{Duration, Instant};

use app::http::renders::Renders;
use laravel::axum::body::Body;
use laravel::axum::http::Request;
use laravel::task;
use laravel::testing::prelude::*;
use tokio::task::JoinHandle;
use tower::ServiceExt;

const KEY: &str = "always-busy.brings-up-2019.closure-coffee";

fn one_render_at_a_time() -> Application {
    app::testing::configure().with_env("SHARE_RENDERS", "1").create()
}

/// Starts asking for the story of a win of `seconds`, and gives back the status and `Retry-After` it answers with.
fn ask_for_story(app: &Application, seconds: u32) -> JoinHandle<(u16, Option<String>)> {
    let router = app.clone().into_router();
    let request = Request::get(format!("/story/{KEY}/win.png?t={seconds}"))
        .body(Body::empty())
        .unwrap();

    task::spawn(async move {
        let response = router.oneshot(request).await.unwrap();
        let retry_after = response
            .headers()
            .get("retry-after")
            .map(|value| value.to_str().unwrap().to_owned());

        (response.status().as_u16(), retry_after)
    })
}

#[laravel::test(app = one_render_at_a_time)]
async fn the_site_answers_while_more_stories_are_asked_for_than_can_be_drawn(app: Application) {
    let renders = laravel::resolve::<Renders>().await.unwrap();
    // The one place draws on the blocking pool until the test lets it finish, so it is still drawing when /up answers.
    let (finish, finished) = std::sync::mpsc::channel::<()>();
    let place = renders.admit().await.expect("a free place");
    let drawing = task::spawn(place.draw(move || finished.recv()));
    let stories: Vec<_> = (1..=4).map(|seconds| ask_for_story(&app, seconds)).collect();

    let started = Instant::now();
    app.get("/up").await.assert_ok();
    let took = started.elapsed();

    assert!(took < Duration::from_millis(250), "/up took {took:?}");
    assert_eq!(renders.drawing(), 1);
    assert!(!drawing.is_finished());
    finish.send(()).unwrap();
    drawing.await.unwrap().unwrap().unwrap();
    for story in stories {
        let (status, _) = story.await.unwrap();
        assert!(status == 200 || status == 503, "{status}");
    }
}

#[laravel::test(app = one_render_at_a_time)]
async fn a_story_that_finds_every_place_taken_is_turned_away_at_once(app: Application) {
    let renders = laravel::resolve::<Renders>().await.unwrap();
    let place = renders.admit().await.expect("a free place");

    let started = Instant::now();
    let (status, retry_after) = ask_for_story(&app, 65).await.unwrap();

    assert_eq!(status, 503);
    assert_eq!(retry_after.as_deref(), Some("5"));
    assert!(
        started.elapsed() < Duration::from_secs(2),
        "took {:?}",
        started.elapsed()
    );
    app.get(format!("/story/{KEY}/win.png?t=65"))
        .await
        .assert_status(503)
        .assert_header("cache-control", "no-store");

    drop(place);
    app.get(format!("/story/{KEY}/win.png?t=65")).await.assert_ok();
}

#[laravel::test]
async fn two_stories_may_be_drawn_at_once_by_default(app: Application) {
    let renders = laravel::resolve::<Renders>().await.unwrap();
    let _first = renders.admit().await.expect("a free place");
    let _second = renders.admit().await.expect("a second free place");

    assert_eq!(renders.drawing(), 2);
    app.get(format!("/card/{KEY}/lose.png")).await.assert_status(503);
}
