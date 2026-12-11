use laravel::http::middleware::Throttle;
use laravel::prelude::*;

use crate::http::handlers::live::{beats, hits, resisted, state};

/// The live layer, under `/api/live`. Each route counts a client's requests in its own bucket, by the address the
/// edge reports. The limits leave room for a few pages behind one address.
pub fn routes(route: &mut Router) {
    route.prefix("/live").group(|route| {
        // A page beats twice a minute.
        route
            .post("/beat", beats::store)
            .middleware(Throttle::per_minute(30).bucket("live-beat"));
        // A page in the boss fight asks at most every 10 seconds.
        route
            .get("/state", state::show)
            .middleware(Throttle::per_minute(60).bucket("live-state"));
        // A page sends this once.
        route
            .post("/resisted", resisted::store)
            .middleware(Throttle::per_minute(10).bucket("live-resisted"));
        // A page in the boss fight sends a batch of taps at most every 250 milliseconds.
        route
            .post("/uup/{offset}/hits", hits::store)
            .middleware(Throttle::per_minute(480).bucket("live-hits"));
    });
}
