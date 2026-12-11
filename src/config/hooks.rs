use laravel::config::Section;

/// What the browser tests need from the page: `?test=1` and `#debug`. Off unless the server is started for tests, so a
/// copied test address plays like any other.
#[derive(Clone, Section)]
pub struct TestHooks {
    #[env("TEST_HOOKS", default = false)]
    pub enabled: bool,
}
