use laravel::prelude::*;

/// Pages for judging the work by eye, registered only when `APP_ENV` is `local` (see `src/app.rs`).
pub fn routes(route: &mut Router) {
    route.inertia("/debug/sprites", "Debug/Sprites");
}
