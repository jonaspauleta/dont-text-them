use std::time::{Duration, Instant};

use laravel::console::{Console, command};
use laravel::task;

use crate::events::Pulse;

/// Broadcast a numbered Pulse on the `live` channel at a steady rate.
#[command("live:pulse", long_running)]
pub async fn live_pulse(
    /// Pulses per second.
    #[arg(long, default_value_t = 4, value_parser = clap::value_parser!(u32).range(1..=1000))]
    rate: u32,
    /// How long to keep pulsing, in seconds.
    #[arg(long, default_value_t = 300)]
    seconds: u32,
    console: &mut Console,
) -> laravel::Result<()> {
    let period = Duration::from_secs(1) / rate;
    let total = rate.saturating_mul(seconds);
    let started = Instant::now();

    console.info(format!("Sending {total} pulses on `live` at {rate} a second..."));

    for seq in 1..=total {
        // A publish that runs into the next slot would bunch pulses up or stretch the run, so it must end before it.
        let next = started + period * seq;
        let pulse = Pulse {
            seq: u64::from(seq),
            sent_at_ms: laravel::now().timestamp().as_millisecond(),
        };
        task::timeout(next.saturating_duration_since(Instant::now()), pulse.dispatch())
            .await
            .map_err(|_| {
                laravel::Error::msg(format!(
                    "Fell behind {rate} pulses a second at pulse {seq}; the proof would not hold."
                ))
            })??;
        // A dispatch that was ready as the timer fired still wins the race, so check the clock as well.
        if Instant::now() > next {
            return Err(laravel::Error::msg(format!(
                "Fell behind {rate} pulses a second at pulse {seq}; the proof would not hold."
            )));
        }

        task::sleep(next.saturating_duration_since(Instant::now())).await;
    }

    console.success(format!("Sent {total} pulses."));

    Ok(())
}
