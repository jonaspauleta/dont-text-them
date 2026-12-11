use laravel::http::MiddlewareGroup;
use laravel::http::middleware::{LimitBody, Throttle};
use laravel::prelude::*;

use crate::http::handlers::live::{beats, hits, resisted, state};
use crate::http::middleware::accept_json;

/// The live layer, under `/api/live`. Each route counts a client's requests in its own bucket, by the address the
/// edge reports. The limits leave room for a few pages behind one address.
pub fn routes(route: &mut Router) {
    route.prefix("/live").group(|route| {
        // A page beats twice a minute.
        route
            .post("/beat", beats::store)
            .middleware((small_json(), Throttle::per_minute(30).bucket("live-beat")));
        // A page in the boss fight asks at most every 10 seconds.
        route
            .get("/state", state::show)
            .middleware(Throttle::per_minute(60).bucket("live-state"));
        // A page sends this once a win, and counts once a day.
        route
            .post("/resisted", resisted::store)
            .middleware((small_json(), Throttle::per_hour(5).bucket("live-resisted")));
        // A page in the boss fight sends a batch of taps at most every 250 milliseconds, and the handler holds each page
        // to that. Page ids come from the client, so this ceiling is what holds an address: five pages tapping flat out.
        route
            .post("/uup/{offset}/hits", hits::store)
            .middleware((small_json(), Throttle::per_minute(2_400).bucket("live-hits")));
    });
}

/// Every live call sends a few fields of JSON, well under this.
fn small_json() -> MiddlewareGroup {
    MiddlewareGroup::new().with(LimitBody::bytes(512)).with(accept_json)
}
