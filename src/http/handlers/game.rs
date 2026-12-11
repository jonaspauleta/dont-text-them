use laravel::head;
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;

use crate::preview;

/// The game page. It carries the site's public address, which a friend's link is built on.
pub async fn show() -> Page {
    let app_url = &laravel::config().app.url;
    head::merge(preview::home(app_url));

    game_page()
}

/// A monster's link: the same game, with the monster's name and card in the tags a link preview reads.
pub async fn friend(Params(seed_key): Params<String>) -> Page {
    let app_url = &laravel::config().app.url;
    head::merge(preview::monster(app_url, &seed_key));

    game_page()
}

fn game_page() -> Page {
    inertia::render("Game", props! { app_url => laravel::config().app.url.clone() })
}
