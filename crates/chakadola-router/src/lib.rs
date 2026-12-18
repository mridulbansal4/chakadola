//! # chakadola-router
//!
//! M-08 capacitated survival-probability router with the 8-minute airway pit-stop rule,
//! Rakshak R*-tree, ATCS corridor leases, UHI blood discovery, hospital TPL state and the
//! `chakadola-crypto` endpoints (Rah-Veer PoA, RFC 6962 Merkle, BSA 63 PDF) on :8082.

pub mod config;
pub mod corridor;
pub mod error;
pub mod eta;
pub mod events;
pub mod geo;
pub mod rakshak;
pub mod routes;
pub mod seed;
pub mod solver;
pub mod state;
pub mod world;

pub use config::Config;
pub use routes::build_router;
pub use state::AppState;
