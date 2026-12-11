//! Sends each band's boss to the browsers watching it, on the public channel `uup.{offset}`. Managed Reverb is billed by
//! connections and by messages a day, so a band hears at most one message a second, only when its boss has changed,
//! and nothing once the day's message budget is spent (`docs/decisions/0004-live-layer-without-identity-or-scheduler.md`).

use std::time::Duration;

use laravel::cache;
use laravel::prelude::*;
use laravel::task;

use super::{band, boss, presence};
use crate::events::UupHealth;

/// The smallest managed Reverb plan delivers 200,000 messages a day. A message counts once for each browser it reaches,
/// so this leaves a tenth for safety.
pub const MESSAGES_A_DAY: i64 = 180_000;

/// The smallest plan's connection limit: no message can reach more browsers than this.
const MOST_LISTENERS: u64 = 100;

/// Sends the band's boss if this second has not had a message yet and the boss changed since the last one. A change in
/// a second that has had its message goes out at the start of the next second, so the last hit is never lost.
pub async fn publish(offset: i32) -> laravel::Result<()> {
    let now = laravel::now();
    let second = now.timestamp().as_second();
    if claim(offset, second).await? {
        return send_if_changed(offset).await;
    }
    if !cache::add(&format!("live:uup:{offset}:due:{second}"), true, 2.seconds()).await? {
        return Ok(());
    }

    let wait = Duration::from_secs(1).saturating_sub(Duration::from_nanos(
        u64::try_from(now.subsec_nanosecond()).unwrap_or(0),
    ));
    // Whoever claims the next second sends the boss as it is then, this change included...
    task::background(async move {
        task::sleep(wait).await;
        if claim(offset, second + 1).await? {
            send_if_changed(offset).await?;
        }

        Ok(())
    })
}

/// Takes the band's message for `second`, if nobody has yet.
async fn claim(offset: i32, second: i64) -> laravel::Result<bool> {
    cache::add(&format!("live:uup:{offset}:sent:{second}"), true, 2.seconds()).await
}

async fn send_if_changed(offset: i32) -> laravel::Result<()> {
    let Some(boss) = boss::find(offset).await? else {
        return Ok(());
    };
    let last_key = format!(
        "live:uup:{offset}:{}:last_sent",
        band::night(offset, laravel::now().timestamp())
    );
    if cache::get::<u64>(&last_key).await? == Some(boss.hits) || !spend_budget(offset).await? {
        return Ok(());
    }

    cache::put(&last_key, boss.hits, 2.hours()).await?;
    UupHealth::from(boss).dispatch().await
}

/// Takes one message for each browser that may be listening in the band, as if every visitor awake there were, and
/// says whether the day's budget had room for them.
async fn spend_budget(offset: i32) -> laravel::Result<bool> {
    let listeners = presence::awake_in(offset).await?.clamp(1, MOST_LISTENERS);
    let key = format!("live:messages:{}", laravel::time::today());
    let spent = cache::increment_or_add(&key, i64::try_from(listeners).unwrap_or(1), 2.days()).await?;

    Ok(spent <= MESSAGES_A_DAY)
}
