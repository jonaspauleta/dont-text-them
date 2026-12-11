//! A page as the cache knows it. Each open page holds a random id in its memory only; the cache keeps a digest of that
//! id keyed with the application key and a scope, such as the minute or the day. A page cannot be followed from one
//! scope to the next, and the id cannot be read back.

use sha2::{Digest, Sha256};

/// The page with `id` as one scope knows it.
pub fn page(id: &str, scope: &[u8]) -> String {
    let key = laravel::config().app.key.clone().unwrap_or_default();
    let digest = Sha256::new()
        .chain_update(key)
        .chain_update(scope)
        .chain_update(id)
        .finalize();

    digest[..16].iter().map(|byte| format!("{byte:02x}")).collect()
}
