use app::events::Pulse;
use laravel::broadcast;
use laravel::testing::prelude::*;
use laravel::time::Timestamp;

/// An application on Laravel Cloud before managed Reverb is attached: `.env` asks for Reverb, but no `REVERB_`
/// variable has a value.
fn app_without_reverb() -> Application {
    app::testing::configure()
        .with_envs([
            ("BROADCAST_CONNECTION", "reverb"),
            ("REVERB_APP_ID", ""),
            ("REVERB_APP_KEY", ""),
            ("REVERB_APP_SECRET", ""),
        ])
        .create()
}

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

#[laravel::test(app = app_without_reverb)]
async fn without_reverb_the_app_runs_and_broadcasting_sends_nothing(app: Application) {
    assert_eq!(laravel::config().broadcasting.default, "discard");

    app.travel_to("2026-12-11T01:30:00Z".parse::<Timestamp>().unwrap());
    app.post("/api/live/uup/60/hits")
        .json(json!({ "id": "0123456789abcdef", "count": 1 }))
        .await
        .assert_ok();
}
