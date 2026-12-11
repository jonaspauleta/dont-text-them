use laravel::testing::prelude::*;

const KEY: &str = "always-busy.brings-up-2019.closure-coffee";
const NAME: &str = "THE CAFFEINATED WHATABOUTER";
/// A monster that is not the front page's default, so a route that always showed the default would fail.
const OTHER_KEY: &str = "always-busy.brings-up-2019.never-says-name";
const OTHER_NAME: &str = "THE VANISHING WHATABOUTER";
const PREMISE: &str = "Your ex is a pixel monster. Beat it before you text it.";

/// The site address every tag is built on: the application URL, without a closing slash.
fn site() -> String {
    laravel::config().app.url.trim_end_matches('/').to_owned()
}

fn meta(property: &str, content: &str) -> String {
    format!("property=\"{property}\" content=\"{content}\">")
}

fn description(content: &str) -> String {
    format!("name=\"description\" content=\"{content}\">")
}

fn card(seed_key: &str) -> String {
    format!("{}/card/{seed_key}/win.png", site())
}

/// The raw HTML of `path` up to the end of the head, which is where a crawler reads the tags.
async fn head(app: &Application, path: &str) -> String {
    let html = app
        .get(path)
        .await
        .assert_ok()
        .assert_header_missing("set-cookie")
        .text();
    let end = html.find("</head>").expect("the page has a head");

    html[..end].to_owned()
}

#[track_caller]
fn assert_in_head(head: &str, tags: &[String]) {
    for tag in tags {
        assert!(head.contains(tag.as_str()), "the head lacks {tag}\n{head}");
    }
}

/// The text of the page's title, which must not be empty.
#[track_caller]
fn title(head: &str) -> String {
    let open = "<title data-inertia=\"title\">";
    let start = head.find(open).expect("the head has a title") + open.len();
    let end = start + head[start..].find("</title>").expect("the title closes");
    let title = &head[start..end];

    assert!(!title.is_empty(), "the title is empty\n{head}");
    title.to_owned()
}

/// The title, description and image a crawler is shown, which are the same on the card for X as on Open Graph.
#[track_caller]
fn assert_shared_with_x(head: &str, description: &str, image: &str, alt: &str) {
    let title = title(head);

    assert_in_head(
        head,
        &[
            meta("og:title", &title),
            format!("name=\"twitter:title\" content=\"{title}\">"),
            format!("name=\"twitter:description\" content=\"{description}\">"),
            format!("name=\"twitter:image\" content=\"{image}\">"),
            format!("name=\"twitter:image:alt\" content=\"{alt}\">"),
        ],
    );
}

/// The tags every page shares, whatever it shows: how it is carded on X and what kind of thing it is.
fn shared_tags() -> Vec<String> {
    vec![
        meta("og:type", "website"),
        "name=\"twitter:card\" content=\"summary_large_image\">".to_owned(),
        "name=\"twitter:creator\" content=\"@jonaspauleta\">".to_owned(),
        meta("og:image:type", "image/png"),
        meta("og:image:width", "1200"),
        meta("og:image:height", "630"),
    ]
}

#[laravel::test]
async fn the_home_page_carries_its_preview_tags_in_the_html(app: Application) {
    let site = site();
    let head = head(&app, "/").await;

    assert_in_head(
        &head,
        &[
            format!("rel=\"canonical\" href=\"{site}/\">"),
            description(PREMISE),
            meta("og:description", PREMISE),
            meta("og:url", &format!("{site}/")),
            meta("og:image", &card(KEY)),
            meta("og:image:alt", &format!("{NAME}, defeated.")),
        ],
    );
    assert_in_head(&head, &shared_tags());
    assert_shared_with_x(&head, PREMISE, &card(KEY), &format!("{NAME}, defeated."));
}

#[laravel::test]
async fn a_monster_link_names_the_monster_and_shows_its_card(app: Application) {
    let site = site();
    let head = head(&app, &format!("/m/{OTHER_KEY}")).await;

    assert_in_head(
        &head,
        &[
            format!("<title data-inertia=\"title\">{OTHER_NAME} · "),
            format!("property=\"og:title\" content=\"{OTHER_NAME} · "),
            format!("rel=\"canonical\" href=\"{site}/m/{OTHER_KEY}\">"),
            description(PREMISE),
            meta("og:description", PREMISE),
            meta("og:url", &format!("{site}/m/{OTHER_KEY}")),
            meta("og:image", &card(OTHER_KEY)),
            meta("og:image:alt", &format!("{OTHER_NAME}, defeated.")),
        ],
    );
    assert_in_head(&head, &shared_tags());
    assert_shared_with_x(&head, PREMISE, &card(OTHER_KEY), &format!("{OTHER_NAME}, defeated."));
    assert!(
        !head.contains(&card(KEY)),
        "the default monster's card is not this monster's"
    );
}

#[laravel::test]
async fn the_card_a_monster_link_names_is_served(app: Application) {
    let path = card(OTHER_KEY).replace(&site(), "");

    app.get(path)
        .await
        .assert_ok()
        .assert_header("content-type", "image/png");
}

#[laravel::test]
async fn a_friend_link_has_the_same_canonical_address_as_the_plain_one(app: Application) {
    let site = site();
    let head = head(&app, &format!("/m/{KEY}?from=friend")).await;

    assert_in_head(
        &head,
        &[
            format!("rel=\"canonical\" href=\"{site}/m/{KEY}\">"),
            meta("og:url", &format!("{site}/m/{KEY}")),
        ],
    );
}

#[laravel::test]
async fn an_unknown_monster_points_at_no_missing_image(app: Application) {
    let site = site();
    let default_card = card(KEY);
    let head = head(&app, "/m/no-such.monster.here").await;

    assert!(
        !head.contains("/card/no-such"),
        "no tag names the unknown monster\n{head}"
    );
    assert_in_head(
        &head,
        &[
            format!("rel=\"canonical\" href=\"{site}/\">"),
            meta("og:image", &default_card),
        ],
    );
    app.get(default_card.replace(&site, "")).await.assert_ok();
}

#[laravel::test]
async fn the_tags_follow_the_application_url_and_not_the_request_host(app: Application) {
    let site = site();
    let html = app
        .get(format!("/m/{KEY}"))
        .header("host", "elsewhere.example")
        .await
        .assert_ok()
        .assert_dont_see("elsewhere.example")
        .text();

    assert!(html.contains(&format!("rel=\"canonical\" href=\"{site}/m/{KEY}\">")));
    assert!(html.contains(&meta("og:image", &card(KEY))));
}

#[laravel::test]
async fn the_slop_page_carries_its_preview_tags_too(app: Application) {
    let site = site();
    let head = head(&app, "/slop").await;

    assert_in_head(
        &head,
        &[
            "<title data-inertia=\"title\">AI slop audit · ".to_owned(),
            format!("rel=\"canonical\" href=\"{site}/slop\">"),
            description(app::slop::ORIGIN),
            meta("og:description", app::slop::ORIGIN),
            meta("og:url", &format!("{site}/slop")),
            meta("og:image", &card(KEY)),
            meta("og:image:alt", &format!("{NAME}, defeated.")),
        ],
    );
    assert_in_head(&head, &shared_tags());
    assert_shared_with_x(&head, app::slop::ORIGIN, &card(KEY), &format!("{NAME}, defeated."));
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
