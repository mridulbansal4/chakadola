#![allow(clippy::unwrap_used, clippy::expect_used, dead_code)]
//! Shared helpers for router integration tests.

use axum::Router;
use axum::body::Body;
use axum::http::{Request, StatusCode, header};
use chakadola_crypto::NodeKey;
use chakadola_router::{AppState, Config, build_router, seed};
use http_body_util::BodyExt;
use serde_json::Value;
use tower::ServiceExt;

pub fn app() -> (Router, AppState) {
    let cfg = Config::for_tests();
    let seed = seed::load(&cfg.seed_path).expect("seed must load from repo data/seed");
    let state = AppState::new(cfg, &seed, NodeKey::from_seed([11; 32]));
    (build_router(state.clone()), state)
}

pub struct Resp {
    pub status: StatusCode,
    pub content_type: String,
    pub bytes: Vec<u8>,
}

impl Resp {
    pub fn json(&self) -> Value {
        serde_json::from_slice(&self.bytes).unwrap_or(Value::Null)
    }
}

pub async fn call(app: &Router, method: &str, uri: &str, body: Option<Value>) -> Resp {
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
    let content_type = resp
        .headers()
        .get(header::CONTENT_TYPE)
        .map(|v| v.to_str().unwrap().to_string())
        .unwrap_or_default();
    let bytes = resp
        .into_body()
        .collect()
        .await
        .unwrap()
        .to_bytes()
        .to_vec();
    Resp {
        status,
        content_type,
        bytes,
    }
}

pub fn assert_problem(r: &Resp, status: StatusCode, code: &str) {
    assert_eq!(
        r.status,
        status,
        "body: {}",
        String::from_utf8_lossy(&r.bytes)
    );
    assert_eq!(r.content_type, "application/problem+json");
    let v = r.json();
    assert_eq!(v["error_code"], code);
    assert_eq!(v["status"], status.as_u16());
    assert!(v["type"].is_string() && v["title"].is_string() && v["detail"].is_string());
}
