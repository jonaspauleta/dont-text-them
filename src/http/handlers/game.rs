use laravel::config::Section;
use laravel::head;
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;

use crate::config::hooks::TestHooks;
use crate::preview;

/// The game page. It carries the site's public address, which a friend's link is built on.
pub async fn show(hooks: Section<TestHooks>) -> Page {
    let app_url = &laravel::config().app.url;
    head::merge(preview::home(app_url));

    game_page(&hooks)
}

/// A monster's link: the same game, with the monster's name and card in the tags a link preview reads.
pub async fn friend(Params(seed_key): Params<String>, hooks: Section<TestHooks>) -> Page {
    let app_url = &laravel::config().app.url;
    head::merge(preview::monster(app_url, &seed_key));

    game_page(&hooks)
}

fn game_page(hooks: &TestHooks) -> Page {
    inertia::render(
        "Game",
        props! { app_url => laravel::config().app.url.clone(), test_hooks => hooks.enabled },
    )
}
