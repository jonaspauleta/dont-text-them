use laravel::testing::prelude::*;

#[laravel::test]
async fn the_page_is_compressed_for_a_browser_that_accepts_it(app: Application) {
    app.get("/")
        .header("accept-encoding", "gzip")
        .await
        .assert_ok()
        .assert_header("content-encoding", "gzip");
}

#[laravel::test]
async fn the_page_is_sent_plain_to_a_client_that_does_not(app: Application) {
    app.get("/").await.assert_ok().assert_header_missing("content-encoding");
}
