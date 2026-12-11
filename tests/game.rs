use laravel::testing::prelude::*;

const PREMISE: &str = "Your ex is a pixel monster. Beat it before you text it.";

#[laravel::test]
async fn the_game_page_renders_the_premise(app: Application) {
    app.get("/").await.assert_ok().assert_see(PREMISE);
}

#[laravel::test]
async fn a_monster_address_renders_the_same_page(app: Application) {
    app.get("/m/healing-podcast.love-bombing.situationship")
        .await
        .assert_ok()
        .assert_see(PREMISE)
        .assert_header_missing("set-cookie");
}

#[laravel::test]
async fn the_game_page_carries_the_public_address_for_friend_links(app: Application) {
    // The page data is JSON, which writes each slash of the address as `\/`.
    let url = laravel::config().app.url.replace('/', "\\/");

    app.get("/")
        .await
        .assert_ok()
        .assert_see(&format!("\"app_url\":\"{url}\""));
}

#[laravel::test]
async fn the_test_hooks_are_off_unless_the_server_is_asked(app: Application) {
    app.get("/").await.assert_ok().assert_see("\"test_hooks\":false");
}

fn with_test_hooks() -> Application {
    app::testing::configure().with_env("TEST_HOOKS", "true").create()
}

#[laravel::test(app = with_test_hooks)]
async fn a_test_server_offers_them_on_every_game_address(app: Application) {
    app.get("/").await.assert_ok().assert_see("\"test_hooks\":true");
    app.get("/m/healing-podcast.love-bombing.situationship")
        .await
        .assert_ok()
        .assert_see("\"test_hooks\":true");
}

#[laravel::test]
async fn the_game_page_sets_no_cookie(app: Application) {
    app.get("/").await.assert_ok().assert_header_missing("set-cookie");
}

#[laravel::test]
async fn other_pages_do_not_render_the_premise(app: Application) {
    app.get("/no-such-page")
        .await
        .assert_not_found()
        .assert_dont_see(PREMISE);
}

#[laravel::test]
async fn the_health_check_is_up(app: Application) {
    app.get("/up").await.assert_ok();
}
