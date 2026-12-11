use app::events::Pulse;
use laravel::broadcast;
use laravel::testing::prelude::*;

#[laravel::test]
async fn a_pulse_broadcasts_its_sequence_and_send_time_on_the_live_channel(_app: Application) -> laravel::Result<()> {
    let broadcasts = broadcast::fake();

    Pulse {
        seq: 7,
        sent_at_ms: 1_765_000_000_123,
    }
    .dispatch()
    .await?;

    broadcasts.assert_broadcasted_where::<Pulse>(|event| {
        let fields = event.payload.as_object().map(|object| object.len());

        event.channels == ["live"]
            && fields == Some(2)
            && event.payload["seq"] == 7
            && event.payload["sent_at_ms"] == 1_765_000_000_123_i64
    });

    Ok(())
}
