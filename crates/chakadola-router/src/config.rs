//! Env configuration with zero-config defaults.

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
}

impl Config {
    #[must_use]
    pub fn from_env() -> Self {
        let env = |k: &str| std::env::var(k).ok().filter(|v| !v.trim().is_empty());
        let bind = env("CHAKADOLA_ROUTER_CRYPTO_BIND").unwrap_or_else(|| "0.0.0.0:8082".into());
        let port = bind.rsplit(':').next().unwrap_or("8082").to_string();
        Self {
            seed_path: env("SEED_PATH").unwrap_or_else(|| "data/seed/odisha_nh16.json".into()),
            osrm_url: env("OSRM_ROUTING_URL"),
            ingestor_url: Some(
                env("INGESTOR_URL").unwrap_or_else(|| "http://localhost:8081".into()),
            ),
            rakshak_pwa_url: env("NEXT_PUBLIC_RAKSHAK_PWA_URL")
                .unwrap_or_else(|| "http://localhost:3001".into()),
            public_url: env("ROUTER_PUBLIC_URL")
                .or_else(|| env("ROUTER_URL"))
                .unwrap_or_else(|| format!("http://localhost:{port}")),
            device_id: env("CHAKADOLA_DEVICE_ID")
                .unwrap_or_else(|| "CHAKADOLA-NH16-KHORDHA-NODE-01".into()),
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
        }
    }
}
