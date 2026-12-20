//! Shared in-memory state (seeded from `SEED_PATH`).

use crate::config::Config;
use crate::corridor::Lease;
use crate::eta::OsrmClient;
use crate::events::Emitter;
use crate::rakshak::RakshakIndex;
use crate::seed::Seed;
use crate::world::World;
use chakadola_crypto::rah_veer::PoaToken;
use chakadola_crypto::{Ledger, NodeKey};
use std::collections::HashMap;
use std::sync::{Arc, Mutex, RwLock};
use uuid::Uuid;

#[derive(Debug, Clone)]
pub struct AppState {
    pub cfg: Arc<Config>,
    pub world: Arc<RwLock<World>>,
    pub rakshaks: Arc<RakshakIndex>,
    pub ledger: Arc<Mutex<Ledger>>,
    pub node: Arc<NodeKey>,
    pub tokens: Arc<Mutex<HashMap<Uuid, PoaToken>>>,
    pub leases: Arc<Mutex<Vec<Lease>>>,
    /// Latest routing decision JSON per incident (used for pre-alert MIST briefs).
    pub decisions: Arc<Mutex<HashMap<Uuid, serde_json::Value>>>,
    pub emitter: Emitter,
    pub osrm: Option<OsrmClient>,
}

impl AppState {
    #[must_use]
    pub fn new(cfg: Config, seed: &Seed, node: NodeKey) -> Self {
        let osrm = cfg.osrm_url.as_deref().and_then(OsrmClient::new);
        Self {
            emitter: Emitter::with_token(cfg.ingestor_url.clone(), cfg.internal_token.clone()),
            world: Arc::new(RwLock::new(World::from_seed(seed, chrono::Utc::now()))),
            rakshaks: Arc::new(RakshakIndex::new(seed.rakshaks.clone())),
            ledger: Arc::new(Mutex::new(Ledger::new())),
            node: Arc::new(node),
            tokens: Arc::new(Mutex::new(HashMap::new())),
            leases: Arc::new(Mutex::new(Vec::new())),
            decisions: Arc::new(Mutex::new(HashMap::new())),
            osrm,
            cfg: Arc::new(cfg),
        }
    }
}

/// Lock helpers mapping poisoning to a typed error.
#[macro_export]
macro_rules! mlock {
    ($m:expr) => {
        $m.lock()
            .map_err(|_| $crate::error::AppError::Internal("state lock poisoned".into()))
    };
}
#[macro_export]
macro_rules! rlock {
    ($m:expr) => {
        $m.read()
            .map_err(|_| $crate::error::AppError::Internal("state lock poisoned".into()))
    };
}
#[macro_export]
macro_rules! wlock {
    ($m:expr) => {
        $m.write()
            .map_err(|_| $crate::error::AppError::Internal("state lock poisoned".into()))
    };
}
