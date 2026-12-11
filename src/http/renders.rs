//! The places share images are drawn in. Drawing a PNG holds a thread and, for a story, about 8 MB, so only
//! `SHARE_RENDERS` are drawn at once, each on the blocking pool so the threads that answer requests stay free.

use std::sync::Arc;

use laravel::config::Section;
use laravel::container::singleton;
use laravel::prelude::*;
use laravel::task;
use tokio::sync::{OwnedSemaphorePermit, Semaphore};

use crate::config::share::Share;

/// How long a request waits for a place before it is turned away.
const WAIT_MILLISECONDS: i64 = 500;

pub struct Renders {
    places: Arc<Semaphore>,
    size: usize,
}

/// A place taken. Drawing ends when it is dropped.
pub struct Place {
    _permit: OwnedSemaphorePermit,
}

#[singleton]
async fn renders(share: Section<Share>) -> laravel::Result<Renders> {
    Ok(Renders {
        places: Arc::new(Semaphore::new(share.renders)),
        size: share.renders,
    })
}

impl Renders {
    /// A place to draw in, once one is free within a short wait, or `None` when every place stayed taken.
    pub async fn admit(&self) -> Option<Place> {
        let place = Arc::clone(&self.places).acquire_owned();

        match task::timeout(WAIT_MILLISECONDS.milliseconds(), place).await {
            Ok(Ok(permit)) => Some(Place { _permit: permit }),
            _ => None,
        }
    }

    /// How many places are taken now.
    pub fn drawing(&self) -> usize {
        self.size - self.places.available_permits()
    }
}

impl Place {
    /// Runs `draw` on the blocking pool. The place is held until drawing ends, even when nobody is left waiting for it.
    pub async fn draw<T>(self, draw: impl FnOnce() -> T + Send + 'static) -> laravel::Result<T>
    where
        T: Send + 'static,
    {
        Ok(task::spawn_blocking(move || {
            let _place = self;
            draw()
        })
        .await?)
    }
}
