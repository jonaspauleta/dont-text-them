use laravel::prelude::*;

use super::share::CACHED;
use crate::icon;

pub async fn classic() -> Response {
    serve(icon::classic(), "image/x-icon")
}

pub async fn tab() -> Response {
    serve(icon::tab(), "image/png")
}

pub async fn touch() -> Response {
    serve(icon::touch(), "image/png")
}

fn serve(bytes: &'static [u8], content_type: &'static str) -> Response {
    bytes
        .to_vec()
        .with_headers([("content-type", content_type), ("cache-control", CACHED)])
}
