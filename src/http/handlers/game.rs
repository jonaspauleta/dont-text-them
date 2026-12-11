use laravel::inertia::{self, Page, props};

/// The game page. It carries the site's public address, which a friend's link is built on.
pub async fn show() -> Page {
    inertia::render("Game", props! { app_url => laravel::config().app.url.clone() })
}
