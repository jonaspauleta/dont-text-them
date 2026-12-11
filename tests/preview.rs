use laravel::testing::prelude::*;

const KEY: &str = "always-busy.brings-up-2019.closure-coffee";
const NAME: &str = "THE CAFFEINATED WHATABOUTER";
const PREMISE: &str = "Your ex is a pixel monster. Beat it before you text it.";

/// The site address every tag is built on: the application URL, without a closing slash.
fn site() -> String {
    laravel::config().app.url.trim_end_matches('/').to_owned()
}

fn meta(property: &str, content: &str) -> String {
    format!("property=\"{property}\" content=\"{content}\">")
}

fn card(seed_key: &str) -> String {
    format!("{}/card/{seed_key}/win.png", site())
}

#[laravel::test]
async fn the_home_page_carries_its_preview_tags_in_the_html(app: Application) {
    let site = site();

    app.get("/")
        .await
        .assert_ok()
        .assert_header_missing("set-cookie")
        .assert_see_html(&format!("rel=\"canonical\" href=\"{site}/\">"))
        .assert_see_html(&format!("name=\"description\" content=\"{PREMISE}\">"))
        .assert_see_html(&meta("og:type", "website"))
        .assert_see_html(&meta("og:url", &format!("{site}/")))
        .assert_see_html(&meta("og:image", &card("always-busy.brings-up-2019.closure-coffee")))
        .assert_see_html(&meta("og:image:width", "1200"))
        .assert_see_html(&meta("og:image:height", "630"))
        .assert_see_html("name=\"twitter:card\" content=\"summary_large_image\">")
        .assert_see_html("name=\"twitter:creator\" content=\"@jonaspauleta\">");
}

#[laravel::test]
async fn a_monster_link_names_the_monster_and_shows_its_card(app: Application) {
    let site = site();

    app.get(format!("/m/{KEY}"))
        .await
        .assert_ok()
        .assert_header_missing("set-cookie")
        .assert_see_html(&format!("<title data-inertia=\"title\">{NAME} · "))
        .assert_see_html(&format!("rel=\"canonical\" href=\"{site}/m/{KEY}\">"))
        .assert_see_html(&format!("property=\"og:title\" content=\"{NAME} · "))
        .assert_see_html(&meta("og:image", &card(KEY)))
        .assert_see_html(&meta("og:image:width", "1200"))
        .assert_see_html(&meta("og:image:height", "630"))
        .assert_see_html(&meta("og:image:alt", &format!("{NAME}, defeated.")))
        .assert_see_html(&meta("og:url", &format!("{site}/m/{KEY}")))
        .assert_see_html("name=\"twitter:card\" content=\"summary_large_image\">")
        .assert_see_html("name=\"twitter:creator\" content=\"@jonaspauleta\">");
}

#[laravel::test]
async fn the_card_a_monster_link_names_is_served(app: Application) {
    let path = card(KEY).replace(&site(), "");

    app.get(path)
        .await
        .assert_ok()
        .assert_header("content-type", "image/png");
}

#[laravel::test]
async fn a_friend_link_has_the_same_canonical_address_as_the_plain_one(app: Application) {
    let site = site();

    app.get(format!("/m/{KEY}?from=friend"))
        .await
        .assert_ok()
        .assert_see_html(&format!("rel=\"canonical\" href=\"{site}/m/{KEY}\">"));
}

#[laravel::test]
async fn an_unknown_monster_points_at_no_missing_image(app: Application) {
    let site = site();
    let default_card = card("always-busy.brings-up-2019.closure-coffee");

    app.get("/m/no-such.monster.here")
        .await
        .assert_ok()
        .assert_dont_see_html("/card/no-such")
        .assert_see_html(&format!("rel=\"canonical\" href=\"{site}/\">"))
        .assert_see_html(&meta("og:image", &default_card));
    app.get(default_card.replace(&site, "")).await.assert_ok();
}

#[laravel::test]
async fn the_tags_follow_the_application_url_and_not_the_request_host(app: Application) {
    let site = site();

    app.get(format!("/m/{KEY}"))
        .header("host", "elsewhere.example")
        .await
        .assert_ok()
        .assert_dont_see("elsewhere.example")
        .assert_see_html(&format!("rel=\"canonical\" href=\"{site}/m/{KEY}\">"))
        .assert_see_html(&meta("og:image", &card(KEY)));
}

#[laravel::test]
async fn the_slop_page_carries_its_preview_tags_too(app: Application) {
    let site = site();

    app.get("/slop")
        .await
        .assert_ok()
        .assert_see_html("<title data-inertia=\"title\">AI slop audit · ")
        .assert_see_html(&format!("rel=\"canonical\" href=\"{site}/slop\">"))
        .assert_see_html(&meta("og:image", &card("always-busy.brings-up-2019.closure-coffee")))
        .assert_see_html("name=\"twitter:card\" content=\"summary_large_image\">");
}

#[laravel::test]
async fn robots_txt_lets_every_crawler_in(app: Application) {
    app.get("/robots.txt")
        .await
        .assert_ok()
        .assert_see("User-agent: *")
        .assert_see("Allow: /")
        .assert_dont_see("Disallow: /");
}

#[laravel::test]
async fn a_missing_page_is_a_404_that_sets_no_cookie(app: Application) {
    app.get("/no-such-page")
        .await
        .assert_not_found()
        .assert_header_missing("set-cookie")
        .assert_inertia()
        .component("Error")
        .etc();
}
