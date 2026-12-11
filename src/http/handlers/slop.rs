use laravel::inertia::{self, Page};
use laravel::prelude::*;

use crate::slop;

/// The receipts page: where the agents' work is counted, and the messages the human typed.
pub async fn show() -> Page {
    inertia::render("Slop", slop::page())
}

/// The build facts the page quotes, exactly as this build has them.
pub async fn facts() -> Response {
    slop::BUILD_FACTS.with_header("content-type", "application/json")
}
