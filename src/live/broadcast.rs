//! Sends each band's boss to the browsers watching it, on the public channel `uup.{offset}`. Managed Reverb is billed by
//! connections and by messages a day, so a band hears at most one message a second, and only when its boss has changed
//! (`docs/decisions/0004-live-layer-without-identity-or-scheduler.md`).

use std::time::Duration;

use laravel::cache;
use laravel::prelude::*;
use laravel::task;
use serde::{Deserialize, Serialize};

use super::{band, boss};
use crate::events::UupHealth;

/// The least time between two messages to a band, from when the last one was delivered.
const INTERVAL_MS: i64 = 1_000;

/// How long one sender may hold the band.
const LEASE_SECONDS: i64 = 5;

/// How long a sender may take, well inside its lease, so the lease never ends under a send still in flight.
const SENDING_SECONDS: i64 = 3;

/// The last message a band heard: when it was delivered, and the boss's hits in it. While a message is on its way, or
/// after one was cut off, `at_ms` is the latest moment it could have been delivered and `hits` are the ones known to
/// have gone before it, so the next sender keeps its distance and still sends the change.
#[derive(Serialize, Deserialize)]
struct Sent {
    at_ms: i64,
    hits: Option<u64>,
}

/// What became of a band's boss when it was due to be sent.
enum Outcome {
    /// Sent, or nothing new to send.
    Done,
    /// Not sent yet: try again in this many milliseconds.
    Later(i64),
}

/// Sends the band's boss if it changed since the band's last message and that message is a second old. One sender at a
/// time per band decides; a change that cannot go now leaves one follow-up behind, so the last hit is never lost.
pub async fn publish(offset: i32) -> laravel::Result<()> {
    match attempt(offset).await? {
        Outcome::Done => Ok(()),
        Outcome::Later(wait_ms) => follow_up(offset, wait_ms).await,
    }
}

/// Sends the boss if it is due, holding the band so nobody else sends at the same time. A sender already holding it may
/// have read the boss before this change, so that is a try again later too.
async fn attempt(offset: i32) -> laravel::Result<Outcome> {
    let outcome = cache::lock(&format!("live:uup:{offset}:sending"), LEASE_SECONDS.seconds())?
        .get(async || task::timeout(SENDING_SECONDS.seconds(), send_if_due(offset)).await?)
        .await?;

    Ok(outcome.unwrap_or(Outcome::Later(INTERVAL_MS)))
}

async fn send_if_due(offset: i32) -> laravel::Result<Outcome> {
    let Some(boss) = boss::find(offset).await? else {
        return Ok(Outcome::Done);
    };
    let now = laravel::now().timestamp();
    let key = format!("live:uup:{offset}:{}:sent", band::night(offset, now));

    let last = cache::get::<Sent>(&key).await?;
    if let Some(last) = &last {
        if last.hits == Some(boss.hits) {
            return Ok(Outcome::Done);
        }
        let since = now.as_millisecond() - last.at_ms;
        if since < INTERVAL_MS {
            return Ok(Outcome::Later(INTERVAL_MS - since));
        }
    }

    let in_flight = Sent {
        at_ms: now.as_millisecond() + SENDING_SECONDS * 1_000,
        hits: last.and_then(|last| last.hits),
    };
    cache::put(&key, in_flight, 2.hours()).await?;

    let hits = boss.hits;
    UupHealth::from(boss).dispatch().await?;
    let sent = Sent {
        at_ms: laravel::now().timestamp().as_millisecond(),
        hits: Some(hits),
    };
    cache::put(&key, sent, 2.hours()).await?;

    Ok(Outcome::Done)
}

/// Tries the band again after `wait_ms`, and again until the boss has gone out, unless a follow-up is already waiting:
/// that one sends whatever the boss is by then.
async fn follow_up(offset: i32, wait_ms: i64) -> laravel::Result<()> {
    let waiting = format!("live:uup:{offset}:follow-up");
    if !cache::add(&waiting, true, 2.seconds()).await? {
        return Ok(());
    }

    task::background(async move {
        let mut wait_ms = wait_ms;
        loop {
            task::sleep(Duration::from_millis(u64::try_from(wait_ms).unwrap_or(0))).await;
            cache::forget(&waiting).await?;

            let Outcome::Later(next) = attempt(offset).await? else {
                return Ok(());
            };
            if !cache::add(&waiting, true, 2.seconds()).await? {
                return Ok(());
            }
            wait_ms = next;
        }
    })
}
