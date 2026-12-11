use laravel::config::app::App;
use laravel::config::{self, Env};

/// Without `APP_NAME` the framework names the application "Laravel", which would title the page and its previews.
#[config::section]
fn app(env: &Env) -> App {
    let mut app = App::from_env(env);
    if env.get::<String>("APP_NAME").is_none() {
        app.name = "Don't Text Them".into();
    }

    app
}
