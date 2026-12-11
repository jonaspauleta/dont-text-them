use laravel::http::{Next, Request, Response, middleware};

/// Lets a request through only when its body is JSON. The live layer takes nothing else, so a form or an upload is
/// turned away before anything reads it.
#[middleware]
pub async fn accept_json(request: Request, next: Next) -> laravel::Result<Response> {
    let is_json = request
        .header("content-type")
        .and_then(|value| value.split(';').next())
        .is_some_and(|mime| mime.trim().eq_ignore_ascii_case("application/json"));
    if !is_json {
        laravel::abort!(415);
    }

    Ok(next.run(request).await)
}
