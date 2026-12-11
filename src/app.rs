use laravel::cookie::EncryptCookies;
use laravel::foundation::ApplicationBuilder;
use laravel::http::middleware::PreventRequestForgery;
use laravel::rate_limit::TooManyAttempts;
use laravel::session::StartSession;
use laravel::{Application, inertia};

use crate::http::middleware::HandleInertiaRequests;
use crate::http::rate_limited;
use crate::routes;

pub fn configure() -> ApplicationBuilder {
    Application::configure()
        .with_routing(|routing, config| {
            routing.web(routes::web::routes).api(routes::api::routes).health("/up");

            if config.app.env.is_local() {
                routing.web(routes::debug::routes);
            }
        })
        .with_middleware(|middleware, _| {
            // The page promises zero cookies, so nothing may start a session or set a token...
            middleware
                .remove::<StartSession>()
                .remove::<PreventRequestForgery>()
                .remove::<EncryptCookies>();

            middleware.web(|web| {
                web.append(inertia::middleware(HandleInertiaRequests));
            });
        })
        .with_errors(|errors, _| {
            errors.render(|_: &TooManyAttempts, _, status| Some(rate_limited::response(status)));
        })
}

pub fn create() -> Application {
    configure().create()
}
