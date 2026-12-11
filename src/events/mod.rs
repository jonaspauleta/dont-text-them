use laravel::event::Event;

/// A heartbeat on the public `live` channel, used to measure delivery latency.
#[derive(Event)]
#[event(broadcast(public = "live", immediately))]
pub struct Pulse {
    pub seq: u64,
    pub sent_at_ms: i64,
}
