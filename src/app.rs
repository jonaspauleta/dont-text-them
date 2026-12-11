use laravel::cookie::EncryptCookies;
use laravel::foundation::ApplicationBuilder;
use laravel::head::{Head, OgType, TwitterCard};
use laravel::http::layer;
use laravel::http::middleware::{PreventRequestForgery, SpoofMethods};
use laravel::rate_limit::TooManyAttempts;
use laravel::session::StartSession;
use laravel::{Application, inertia};
use tower_http::compression::CompressionLayer;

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
            // Nothing here takes a form, so no request may say it is another method...
            middleware.remove::<SpoofMethods>();
            middleware.append(layer(CompressionLayer::new()));

            middleware.web(|web| {
                web.append(inertia::middleware(HandleInertiaRequests));
            });
        })
        .with_head(|head, config| {
            head.defaults(
                Head::new()
                    .og_type(OgType::Website)
                    .og_site_name(&config.app.name)
                    .twitter_card(TwitterCard::SummaryLargeImage)
                    .twitter_creator("@jonaspauleta"),
            );
        })
        .with_errors(|errors, _| {
            errors.render(|_: &TooManyAttempts, _, status| Some(rate_limited::response(status)));
        })
}

pub fn create() -> Application {
    configure().create()
}
