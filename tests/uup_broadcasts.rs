use std::io::{BufRead, BufReader, Read};
use std::net::{TcpListener, TcpStream};
use std::sync::Arc;
use std::sync::LazyLock;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::time::{Duration, Instant};

use laravel::http::client;
use laravel::testing::prelude::*;
use laravel::time::Timestamp;

/// 02:30 in the +1:00 band.
const TWO_THIRTY_IN_PLUS_ONE: &str = "2026-12-11T01:30:00Z";

/// A Reverb server on this machine that counts the messages it is sent and never answers them.
struct SilentReverb {
    port: u16,
    heard: Arc<AtomicUsize>,
}

impl SilentReverb {
    fn start() -> Self {
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let port = listener.local_addr().unwrap().port();
        let heard = Arc::new(AtomicUsize::new(0));
        let counter = Arc::clone(&heard);
        std::thread::spawn(move || {
            for stream in listener.incoming().flatten() {
                let counter = Arc::clone(&counter);
                std::thread::spawn(move || hear_and_hang(stream, &counter));
            }
        });

        Self { port, heard }
    }

    fn heard(&self) -> usize {
        self.heard.load(Ordering::SeqCst)
    }
}

fn hear_and_hang(stream: TcpStream, heard: &AtomicUsize) {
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

    std::thread::sleep(Duration::from_secs(60));
}

static SILENT: LazyLock<SilentReverb> = LazyLock::new(SilentReverb::start);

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

fn app_with_silent_reverb() -> Application {
    app_with_reverb_on(SILENT.port)
}

fn app_with_faked_reverb() -> Application {
    app_with_reverb_on(8080)
}

fn at(text: &str) -> Timestamp {
    text.parse().unwrap()
}

#[laravel::test(app = app_with_silent_reverb)]
async fn a_send_that_never_comes_back_does_not_block_the_next_one(app: Application) {
    let start = at(TWO_THIRTY_IN_PLUS_ONE);
    app.travel_to(start);
    let started = Instant::now();
    app.post("/api/live/uup/60/hits")
        .json(json!({ "id": "0123456789abcdef", "count": 1 }))
        .await
        .assert_ok();
    assert_eq!(SILENT.heard(), 1);
    assert!(
        started.elapsed() < Duration::from_secs(5),
        "took {:?}",
        started.elapsed()
    );

    app.travel_to(start + 10.seconds());
    app.post("/api/live/uup/60/hits")
        .json(json!({ "id": "0123456789abcdef", "count": 1 }))
        .await
        .assert_ok();
    assert_eq!(SILENT.heard(), 2);
}

#[laravel::test(app = app_with_faked_reverb)]
async fn a_send_reverb_refused_does_not_block_the_next_one(app: Application) {
    let reverb = client::fake().with(
        "127.0.0.1:8080/apps/uup/events*",
        client::sequence().push(429).when_empty(200),
    );
    let start = at(TWO_THIRTY_IN_PLUS_ONE);
    app.travel_to(start);
    app.post("/api/live/uup/60/hits")
        .json(json!({ "id": "0123456789abcdef", "count": 1 }))
        .await
        .assert_ok();
    reverb.assert_sent_count(1);

    app.travel_to(start + 10.seconds());
    app.post("/api/live/uup/60/hits")
        .json(json!({ "id": "0123456789abcdef", "count": 1 }))
        .await
        .assert_ok();
    reverb.assert_sent_count(2);
}
