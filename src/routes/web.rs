use laravel::prelude::*;

use crate::http::handlers::{game, share};

pub fn routes(route: &mut Router) {
    route.get("/", game::show);
    route.get("/m/{seedKey}", game::show);
    route.get("/card/{seedKey}/{image}", share::card);
    route.get("/story/{seedKey}/{image}", share::story);

    route.fallback(async || laravel::abort(404));
}
