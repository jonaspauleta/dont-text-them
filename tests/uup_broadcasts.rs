use std::io::{BufRead, BufReader, Read, Write};
use std::net::{TcpListener, TcpStream};
use std::sync::Arc;
use std::sync::LazyLock;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::time::{Duration, Instant};

use app::live::band;
use laravel::cache;
use laravel::http::client;
use laravel::task;
use laravel::testing::prelude::*;
use laravel::time::Timestamp;

/// 02:30 in the +1:00 band.
const TWO_THIRTY_IN_PLUS_ONE: &str = "2026-12-11T01:30:00Z";

/// A Reverb server on this machine that answers each message only after `delay`, and counts the messages it was sent.
struct SlowReverb {
    port: u16,
    heard: Arc<AtomicUsize>,
}

impl SlowReverb {
    fn start(delay: Duration) -> Self {
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let port = listener.local_addr().unwrap().port();
        let heard = Arc::new(AtomicUsize::new(0));
        let counter = Arc::clone(&heard);
        std::thread::spawn(move || {
            for stream in listener.incoming().flatten() {
                let counter = Arc::clone(&counter);
                std::thread::spawn(move || answer_late(stream, &counter, delay));
            }
        });

        Self { port, heard }
    }

    fn app(&self) -> Application {
        app_with_reverb_on(self.port)
    }

    fn heard(&self) -> usize {
        self.heard.load(Ordering::SeqCst)
    }
}

fn app_with_reverb_on(port: u16) -> Application {
    app::testing::configure()
        .with_envs([
            ("BROADCAST_CONNECTION", "reverb".to_owned()),
            ("REVERB_APP_ID", "uup".to_owned()),
            ("REVERB_APP_KEY", "uup-key".to_owned()),
            ("REVERB_APP_SECRET", "uup-secret".to_owned()),
            ("REVERB_HOST", "127.0.0.1".to_owned()),
            ("REVERB_PORT", port.to_string()),
            ("REVERB_SCHEME", "http".to_owned()),
        ])
        .create()
}

fn answer_late(stream: TcpStream, heard: &AtomicUsize, delay: Duration) {
    let mut reader = BufReader::new(stream);
    let mut length = 0;
    loop {
        let mut line = String::new();
        if reader.read_line(&mut line).unwrap_or(0) == 0 {
            return;
        }
        if line == "\r\n" {
            break;
        }
        if let Some((name, value)) = line.split_once(':')
            && name.eq_ignore_ascii_case("content-length")
        {
            length = value.trim().parse().unwrap_or(0);
        }
    }
    let mut body = vec![0; length];
    if reader.read_exact(&mut body).is_err() {
        return;
    }
    heard.fetch_add(1, Ordering::SeqCst);

    std::thread::sleep(delay);
    let _ = reader.get_mut().write_all(
        b"HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: 2\r\nConnection: close\r\n\r\n{}",
    );
}

static SLOW: LazyLock<SlowReverb> = LazyLock::new(|| SlowReverb::start(Duration::from_millis(600)));
static STUCK: LazyLock<SlowReverb> = LazyLock::new(|| SlowReverb::start(Duration::from_secs(60)));
static STUCK_AFTER_CUTOFF: LazyLock<SlowReverb> = LazyLock::new(|| SlowReverb::start(Duration::from_secs(60)));

fn app_with_slow_reverb() -> Application {
    SLOW.app()
}

fn app_with_stuck_reverb() -> Application {
    STUCK.app()
}

fn app_with_reverb_stuck_after_cutoff() -> Application {
    STUCK_AFTER_CUTOFF.app()
}

fn app_with_faked_reverb() -> Application {
    app_with_reverb_on(8080)
}

fn at(text: &str) -> Timestamp {
    text.parse().unwrap()
}

#[laravel::test(app = app_with_slow_reverb)]
async fn the_second_between_messages_counts_from_when_the_last_was_delivered(app: Application) {
    let start = at(TWO_THIRTY_IN_PLUS_ONE);
    app.travel_to(start);

    // Reverb takes its time with the first message, and the clock moves on while it does...
    let (first, ()) = task::join!(app.post("/api/live/uup/60/hits").json(json!({ "count": 1 })), async {
        task::sleep(300.milliseconds()).await;
        app.travel_to(start + 800.milliseconds());
    });
    first.assert_ok();
    assert_eq!(SLOW.heard(), 1);

    // 1.5 seconds after the first message went, but only 0.7 after it was delivered.
    app.travel_to(start + 1_500.milliseconds());
    app.post("/api/live/uup/60/hits")
        .json(json!({ "count": 1 }))
        .await
        .assert_ok();
    assert_eq!(SLOW.heard(), 1);

    app.travel_to(start + 1_800.milliseconds());
    task::sleep(1_500.milliseconds()).await;
    assert_eq!(SLOW.heard(), 2);
}

#[laravel::test(app = app_with_stuck_reverb)]
async fn a_send_that_hangs_gives_the_band_back_before_its_lease_ends(app: Application) {
    app.travel_to(at(TWO_THIRTY_IN_PLUS_ONE));
    let started = Instant::now();

    app.post("/api/live/uup/60/hits")
        .json(json!({ "count": 1 }))
        .await
        .assert_ok();

    assert_eq!(STUCK.heard(), 1);
    assert!(
        started.elapsed() < Duration::from_secs(5),
        "took {:?}",
        started.elapsed()
    );
}

#[laravel::test(app = app_with_reverb_stuck_after_cutoff)]
async fn a_band_whose_message_went_unanswered_hears_nothing_more_that_night(app: Application) {
    let start = at(TWO_THIRTY_IN_PLUS_ONE);
    app.travel_to(start);
    app.post("/api/live/uup/60/hits")
        .json(json!({ "count": 1 }))
        .await
        .assert_ok();
    assert_eq!(STUCK_AFTER_CUTOFF.heard(), 1);

    // Reverb may still publish the unanswered message at any moment, so no later change may follow it...
    app.travel_to(start + 10.seconds());
    app.post("/api/live/uup/60/hits")
        .json(json!({ "count": 1 }))
        .await
        .assert_ok();
    task::sleep(1_500.milliseconds()).await;
    assert_eq!(STUCK_AFTER_CUTOFF.heard(), 1);

    // ...and the fight there still shows every hit through the poll.
    app.get("/api/live/state?offset=60")
        .await
        .assert_ok()
        .assert_json_path("boss.hits", 2);
}

#[laravel::test(app = app_with_faked_reverb)]
async fn a_message_reverb_refused_leaves_the_band_free_to_hear_the_next(app: Application) {
    let reverb = client::fake().with(
        "127.0.0.1:8080/apps/uup/events*",
        client::sequence().push(429).when_empty(200),
    );
    let start = at(TWO_THIRTY_IN_PLUS_ONE);
    app.travel_to(start);
    app.post("/api/live/uup/60/hits")
        .json(json!({ "count": 1 }))
        .await
        .assert_ok();
    reverb.assert_sent_count(1);

    // Reverb answered, so it published nothing, and nothing can arrive late...
    app.travel_to(start + 10.seconds());
    app.post("/api/live/uup/60/hits")
        .json(json!({ "count": 1 }))
        .await
        .assert_ok();
    reverb.assert_sent_count(2);
}

#[laravel::test(app = app_with_faked_reverb)]
async fn a_band_record_from_before_the_unanswered_mark_still_spaces_the_next_message(app: Application) {
    let reverb = client::fake();
    let start = at(TWO_THIRTY_IN_PLUS_ONE);
    app.travel_to(start);
    let earlier_release_record = json!({ "at_ms": start.as_millisecond() - 500, "hits": null });
    cache::put(
        &format!("live:uup:60:{}:sent", band::night(60, start)),
        earlier_release_record,
        2.hours(),
    )
    .await
    .unwrap();

    app.post("/api/live/uup/60/hits")
        .json(json!({ "count": 1 }))
        .await
        .assert_ok();
    reverb.assert_nothing_sent();

    app.travel_to(start + 600.milliseconds());
    task::sleep(1_500.milliseconds()).await;
    reverb.assert_sent_count(1);
}
