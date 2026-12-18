//! # chakadola-ingestor
//!
//! AIS-140 `$EPB`/`$PVT` ingestion (HTTP API-02 + raw TCP :9140), mobile SOS (API-03, incl.
//! `CHK1` SMS codec), spatio-temporal incident fusion (150 m / 30 s) and the API-18 SSE bus.

pub mod ais140;
pub mod bus;
pub mod error;
pub mod fusion;
pub mod geo;
pub mod notify;
pub mod routes;
pub mod service;
pub mod sms_codec;
pub mod state;
pub mod tcp;

pub use routes::build_router;
pub use state::{AppState, Config};
