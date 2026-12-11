use std::io::{BufRead, BufReader, Read};
use std::net::{Shutdown, TcpListener, TcpStream};
use std::sync::atomic::{AtomicBool, AtomicUsize, Ordering};
use std::sync::{Arc, Mutex};
use std::thread::JoinHandle;
use std::time::Duration;

use laravel::config::broadcasting::{Broadcasting, ConnectionConfig};
use laravel::http::client;
use laravel::testing::prelude::*;
use laravel::time::Timestamp;

/// 02:30 in the +1:00 band.
const TWO_THIRTY_IN_PLUS_ONE: &str = "2026-12-11T01:30:00Z";

/// A Reverb server on this machine that counts the messages it is sent and never answers them. Dropping it closes
/// every connection and waits for its threads.
struct SilentReverb {
    port: u16,
    heard: Arc<AtomicUsize>,
    closing: Arc<AtomicBool>,
    connections: Arc<Mutex<Vec<TcpStream>>>,
    listener: Option<JoinHandle<()>>,
}

impl SilentReverb {
    fn start() -> Self {
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let port = listener.local_addr().unwrap().port();
        let heard = Arc::new(AtomicUsize::new(0));
        let closing = Arc::new(AtomicBool::new(false));
        let connections = Arc::new(Mutex::new(Vec::new()));

        let listener = {
            let (heard, closing, connections) = (Arc::clone(&heard), Arc::clone(&closing), Arc::clone(&connections));
            std::thread::spawn(move || {
                let mut threads = Vec::new();
                for stream in listener.incoming().flatten() {
                    if closing.load(Ordering::SeqCst) {
                        break;
                    }
                    connections.lock().unwrap().push(stream.try_clone().unwrap());
                    let heard = Arc::clone(&heard);
                    threads.push(std::thread::spawn(move || hear_and_hang(stream, &heard)));
                }
                for thread in threads {
                    thread.join().unwrap();
                }
            })
        };

        Self {
            port,
            heard,
            closing,
            connections,
            listener: Some(listener),
        }
    }

    fn heard(&self) -> usize {
        self.heard.load(Ordering::SeqCst)
    }
}

impl Drop for SilentReverb {
    fn drop(&mut self) {
        self.closing.store(true, Ordering::SeqCst);
        for connection in self.connections.lock().unwrap().iter() {
            let _ = connection.shutdown(Shutdown::Both);
        }
        // Wakes the listener so it sees it is closing...
        let _ = TcpStream::connect(("127.0.0.1", self.port));
        if let Some(listener) = self.listener.take() {
            listener.join().unwrap();
        }
    }
}

/// Reads one request, counts it, and then holds the connection without a word until the other side closes it.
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

    let _ = reader.read_to_end(&mut Vec::new());
}

fn app_with_reverb_on(port: u16) -> Application {
    reverb_on(port).create()
}

fn reverb_on(port: u16) -> laravel::foundation::ApplicationBuilder {
    app::testing::configure().with_envs([
        ("BROADCAST_CONNECTION", "reverb".to_owned()),
        ("REVERB_APP_ID", "uup".to_owned()),
        ("REVERB_APP_KEY", "uup-key".to_owned()),
        ("REVERB_APP_SECRET", "uup-secret".to_owned()),
        ("REVERB_HOST", "127.0.0.1".to_owned()),
        ("REVERB_PORT", port.to_string()),
        ("REVERB_SCHEME", "http".to_owned()),
    ])
}

/// An application whose sends to Reverb give up after `timeout`, so a test need not wait out the real one.
fn app_with_reverb_giving_up_after(port: u16, timeout: Duration) -> Application {
    reverb_on(port)
        .with_config(move |config, _| {
            if let Some(ConnectionConfig::Reverb(reverb)) =
                config.section_mut::<Broadcasting>().connections.get_mut("reverb")
            {
                reverb.timeout = timeout.into();
            }
        })
        .create()
}

fn app_with_faked_reverb() -> Application {
    app_with_reverb_on(8080)
}

fn at(text: &str) -> Timestamp {
    text.parse().unwrap()
}

#[laravel::test]
async fn a_send_that_never_comes_back_does_not_block_the_next_one() {
    let reverb = SilentReverb::start();
    let app = app_with_reverb_giving_up_after(reverb.port, Duration::from_millis(100));

    app.scope(async || {
        let start = at(TWO_THIRTY_IN_PLUS_ONE);
        app.travel_to(start);
        app.post("/api/live/uup/60/hits")
            .json(json!({ "id": "0123456789abcdef", "count": 1 }))
            .await
            .assert_ok();
        assert_eq!(reverb.heard(), 1);

        app.travel_to(start + 10.seconds());
        app.post("/api/live/uup/60/hits")
            .json(json!({ "id": "0123456789abcdef", "count": 1 }))
            .await
            .assert_ok();
        assert_eq!(reverb.heard(), 2);
    })
    .await;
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
