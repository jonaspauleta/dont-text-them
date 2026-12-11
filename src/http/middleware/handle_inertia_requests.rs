use laravel::inertia::{self, Props, props};
use laravel::prelude::*;

use crate::slop;

pub struct HandleInertiaRequests;

impl inertia::Middleware for HandleInertiaRequests {
    async fn share(&self, _request: &Request) -> laravel::Result<Props> {
        let second = usize::try_from(laravel::now().timestamp().as_second()).unwrap_or(0);

        Ok(props! {
            name => laravel::config().app.name.clone(),
            // The line every page carries under its content, which links to /slop.
            slop_footer => slop::footer_line(second),
        })
    }

    fn error_page(&self) -> Option<&str> {
        Some("Error")
    }
}
