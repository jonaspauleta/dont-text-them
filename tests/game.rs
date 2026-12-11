use laravel::testing::prelude::*;

const PREMISE: &str = "Your ex is a pixel monster. Beat it before you text it.";

#[laravel::test]
async fn the_game_page_renders_the_premise(app: Application) {
    app.get("/").await.assert_ok().assert_see(PREMISE);
}

#[laravel::test]
async fn the_game_page_sets_no_cookie(app: Application) {
    app.get("/").await.assert_ok().assert_header_missing("set-cookie");
}

#[laravel::test]
async fn the_health_check_is_up(app: Application) {
    app.get("/up").await.assert_ok();
}
