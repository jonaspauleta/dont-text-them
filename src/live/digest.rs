//! What the cache keeps instead of a page's id or a client's address: a digest of it keyed with the application key
//! and a scope, such as the minute or the day. Nothing can be followed from one scope to the next, and the value cannot
//! be read back.

use sha2::{Digest, Sha256};

/// `value` as one scope knows it.
pub fn keyed(value: &str, scope: &[u8]) -> String {
    let key = laravel::config().app.key.clone().unwrap_or_default();
    let digest = Sha256::new()
        .chain_update(key)
        .chain_update(scope)
        .chain_update(value)
        .finalize();

    digest[..16].iter().map(|byte| format!("{byte:02x}")).collect()
}
