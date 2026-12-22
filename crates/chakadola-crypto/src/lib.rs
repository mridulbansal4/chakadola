//! # chakadola-crypto
//!
//! * [`merkle`] - RFC 6962 SHA-256 Merkle tree, inclusion proofs + verification.
//! * [`ledger`] - per-incident append-only evidence ledger (E-12) signed by the node key.
//! * [`node_key`] - Ed25519 node identity from `CHAKADOLA_NODE_ED25519_SEED_HEX`.
//! * [`rah_veer`] - Zero-PII Good Samaritan Proof-of-Assistance (E-10, API-12/13).
//! * [`pii`] - rejects name/phone/address-like fields.
//! * [`geohash`] - base32 geohash encode/decode.
//! * [`pdf`] / [`bsa63`] - hand-written PDF 1.4 BSA 2023 Section 63(4)(c) certificate.

pub mod bsa63;
pub mod event_type;
pub mod geohash;
pub mod ledger;
pub mod merkle;
pub mod node_key;
pub mod pdf;
pub mod pii;
pub mod rah_veer;

pub use event_type::LedgerEventType;
pub use ledger::{ConsistencyProof, InclusionProof, LeafRecord, Ledger};
pub use node_key::NodeKey;
