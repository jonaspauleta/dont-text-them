use laravel::prelude::*;

use crate::http::handlers::game;

pub fn routes(route: &mut Router) {
    route.get("/", game::show);

    route.fallback(async || laravel::abort(404));
}
