use laravel::config::Env;
use laravel::testing::prelude::*;

/// An environment with no `APP_NAME`, as on a server where nobody set it.
fn unnamed() -> Application {
    app::testing::configure()
        .replace_env(Env::from_iter([("APP_ENV", "testing")]))
        .create()
}

#[laravel::test(app = unnamed)]
async fn the_product_is_named_when_app_name_is_unset(app: Application) {
    let html = app.get("/").await.assert_ok().text();

    assert!(
        html.contains("<title data-inertia=\"title\">Don&#039;t Text Them</title>"),
        "the title names the product\n{html}"
    );
    assert!(
        html.contains("property=\"og:site_name\" content=\"Don&#039;t Text Them\">"),
        "the preview names the product\n{html}"
    );
    assert!(!html.contains("Laravel"), "nothing falls back to the framework's name");
}
