use laravel::event::Event;

use crate::live::boss::Boss;

/// A heartbeat on the public `live` channel, used to measure delivery latency.
#[derive(Event)]
#[event(broadcast(public = "live", immediately))]
pub struct Pulse {
    pub seq: u64,
    pub sent_at_ms: i64,
}

/// The "U UP?" boss of one band, sent to the browsers in its fight. It is sent straight away so the broadcast can be
/// limited to one a second (`crate::live::broadcast`).
#[derive(Event)]
#[event(broadcast(public = "uup.{offset}", immediately))]
pub struct UupHealth {
    pub offset: i32,
    pub generation: i64,
    pub health: u64,
    pub max_health: u64,
    pub hits: u64,
}

impl From<Boss> for UupHealth {
    fn from(boss: Boss) -> Self {
        Self {
            offset: boss.offset,
            generation: boss.generation,
            health: boss.health,
            max_health: boss.max_health,
            hits: boss.hits,
        }
    }
}
