#![allow(clippy::unwrap_used, clippy::expect_used)]
//! TCP bounded-frame, oversized newline-free DoS guard (`SEC-04`), and SMS clock-skew (`SEC-06`) regression tests.

use axum::body::Body;
use axum::http::{Request, StatusCode, header};
use chakadola_ingestor::ais140::build_epb_frame;
use chakadola_ingestor::sms_codec::{self, SmsSos};
use chakadola_ingestor::{AppState, Config, build_router};
use http_body_util::BodyExt;
use serde_json::{Value, json};
use std::time::Duration;
use tokio::io::{AsyncBufReadExt, AsyncReadExt, AsyncWriteExt, BufReader};
use tokio::net::{TcpListener, TcpStream};
use tower::ServiceExt;

#[tokio::test]
async fn tcp_oversized_newline_free_frame_returns_error_and_closes_socket() {
    let state = AppState::new(Config::for_tests());
    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    tokio::spawn(chakadola_ingestor::tcp::serve(listener, state));

    let mut sock = TcpStream::connect(addr).await.unwrap();
    // Send 8 KiB without any '\n' delimiter; server must bound read at MAX_LINE + 2,
    // immediately emit AIS140_FRAME_TOO_LONG, and close the connection.
    let payload = vec![b'A'; 8192];
    let _ = sock.write_all(&payload).await;

    let mut reader = BufReader::new(sock);
    let mut line = String::new();
    let n = tokio::time::timeout(Duration::from_secs(3), reader.read_line(&mut line))
        .await
        .unwrap()
        .unwrap();
    assert!(n > 0);
    let reply: Value = serde_json::from_str(line.trim()).unwrap();
    assert_eq!(reply["error_code"], "AIS140_FRAME_TOO_LONG");

    let mut eof_probe = [0u8; 16];
    let rem = tokio::time::timeout(Duration::from_secs(3), reader.read(&mut eof_probe))
        .await
        .unwrap()
        .unwrap();
    assert_eq!(
        rem, 0,
        "socket must be closed immediately after oversized newline-free frame"
    );
}

#[tokio::test]
async fn tcp_valid_frame_after_oversized_newline_terminated_frame_succeeds() {
    let state = AppState::new(Config::for_tests());
    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    tokio::spawn(chakadola_ingestor::tcp::serve(listener, state));

    let mut sock = TcpStream::connect(addr).await.unwrap();
    let too_long_with_nl = format!("{}\n", "X".repeat(2400));
    let valid = build_epb_frame(
        "864209051128491",
        "OD05AW7721",
        20.2961,
        85.8245,
        68.4,
        19,
        "18122026",
        "145812",
    );
    sock.write_all(too_long_with_nl.as_bytes()).await.unwrap();
    sock.write_all(format!("{valid}\r\n").as_bytes())
        .await
        .unwrap();

    let mut lines = BufReader::new(sock).lines();
    let first: Value = serde_json::from_str(&lines.next_line().await.unwrap().unwrap()).unwrap();
    assert_eq!(first["error_code"], "AIS140_FRAME_TOO_LONG");

    let second: Value = serde_json::from_str(&lines.next_line().await.unwrap().unwrap()).unwrap();
    assert_eq!(second["alert_id"], 19);
    assert!(second["fused_incident_id"].is_string());
}

#[tokio::test]
async fn sms_skewed_unix_ts_clamped_and_extended_flags_accepted() {
    let state = AppState::new(Config::for_tests());
    let app = build_router(state);

    // 1. Trigger a real HTTPS PWA incident at (20.10000, 85.50000).
    let req1 = Request::builder()
        .method("POST")
        .uri("/api/v1/ingest/mobile-sos")
        .header(header::CONTENT_TYPE, "application/json")
        .body(Body::from(
            json!({
                "transport_channel": "HTTPS_PWA",
                "lat": 20.10000,
                "lon": 85.50000,
                "peak_g": 8.5,
                "tcn_crash_confidence": 0.91,
                "cancel_window_15s_elapsed": true
            })
            .to_string(),
        ))
        .unwrap();
    let resp1 = app.clone().oneshot(req1).await.unwrap();
    assert_eq!(resp1.status(), StatusCode::CREATED);
    let v1: Value =
        serde_json::from_slice(&resp1.into_body().collect().await.unwrap().to_bytes()).unwrap();
    let inc_id = v1["incident_id"].as_str().unwrap().to_string();

    // 2. Send a 2G CHK1 SMS with extended PWA flags (0x3B) and a wildly skewed unix_ts (+9 days).
    // Server must clamp skewed timestamp to server now_ms() and fuse into the active incident!
    let skewed_sms = sms_codec::encode(&SmsSos {
        lat: 20.10010,
        lon: 85.50010,
        peak_g: 9.2,
        tcn_pct: 88,
        flags: 0x3B,
        unix_ts: chrono::Utc::now().timestamp() + 800_000,
    });
    let req2 = Request::builder()
        .method("POST")
        .uri("/api/v1/ingest/mobile-sos")
        .header(header::CONTENT_TYPE, "application/json")
        .body(Body::from(json!({"sms_body": skewed_sms}).to_string()))
        .unwrap();
    let resp2 = app.oneshot(req2).await.unwrap();
    assert_eq!(resp2.status(), StatusCode::CREATED);
    let v2: Value =
        serde_json::from_slice(&resp2.into_body().collect().await.unwrap().to_bytes()).unwrap();
    assert_eq!(v2["decoded_from_sms"], true);
    assert_eq!(v2["deduplicated_existing"], true);
    assert_eq!(v2["incident_id"], inc_id);
    assert_eq!(v2["initial_atls_opus_prompt_id"], "ATLS_START_SCENE_SAFETY");
    assert!((v2["lat"].as_f64().unwrap() - 20.10010).abs() < 1e-4);
    assert!((v2["lon"].as_f64().unwrap() - 85.50010).abs() < 1e-4);

    // 3. Manual 2G SOS (FLAG_MANUAL_SOS = 0x20, without bit 0x01) also triggers API-03.
    let manual_sms = sms_codec::encode(&SmsSos {
        lat: 19.88000,
        lon: 85.36000,
        peak_g: 0.0,
        tcn_pct: 100,
        flags: 0x20,
        unix_ts: chrono::Utc::now().timestamp(),
    });
    let req3 = Request::builder()
        .method("POST")
        .uri("/api/v1/ingest/mobile-sos")
        .header(header::CONTENT_TYPE, "application/json")
        .body(Body::from(json!({"sms_body": manual_sms}).to_string()))
        .unwrap();
    let resp3 = build_router(AppState::new(Config::for_tests()))
        .oneshot(req3)
        .await
        .unwrap();
    assert_eq!(resp3.status(), StatusCode::CREATED);
    let v3: Value =
        serde_json::from_slice(&resp3.into_body().collect().await.unwrap().to_bytes()).unwrap();
    assert_eq!(v3["status"], "DETECTED");
    assert!(v3["incident_id"].is_string());
}
