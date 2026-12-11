use laravel::cookie::EncryptCookies;
use laravel::foundation::ApplicationBuilder;
use laravel::http::middleware::PreventRequestForgery;
use laravel::session::StartSession;
use laravel::{Application, inertia};

use crate::http::middleware::{HandleInertiaRequests, example_middleware};
use crate::routes;

pub fn configure() -> ApplicationBuilder {
    Application::configure()
        .with_routing(|routing, _| {
            routing.web(routes::web::routes).api(routes::api::routes).health("/up");
        })
        .with_middleware(|middleware, _| {
            // The page promises zero cookies, so nothing may start a session or set a token...
            middleware
                .remove::<StartSession>()
                .remove::<PreventRequestForgery>()
                .remove::<EncryptCookies>();

            middleware.web(|web| {
                web.append(inertia::middleware(HandleInertiaRequests))
                    .append(example_middleware);
            });
        })
}

pub fn create() -> Application {
    configure().create()
}
