//! Per-incident append-only evidence ledger (E-12 `MerkleAuditLeaf`).
//!
//! Leaf data (hashed with the RFC 6962 0x00 prefix) = the 32 raw bytes of `payload_sha256`
//! (shared cross-service convention). `new_root_hash` of leaf *i* = MTH over leaves `0..=i`.
//!
//! Node signature message (Ed25519 over UTF-8):
//! `CHAKADOLA-MERKLE-v1|{incident_id}|{leaf_index}|{payload_sha256}|{new_root_hash}`

use crate::event_type::LedgerEventType;
use crate::merkle::{Hash, MerkleTree, sha256, verify_consistency, verify_inclusion};
use crate::node_key::{NodeKey, verify_hex};
use chrono::{DateTime, SecondsFormat, Utc};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use uuid::Uuid;

/// One appended leaf — field names match openapi `MerkleAuditLeaf`.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct LeafRecord {
    pub leaf_index: u64,
    pub incident_id: Uuid,
    pub event_type: LedgerEventType,
    pub payload_sha256: String,
    pub prev_root_hash: String,
    pub new_root_hash: String,
    pub ed25519_node_sig: String,
    pub leaf_hash: String,
    pub bsa_sec63_cert_uri: Option<String>,
    pub created_at_utc: String,
}

/// Inclusion proof for one leaf against the current tree head.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct InclusionProof {
    pub leaf_index: u64,
    pub tree_size: u64,
    pub leaf_hash: String,
    pub audit_path: Vec<String>,
    pub root_hash: String,
    pub verified: bool,
}

/// RFC 6962 / RFC 9162 consistency proof between two tree sizes of an incident ledger.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct ConsistencyProof {
    pub from_tree_size: u64,
    pub to_tree_size: u64,
    pub from_root_hash: String,
    pub to_root_hash: String,
    pub consistency_path: Vec<String>,
    pub verified: bool,
}

#[derive(Debug, Default, Clone)]
struct IncidentLedger {
    tree: MerkleTree,
    leaves: Vec<LeafRecord>,
}

/// Canonical payload hash: SHA-256 of the compact serde_json encoding
/// (serde_json without `preserve_order` emits object keys sorted).
#[must_use]
pub fn payload_sha256(payload: &serde_json::Value) -> String {
    hex::encode(sha256(payload.to_string().as_bytes()))
}

/// Leaf data = raw 32 bytes of the hex payload digest.
#[must_use]
pub fn leaf_data(payload_sha256_hex: &str) -> Vec<u8> {
    hex::decode(payload_sha256_hex).unwrap_or_default()
}

#[must_use]
pub fn node_sig_message(
    incident_id: &Uuid,
    leaf_index: u64,
    payload_sha256: &str,
    new_root_hash: &str,
) -> String {
    format!("CHAKADOLA-MERKLE-v1|{incident_id}|{leaf_index}|{payload_sha256}|{new_root_hash}")
}

/// In-memory ledger keyed by incident.
#[derive(Debug, Default, Clone)]
pub struct Ledger {
    incidents: BTreeMap<Uuid, IncidentLedger>,
}

impl Ledger {
    #[must_use]
    pub fn new() -> Self {
        Self::default()
    }

    /// Append an event; signs the new root with the node key.
    pub fn append(
        &mut self,
        node: &NodeKey,
        incident_id: Uuid,
        event_type: LedgerEventType,
        payload: &serde_json::Value,
        now: DateTime<Utc>,
    ) -> LeafRecord {
        let inc = self.incidents.entry(incident_id).or_default();
        let prev_root = hex::encode(inc.tree.root());
        let leaf_index = inc.tree.len() as u64;
        let p_hash = payload_sha256(payload);
        let created = now.to_rfc3339_opts(SecondsFormat::Millis, true);
        inc.tree.push_data(&leaf_data(&p_hash));
        let leaf_hash = inc
            .tree
            .leaf(inc.tree.len() - 1)
            .map(hex::encode)
            .unwrap_or_default();
        let new_root = hex::encode(inc.tree.root());
        let sig = node
            .sign_hex(node_sig_message(&incident_id, leaf_index, &p_hash, &new_root).as_bytes());
        let rec = LeafRecord {
            leaf_index,
            incident_id,
            event_type,
            payload_sha256: p_hash,
            prev_root_hash: prev_root,
            new_root_hash: new_root,
            ed25519_node_sig: sig,
            leaf_hash,
            bsa_sec63_cert_uri: None,
            created_at_utc: created,
        };
        inc.leaves.push(rec.clone());
        rec
    }

    /// Rehydrate a persisted leaf from its pre-computed `payload_sha256` hex digest without
    /// double-hashing, preserving exact `new_root_hash` and `created_at_utc` across restarts.
    pub fn append_prehashed(
        &mut self,
        node: &NodeKey,
        incident_id: Uuid,
        event_type: LedgerEventType,
        payload_sha256_hex: &str,
        created_at_utc: String,
        existing_sig: Option<&str>,
    ) -> Result<LeafRecord, String> {
        let p_hash = payload_sha256_hex.trim().to_lowercase();
        let raw = hex::decode(&p_hash)
            .map_err(|e| format!("payload_sha256 must be valid 64-char hex: {e}"))?;
        if raw.len() != 32 {
            return Err("payload_sha256 must decode to 32 bytes (64 hex chars)".into());
        }
        let created = if chrono::DateTime::parse_from_rfc3339(created_at_utc.trim()).is_ok() {
            created_at_utc.trim().to_string()
        } else {
            Utc::now().to_rfc3339_opts(SecondsFormat::Millis, true)
        };
        let mut next_tree = self
            .incidents
            .get(&incident_id)
            .map(|i| i.tree.clone())
            .unwrap_or_default();
        let prev_root = hex::encode(next_tree.root());
        let leaf_index = next_tree.len() as u64;
        next_tree.push_data(&raw);
        let leaf_hash = next_tree
            .leaf(next_tree.len() - 1)
            .map(hex::encode)
            .unwrap_or_default();
        let new_root = hex::encode(next_tree.root());
        let msg = node_sig_message(&incident_id, leaf_index, &p_hash, &new_root);
        let sig = match existing_sig.map(str::trim).filter(|s| !s.is_empty()) {
            Some(s) => {
                if !verify_hex(&node.pubkey_hex(), msg.as_bytes(), s) {
                    return Err(
                        "existing_sig failed Ed25519 verification against node pubkey".into(),
                    );
                }
                s.to_lowercase()
            }
            None => node.sign_hex(msg.as_bytes()),
        };
        let inc = self.incidents.entry(incident_id).or_default();
        inc.tree = next_tree;
        let rec = LeafRecord {
            leaf_index,
            incident_id,
            event_type,
            payload_sha256: p_hash,
            prev_root_hash: prev_root,
            new_root_hash: new_root,
            ed25519_node_sig: sig,
            leaf_hash,
            bsa_sec63_cert_uri: None,
            created_at_utc: created,
        };
        inc.leaves.push(rec.clone());
        Ok(rec)
    }

    #[must_use]
    pub fn leaves(&self, incident_id: &Uuid) -> Vec<LeafRecord> {
        self.incidents
            .get(incident_id)
            .map(|i| i.leaves.clone())
            .unwrap_or_default()
    }

    #[must_use]
    pub fn all_leaves(&self) -> Vec<LeafRecord> {
        self.incidents
            .values()
            .flat_map(|i| i.leaves.iter().cloned())
            .collect()
    }

    #[must_use]
    pub fn root_hex(&self, incident_id: &Uuid) -> Option<String> {
        self.incidents
            .get(incident_id)
            .map(|i| hex::encode(i.tree.root()))
    }

    #[must_use]
    pub fn tree_size(&self, incident_id: &Uuid) -> usize {
        self.incidents.get(incident_id).map_or(0, |i| i.tree.len())
    }

    /// Inclusion proof for every leaf of the incident against the current head.
    #[must_use]
    pub fn proofs(&self, incident_id: &Uuid) -> Vec<InclusionProof> {
        let Some(inc) = self.incidents.get(incident_id) else {
            return Vec::new();
        };
        let size = inc.tree.len();
        let root = inc.tree.root();
        (0..size)
            .filter_map(|i| {
                let leaf = inc.tree.leaf(i)?;
                let path = inc.tree.inclusion_proof(i, size)?;
                Some(InclusionProof {
                    leaf_index: i as u64,
                    tree_size: size as u64,
                    leaf_hash: hex::encode(leaf),
                    verified: verify_inclusion(&leaf, i, size, &path, &root),
                    audit_path: path.iter().map(hex::encode).collect(),
                    root_hash: hex::encode(root),
                })
            })
            .collect()
    }

    /// Consistency proof from `first_size` leaves to `second_size` leaves for `incident_id`.
    #[must_use]
    pub fn consistency_proof(
        &self,
        incident_id: &Uuid,
        first_size: usize,
        second_size: usize,
    ) -> Option<ConsistencyProof> {
        let inc = self.incidents.get(incident_id)?;
        let path = inc.tree.consistency_proof(first_size, second_size)?;
        let r1 = inc.tree.root_at(first_size);
        let r2 = inc.tree.root_at(second_size);
        Some(ConsistencyProof {
            from_tree_size: first_size as u64,
            to_tree_size: second_size as u64,
            from_root_hash: hex::encode(r1),
            to_root_hash: hex::encode(r2),
            verified: verify_consistency(first_size, second_size, &r1, &r2, &path),
            consistency_path: path.iter().map(hex::encode).collect(),
        })
    }
}

/// Verify a hex-encoded inclusion proof (for clients / tests).
#[must_use]
pub fn verify_hex_proof(p: &InclusionProof) -> bool {
    let parse = |s: &str| -> Option<Hash> { hex::decode(s).ok()?.try_into().ok() };
    let (Some(leaf), Some(root)) = (parse(&p.leaf_hash), parse(&p.root_hash)) else {
        return false;
    };
    let path: Option<Vec<Hash>> = p.audit_path.iter().map(|s| parse(s)).collect();
    path.is_some_and(|path| {
        verify_inclusion(
            &leaf,
            p.leaf_index as usize,
            p.tree_size as usize,
            &path,
            &root,
        )
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn append_chains_roots_and_signs() {
        let node = NodeKey::from_seed([7u8; 32]);
        let mut l = Ledger::new();
        let id = Uuid::new_v4();
        let a = l.append(
            &node,
            id,
            LedgerEventType::T0CrashDetected,
            &serde_json::json!({"x":1}),
            Utc::now(),
        );
        let b = l.append(
            &node,
            id,
            LedgerEventType::T1RakshakArrived,
            &serde_json::json!({"y":2}),
            Utc::now(),
        );
        assert_eq!(a.leaf_index, 0);
        assert_eq!(b.leaf_index, 1);
        assert_eq!(b.prev_root_hash, a.new_root_hash);
        assert_eq!(a.prev_root_hash, hex::encode(sha256(b"")));
        // Cross-service convention: leaf = SHA256(0x00 || raw payload digest bytes).
        let raw = hex::decode(&a.payload_sha256).unwrap();
        assert_eq!(a.leaf_hash, hex::encode(crate::merkle::leaf_hash(&raw)));
        assert_eq!(a.new_root_hash, a.leaf_hash);
        let msg = node_sig_message(&id, 1, &b.payload_sha256, &b.new_root_hash);
        assert!(verify_hex(
            &node.pubkey_hex(),
            msg.as_bytes(),
            &b.ed25519_node_sig
        ));
        let proofs = l.proofs(&id);
        assert_eq!(proofs.len(), 2);
        assert!(proofs.iter().all(|p| p.verified && verify_hex_proof(p)));
    }

    #[test]
    fn tampered_proof_rejected() {
        let node = NodeKey::from_seed([1u8; 32]);
        let mut l = Ledger::new();
        let id = Uuid::new_v4();
        for i in 0..5 {
            l.append(
                &node,
                id,
                LedgerEventType::T2AmbulanceDispatched,
                &serde_json::json!({ "i": i }),
                Utc::now(),
            );
        }
        let mut p = l.proofs(&id)[3].clone();
        let mut bytes = hex::decode(&p.leaf_hash).unwrap();
        bytes[0] ^= 1;
        p.leaf_hash = hex::encode(bytes);
        assert!(!verify_hex_proof(&p));
    }

    #[test]
    fn append_prehashed_restores_exact_roots_and_consistency() {
        let node = NodeKey::from_seed([9u8; 32]);
        let mut orig = Ledger::new();
        let id = Uuid::new_v4();
        let t0 = orig.append(
            &node,
            id,
            LedgerEventType::T0CrashDetected,
            &serde_json::json!({"lat": 19.904}),
            Utc::now(),
        );
        let t1 = orig.append(
            &node,
            id,
            LedgerEventType::T2AmbulanceDispatched,
            &serde_json::json!({"unit": "OD-108-ALS-001"}),
            Utc::now(),
        );
        let mut rehydrated = Ledger::new();
        for leaf in [&t0, &t1] {
            let got = rehydrated
                .append_prehashed(
                    &node,
                    id,
                    leaf.event_type,
                    &leaf.payload_sha256,
                    leaf.created_at_utc.clone(),
                    Some(&leaf.ed25519_node_sig),
                )
                .unwrap();
            assert_eq!(got, *leaf);
        }
        assert_eq!(rehydrated.root_hex(&id), orig.root_hex(&id));
        let cp = rehydrated.consistency_proof(&id, 1, 2).unwrap();
        assert!(cp.verified);

        let tampered_sig = "00".repeat(64);
        assert!(
            rehydrated
                .append_prehashed(
                    &node,
                    id,
                    LedgerEventType::T3ErSoftlockAdmitted,
                    &t0.payload_sha256,
                    t0.created_at_utc.clone(),
                    Some(&tampered_sig),
                )
                .is_err()
        );
        assert_eq!(rehydrated.tree_size(&id), 2);
    }
}
