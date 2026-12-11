use laravel::http::middleware::Throttle;
use laravel::prelude::*;

use crate::http::handlers::{game, share, slop};

pub fn routes(route: &mut Router) {
    route.get("/", game::show);
    route.get("/slop", slop::show);
    route.get("/slop/build.json", slop::facts);
    route.get("/m/{seedKey}", game::friend);
    // The edge keeps each image for a day, so a client that asks for more than one a second is drawing new ones.
    route
        .get("/card/{seedKey}/{image}", share::card)
        .middleware(Throttle::per_minute(60).bucket("share-images"));
    route
        .get("/story/{seedKey}/{image}", share::story)
        .middleware(Throttle::per_minute(60).bucket("share-images"));

    route.fallback(async || laravel::abort(404));
}
