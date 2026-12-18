//! Shared application state and env configuration.

use crate::bus::EventBus;
use crate::fusion::FusionIndex;
use crate::notify::Notifier;
use std::sync::atomic::AtomicU64;
use std::sync::{Arc, Mutex};

#[derive(Debug, Clone)]
pub struct Config {
    pub http_bind: String,
    pub tcp_port: u16,
    /// Reject frames whose XOR checksum mismatches (default true).
    pub checksum_strict: bool,
    pub orchestrator_url: Option<String>,
}

impl Config {
    /// Read env with documented defaults (works with zero configuration).
    #[must_use]
    pub fn from_env() -> Self {
        let env = |k: &str| std::env::var(k).ok().filter(|v| !v.trim().is_empty());
        Self {
            http_bind: env("CHAKADOLA_INGESTOR_BIND").unwrap_or_else(|| "0.0.0.0:8081".into()),
            tcp_port: env("CHAKADOLA_INGESTOR_AIS140_TCP_PORT")
                .and_then(|p| p.parse().ok())
                .unwrap_or(9140),
            checksum_strict: env("CHAKADOLA_AIS140_CHECKSUM_MODE")
                .is_none_or(|m| !m.eq_ignore_ascii_case("lenient")),
            orchestrator_url: Some(
                env("ORCHESTRATOR_URL")
                    .or_else(|| env("NEXT_PUBLIC_ORCHESTRATOR_API_URL"))
                    .unwrap_or_else(|| "http://localhost:8080".into()),
            ),
        }
    }

    /// Test configuration: strict checksum, no outbound calls.
    #[must_use]
    pub fn for_tests() -> Self {
        Self {
            http_bind: "127.0.0.1:0".into(),
            tcp_port: 0,
            checksum_strict: true,
            orchestrator_url: None,
        }
    }
}

#[derive(Debug, Clone)]
pub struct AppState {
    pub config: Arc<Config>,
    pub bus: EventBus,
    pub fusion: Arc<Mutex<FusionIndex>>,
    pub notifier: Notifier,
    pub packet_seq: Arc<AtomicU64>,
}

impl AppState {
    #[must_use]
    pub fn new(config: Config) -> Self {
        let notifier = Notifier::new(config.orchestrator_url.clone());
        Self {
            config: Arc::new(config),
            bus: EventBus::new(),
            fusion: Arc::new(Mutex::new(FusionIndex::new())),
            notifier,
            packet_seq: Arc::new(AtomicU64::new(1)),
        }
    }
}
