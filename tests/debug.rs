use laravel::testing::prelude::*;

// Tests run with APP_ENV=testing, so this is what production sees too.
#[laravel::test]
async fn the_sprite_sheet_is_not_served_outside_local(app: Application) {
    app.get("/debug/sprites").await.assert_not_found();
}
