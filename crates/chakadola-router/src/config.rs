//! Env configuration with zero-config defaults.

use std::collections::HashMap;

#[derive(Debug, Clone)]
pub struct Config {
    pub bind: String,
    pub seed_path: String,
    /// `OSRM_ROUTING_URL` (optional; 300 ms timeout, haversine fallback).
    pub osrm_url: Option<String>,
    /// `INGESTOR_URL` for best-effort `/internal/events` (None disables).
    pub ingestor_url: Option<String>,
    pub rakshak_pwa_url: String,
    /// Base URL used to build absolute links (e.g. BSA 63 PDF).
    pub public_url: String,
    pub device_id: String,
    pub dpi_adapter_mode: String,
    /// Optional registered 108 EMT unit Ed25519 verifying keys (`CHAKADOLA_EMT_PUBKEYS_JSON`).
    pub emt_pubkeys: HashMap<String, String>,
    pub internal_token: Option<String>,
    pub ntp_sync_status: Option<String>,
}

impl Config {
    #[must_use]
    pub fn from_env() -> Self {
        let env = |k: &str| std::env::var(k).ok().filter(|v| !v.trim().is_empty());
        let bind = env("CHAKADOLA_ROUTER_CRYPTO_BIND").unwrap_or_else(|| "0.0.0.0:8082".into());
        let port = bind.rsplit(':').next().unwrap_or("8082").to_string();
        let emt_pubkeys = env("CHAKADOLA_EMT_PUBKEYS_JSON")
            .and_then(|raw| serde_json::from_str::<HashMap<String, String>>(&raw).ok())
            .unwrap_or_default();
        Self {
            seed_path: env("SEED_PATH").unwrap_or_else(|| "data/seed/odisha_nh16.json".into()),
            osrm_url: env("OSRM_ROUTING_URL"),
            ingestor_url: Some(
                env("INGESTOR_URL").unwrap_or_else(|| "http://127.0.0.1:8081".into()),
            ),
            rakshak_pwa_url: env("NEXT_PUBLIC_RAKSHAK_PWA_URL")
                .unwrap_or_else(|| "http://localhost:3001".into()),
            public_url: env("ROUTER_PUBLIC_URL")
                .or_else(|| env("ROUTER_URL"))
                .unwrap_or_else(|| format!("http://localhost:{port}")),
            device_id: env("CHAKADOLA_DEVICE_ID")
                .unwrap_or_else(|| "CHAKADOLA-NH16-KHORDHA-NODE-01".into()),
            dpi_adapter_mode: env("DPI_ADAPTER_MODE")
                .map(|m| m.trim().to_string())
                .unwrap_or_else(|| "sandbox_local".into()),
            emt_pubkeys,
            internal_token: env("CHAKADOLA_INTERNAL_TOKEN").map(|v| v.trim().to_string()),
            ntp_sync_status: env("CHAKADOLA_NTP_SYNC_STATUS").map(|v| v.trim().to_string()),
            bind,
        }
    }

    /// Tests: no outbound calls.
    #[must_use]
    pub fn for_tests() -> Self {
        Self {
            bind: "127.0.0.1:0".into(),
            seed_path: "data/seed/odisha_nh16.json".into(),
            osrm_url: None,
            ingestor_url: None,
            rakshak_pwa_url: "http://localhost:3001".into(),
            public_url: "http://localhost:8082".into(),
            device_id: "CHAKADOLA-TEST-NODE".into(),
            dpi_adapter_mode: "sandbox_local".into(),
            emt_pubkeys: HashMap::new(),
            internal_token: None,
            ntp_sync_status: None,
        }
    }

    #[must_use]
    pub fn is_sandbox_local(&self) -> bool {
        let env_mode = std::env::var("DPI_ADAPTER_MODE")
            .ok()
            .map(|v| v.trim().to_string())
            .filter(|v| !v.is_empty());
        match env_mode {
            Some(m) if m != "sandbox_local" => false,
            _ => self.dpi_adapter_mode == "sandbox_local",
        }
    }
}
