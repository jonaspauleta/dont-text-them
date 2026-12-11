use laravel::prelude::*;

use crate::http::handlers::{game, share, slop};

pub fn routes(route: &mut Router) {
    route.get("/", game::show);
    route.get("/slop", slop::show);
    route.get("/slop/build.json", slop::facts);
    route.get("/m/{seedKey}", game::friend);
    route.get("/card/{seedKey}/{image}", share::card);
    route.get("/story/{seedKey}/{image}", share::story);

    route.fallback(async || laravel::abort(404));
}
