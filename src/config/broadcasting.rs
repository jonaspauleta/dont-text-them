use laravel::config::broadcasting::Broadcasting;
use laravel::config::{self, Env};

/// Managed Reverb may not be attached, and then no `REVERB_` variable exists. Broadcasting stays on in name but sends
/// nothing, instead of stopping the application from starting.
#[config::section]
fn broadcasting(env: &Env) -> Broadcasting {
    let mut broadcasting = Broadcasting::from_env(env);
    if broadcasting.default == "reverb" && env.get::<String>("REVERB_APP_KEY").is_none() {
        broadcasting.default = "discard".into();
    }

    broadcasting
}
