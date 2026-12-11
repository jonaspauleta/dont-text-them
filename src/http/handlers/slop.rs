use laravel::inertia::{self, Page};

use crate::slop;

/// The receipts page: where the agents' work is counted, and the messages the human typed.
pub async fn show() -> Page {
    inertia::render("Slop", slop::page())
}
