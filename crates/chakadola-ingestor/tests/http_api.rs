#![allow(clippy::unwrap_used, clippy::expect_used)]
//! Endpoint integration tests via `tower::ServiceExt::oneshot`.

use axum::Router;
use axum::body::Body;
use axum::http::{Request, StatusCode, header};
use chakadola_ingestor::ais140::{build_epb_frame, seal_frame};
use chakadola_ingestor::sms_codec::{self, SmsSos};
use chakadola_ingestor::{AppState, Config, build_router};
use http_body_util::BodyExt;
use serde_json::{Value, json};
use tower::ServiceExt;

fn app() -> (Router, AppState) {
    let state = AppState::new(Config::for_tests());
    (build_router(state.clone()), state)
}

async fn call(
    app: &Router,
    method: &str,
    uri: &str,
    body: Option<Value>,
) -> (StatusCode, String, Value) {
    let mut req = Request::builder().method(method).uri(uri);
    let body = match body {
        Some(v) => {
            req = req.header(header::CONTENT_TYPE, "application/json");
            Body::from(v.to_string())
        }
        None => Body::empty(),
    };
    let resp = app.clone().oneshot(req.body(body).unwrap()).await.unwrap();
    let status = resp.status();
    let ct = resp
        .headers()
        .get(header::CONTENT_TYPE)
        .map(|v| v.to_str().unwrap().to_string())
        .unwrap_or_default();
    let bytes = resp.into_body().collect().await.unwrap().to_bytes();
    (
        status,
        ct,
        serde_json::from_slice(&bytes).unwrap_or(Value::Null),
    )
}

fn crash_frame(lat: f64, lon: f64, alert: u16) -> String {
    build_epb_frame(
        "864209051128491",
        "OD05AW7721",
        lat,
        lon,
        78.4,
        alert,
        "18122026",
        "145812",
    )
}

#[tokio::test]
async fn health_ok() {
    let (app, _) = app();
    let (s, _, v) = call(&app, "GET", "/health", None).await;
    assert_eq!(s, StatusCode::OK);
    assert_eq!(v["status"], "ok");
    assert_eq!(v["service"], "chakadola-ingestor");
}

#[tokio::test]
async fn ais140_crash_alert_creates_then_fuses_incident() {
    let (app, state) = app();
    let mut rx = state.bus.subscribe();
    let body = json!({"source_gateway": "ODISHA_STA_VLTD_TAP", "raw_ascii_frame": crash_frame(20.048112, 85.471204, 19)});
    let (s, _, v) = call(&app, "POST", "/api/v1/ingest/ais140", Some(body)).await;
    assert_eq!(s, StatusCode::ACCEPTED);
    assert_eq!(v["alert_id"], 19);
    assert_eq!(v["alert_label"], "COLLISION_TILT_ROLLOVER");
    assert_eq!(v["raw_frame_hash"].as_str().unwrap().len(), 64);
    let id = v["fused_incident_id"].as_str().unwrap().to_string();
    let first = rx.recv().await.unwrap();
    assert_eq!(first.event_type, "incident.detected");
    assert_eq!(rx.recv().await.unwrap().event_type, "ais140.packet");

    // SOS button 50 m away from the SAME IMEI fuses into the same incident without inflating quorum.
    let body2 =
        json!({"source_gateway": "TAP2", "raw_ascii_frame": crash_frame(20.048562, 85.471204, 10)});
    let (_, _, v2) = call(&app, "POST", "/api/v1/ingest/ais140", Some(body2)).await;
    assert_eq!(v2["fused_incident_id"].as_str().unwrap(), id);
    assert_eq!(v2["trigger_quorum_count"], 1);
    assert_eq!(rx.recv().await.unwrap().event_type, "incident.updated");
    let _ = rx.recv().await.unwrap(); // ais140.packet

    // Second distinct VLTD IMEI raises quorum to 2.
    let second_imei_frame = build_epb_frame(
        "864209059999999",
        "OD02BX4819",
        20.048400,
        85.471204,
        64.0,
        19,
        "18122026",
        "145815",
    );
    let (_, _, v3) = call(
        &app,
        "POST",
        "/api/v1/ingest/ais140",
        Some(json!({"source_gateway": "TAP2", "raw_ascii_frame": second_imei_frame})),
    )
    .await;
    assert_eq!(v3["fused_incident_id"].as_str().unwrap(), id);
    assert_eq!(v3["trigger_quorum_count"], 2);
}

#[tokio::test]
async fn ais140_non_crash_and_bad_frames() {
    let (app, _) = app();
    let (s, _, v) = call(
        &app,
        "POST",
        "/api/v1/ingest/ais140",
        Some(json!({"source_gateway": "T", "raw_ascii_frame": crash_frame(20.0, 85.0, 13)})),
    )
    .await;
    assert_eq!(s, StatusCode::ACCEPTED);
    assert!(v["fused_incident_id"].is_null());
    assert_eq!(v["alert_label"], "HARSH_BRAKING");

    let openapi_example = "$,EPB,ODSTA140,1.0,EMR,864209051128491,OD05AW7721,1,18122026,145812,20.048112,N,85.471204,E,78.4,19,404,73,4182,29110,1*5A";
    let (s, ct, v) = call(
        &app,
        "POST",
        "/api/v1/ingest/ais140",
        Some(json!({"source_gateway": "T", "raw_ascii_frame": openapi_example})),
    )
    .await;
    assert_eq!(s, StatusCode::BAD_REQUEST);
    assert_eq!(ct, "application/problem+json");
    assert_eq!(v["error_code"], "AIS140_CHECKSUM_MISMATCH");
    assert!(v["detail"].as_str().unwrap().contains("*67"));

    let (s, _, v) = call(
        &app,
        "POST",
        "/api/v1/ingest/ais140",
        Some(json!({"source_gateway": "T", "raw_ascii_frame": seal_frame("EPB,short")})),
    )
    .await;
    assert_eq!(s, StatusCode::BAD_REQUEST);
    assert_eq!(v["error_code"], "AIS140_PARSE_ERROR");

    let (s, ct, _) = call(
        &app,
        "POST",
        "/api/v1/ingest/ais140",
        Some(json!({"nope": 1})),
    )
    .await;
    assert_eq!(s, StatusCode::UNPROCESSABLE_ENTITY);
    assert_eq!(ct, "application/problem+json");
}

#[tokio::test]
async fn mobile_sos_json_and_sms_paths() {
    let (app, _) = app();
    let sos = json!({"transport_channel": "HTTPS_PWA", "lat": 19.85, "lon": 85.33, "peak_g": 9.1,
        "tcn_crash_confidence": 0.92, "cancel_window_15s_elapsed": true});
    let (s, _, v) = call(&app, "POST", "/api/v1/ingest/mobile-sos", Some(sos)).await;
    assert_eq!(s, StatusCode::CREATED);
    assert_eq!(v["status"], "DETECTED");
    assert_eq!(v["deduplicated_existing"], false);
    let id = v["incident_id"].as_str().unwrap().to_string();

    let ts = chrono::Utc::now().timestamp();
    let body = sms_codec::encode(&SmsSos {
        lat: 19.8503,
        lon: 85.3301,
        peak_g: 7.5,
        tcn_pct: 80,
        flags: 0b011,
        unix_ts: ts,
    });
    let (s, _, v) = call(
        &app,
        "POST",
        "/api/v1/ingest/mobile-sos",
        Some(json!({"sms_body": body})),
    )
    .await;
    assert_eq!(s, StatusCode::CREATED);
    assert_eq!(v["incident_id"].as_str().unwrap(), id);
    assert_eq!(v["deduplicated_existing"], true);
    assert_eq!(v["trigger_quorum_count"], 2);
    assert_eq!(v["decoded_from_sms"], true);

    let (_, _, v) = call(&app, "POST", "/api/v1/ingest/mobile-sos", Some(json!({"transport_channel": "HTTPS_PWA",
        "lat": 19.0, "lon": 85.0, "peak_g": 3.0, "tcn_crash_confidence": 0.9, "cancel_window_15s_elapsed": false}))).await;
    assert!(v["incident_id"].is_null());
    assert_eq!(v["status"], "NOT_TRIGGERED_CANCEL_WINDOW_OPEN");

    let (s, _, v) = call(
        &app,
        "POST",
        "/api/v1/ingest/mobile-sos",
        Some(json!({"sms_body": "CHK1|1|2|3|4|00|5|0000"})),
    )
    .await;
    assert_eq!(s, StatusCode::BAD_REQUEST);
    assert_eq!(v["error_code"], "CHK1_SMS_DECODE_ERROR");
    let (s, _, _) = call(&app, "POST", "/api/v1/ingest/mobile-sos", Some(json!({"transport_channel": "CARRIER_PIGEON",
        "lat": 19.0, "lon": 85.0, "peak_g": 3.0, "tcn_crash_confidence": 0.9, "cancel_window_15s_elapsed": true}))).await;
    assert_eq!(s, StatusCode::UNPROCESSABLE_ENTITY);

    // Null-Island (0,0) and bystander PII fields are rejected with 422.
    let (s_null, _, v_null) = call(
        &app,
        "POST",
        "/api/v1/ingest/mobile-sos",
        Some(json!({"transport_channel": "HTTPS_PWA", "lat": 0.0, "lon": 0.0, "peak_g": 9.0, "tcn_crash_confidence": 0.9, "cancel_window_15s_elapsed": true})),
    )
    .await;
    assert_eq!(s_null, StatusCode::UNPROCESSABLE_ENTITY);
    assert_eq!(v_null["error_code"], "NULL_ISLAND_COORDINATES");

    let (s_pii, _, v_pii) = call(
        &app,
        "POST",
        "/api/v1/ingest/mobile-sos",
        Some(json!({"transport_channel": "HTTPS_PWA", "lat": 19.9, "lon": 85.4, "peak_g": 9.0, "tcn_crash_confidence": 0.9, "cancel_window_15s_elapsed": true, "phone": "9876543210"})),
    )
    .await;
    assert_eq!(s_pii, StatusCode::UNPROCESSABLE_ENTITY);
    assert_eq!(v_pii["error_code"], "PII_FORBIDDEN");

    // Bystander CHK1 SMS (flags=0x09 = CANCEL_ELAPSED | BYSTANDER, tcn=0, peak_g=0) triggers DETECTED.
    let bystander_sms = sms_codec::encode(&SmsSos {
        lat: 19.91,
        lon: 85.46,
        peak_g: 0.0,
        tcn_pct: 0,
        flags: 0x09,
        unix_ts: ts,
    });
    let (s_by, _, v_by) = call(
        &app,
        "POST",
        "/api/v1/ingest/mobile-sos",
        Some(json!({"sms_body": bystander_sms})),
    )
    .await;
    assert_eq!(s_by, StatusCode::CREATED);
    assert_eq!(v_by["status"], "DETECTED");
    assert!(v_by["incident_id"].is_string());
}

#[tokio::test]
async fn internal_fuse_and_events() {
    let (app, state) = app();
    let mut rx = state.bus.subscribe();
    let (s, _, a) = call(
        &app,
        "POST",
        "/internal/incidents/fuse",
        Some(json!({"lat": 20.17, "lon": 85.6, "trigger_source": "RTSP_MOI"})),
    )
    .await;
    assert_eq!(s, StatusCode::OK);
    assert_eq!(a["fused"], false);
    let (_, _, b) = call(
        &app,
        "POST",
        "/internal/incidents/fuse",
        Some(json!({"lat": 20.1701, "lon": 85.6, "trigger_source": "SIMULATOR"})),
    )
    .await;
    assert_eq!(b["fused"], true);
    assert_eq!(b["incident_id"], a["incident_id"]);
    assert_eq!(b["trigger_quorum_count"], 2);

    let (s, _, v) = call(
        &app,
        "POST",
        "/internal/events",
        Some(
            json!({"type": "route.decided", "incident_id": a["incident_id"], "payload": {"x": 1}}),
        ),
    )
    .await;
    assert_eq!(s, StatusCode::ACCEPTED);
    assert!(v["event_id"].is_string() && v["ts_ms"].is_i64());
    let got = rx.recv().await.unwrap();
    assert_eq!(got.event_type, "route.decided");
    assert_eq!(got.payload["x"], 1);
    let (s, _, _) = call(
        &app,
        "POST",
        "/internal/events",
        Some(json!({"type": "Bad Type!"})),
    )
    .await;
    assert_eq!(s, StatusCode::UNPROCESSABLE_ENTITY);
}

#[tokio::test]
async fn sse_stream_delivers_envelopes() {
    let (app, state) = app();
    let resp = app
        .oneshot(
            Request::get("/api/v1/stream/events")
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::OK);
    assert_eq!(resp.headers()[header::CONTENT_TYPE], "text/event-stream");
    let mut body = resp.into_body();
    state
        .bus
        .publish("hospital.prealert", None, json!({"hfr_id": "IN0410000009"}));
    let frame = tokio::time::timeout(std::time::Duration::from_secs(2), body.frame())
        .await
        .unwrap()
        .unwrap()
        .unwrap();
    let text = String::from_utf8(frame.into_data().unwrap().to_vec()).unwrap();
    assert!(text.contains("event: hospital.prealert"), "{text}");
    let data_line = text.lines().find(|l| l.starts_with("data: ")).unwrap();
    let env: Value = serde_json::from_str(&data_line[6..]).unwrap();
    assert_eq!(env["type"], "hospital.prealert");
    assert!(env["event_id"].is_string() && env["ts_ms"].is_i64() && env["incident_id"].is_null());
}

#[tokio::test]
async fn raw_tcp_listener_round_trip() {
    use tokio::io::{AsyncBufReadExt, AsyncWriteExt, BufReader};
    let state = AppState::new(Config::for_tests());
    let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    tokio::spawn(chakadola_ingestor::tcp::serve(listener, state));
    let mut sock = tokio::net::TcpStream::connect(addr).await.unwrap();
    sock.write_all(format!("{}\r\nGARBAGE\n", crash_frame(20.3, 85.8, 19)).as_bytes())
        .await
        .unwrap();
    let mut lines = BufReader::new(sock).lines();
    let ok: Value = serde_json::from_str(&lines.next_line().await.unwrap().unwrap()).unwrap();
    assert_eq!(ok["alert_id"], 19);
    assert!(ok["fused_incident_id"].is_string());
    let err: Value = serde_json::from_str(&lines.next_line().await.unwrap().unwrap()).unwrap();
    assert!(err["error"].is_string());
}
