//! Sends each band's boss to the browsers watching it, on the public channel `uup.{offset}`. Managed Reverb is billed by
//! connections and by messages a day, so a band hears at most about one message a second, and only when its boss has
//! changed (`docs/decisions/0004-live-layer-without-identity-or-scheduler.md`).

use laravel::cache;
use laravel::prelude::*;
use laravel::task;
use serde::{Deserialize, Serialize};

use super::{band, boss};
use crate::events::UupHealth;

/// The least time between two messages to a band.
const INTERVAL_MS: i64 = 1_000;

/// How long one sender may hold the band.
const LEASE_SECONDS: i64 = 5;

/// How long a send may take, well inside the lease, so the lease never ends under a send still in flight.
const SENDING_SECONDS: i64 = 3;

/// The last message a band was sent: when it went, and the boss's hits it carried.
#[derive(Serialize, Deserialize)]
struct Stamp {
    at_ms: i64,
    hits: u64,
}

/// Sends the band's boss if it changed since the band's last message and that message went a second ago or more. A
/// change that is skipped goes out with the next one. One sender holds the band at a time; a change that finds it held
/// is skipped too.
pub async fn publish(offset: i32) -> laravel::Result<()> {
    cache::lock(&format!("live:uup:{offset}:sending"), LEASE_SECONDS.seconds())?
        .get(async || task::timeout(SENDING_SECONDS.seconds(), send_if_due(offset)).await?)
        .await?;

    Ok(())
}

async fn send_if_due(offset: i32) -> laravel::Result<()> {
    let Some(boss) = boss::find(offset).await? else {
        return Ok(());
    };
    let now = laravel::now().timestamp();
    let key = format!("live:uup:{offset}:{}:stamp", band::night(offset, now));

    if let Some(last) = cache::get::<Stamp>(&key).await?
        && (last.hits == boss.hits || now.as_millisecond() - last.at_ms < INTERVAL_MS)
    {
        return Ok(());
    }

    // Stamped before the send, so a send that fails or never comes back still spaces the next one and blocks nothing.
    let stamp = Stamp {
        at_ms: now.as_millisecond(),
        hits: boss.hits,
    };
    cache::put(&key, stamp, 2.hours()).await?;

    UupHealth::from(boss).dispatch().await?;

    Ok(())
}
