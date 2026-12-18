//! BSA 2023 Section 63(4)(c) electronic-evidence certificate (Part A + Part B) for an
//! incident's Merkle ledger, rendered with the in-crate PDF 1.4 writer.

use crate::ledger::{LeafRecord, Ledger};
use crate::node_key::NodeKey;
use crate::pdf::{Line, render};
use uuid::Uuid;

pub const NTP_NOTE: &str =
    "Clock source: samay1.nic.in (NIC Stratum-1 NTP; sync status reported by host)";

/// Inputs describing the producing system (Part A).
#[derive(Debug, Clone)]
pub struct DeviceInfo {
    pub device_id: String,
    pub software: String,
    pub ntp_sync_status: String,
}

/// Rendered certificate.
#[derive(Debug, Clone)]
pub struct Bsa63Certificate {
    pub pdf: Vec<u8>,
    pub root_hash: String,
    pub tree_size: usize,
    pub certificate_sig: String,
}

#[must_use]
pub fn certificate_message(
    incident_id: &Uuid,
    root: &str,
    tree_size: usize,
    generated_at: &str,
) -> String {
    format!("CHAKADOLA-BSA63-v1|{incident_id}|{tree_size}|{root}|{generated_at}")
}

fn leaf_lines(leaves: &[LeafRecord], verified: &[bool]) -> Vec<Line> {
    let mut out = Vec::with_capacity(leaves.len() * 4);
    for (leaf, ok) in leaves
        .iter()
        .zip(verified.iter().chain(std::iter::repeat(&false)))
    {
        out.push(Line::new(
            format!(
                "Leaf #{} | {} | {} | inclusion proof: {}",
                leaf.leaf_index,
                leaf.event_type,
                leaf.created_at_utc,
                if *ok { "VERIFIED" } else { "NOT VERIFIED" }
            ),
            9.0,
            true,
        ));
        out.push(Line::new(
            format!("  payload SHA-256: {}", leaf.payload_sha256),
            8.0,
            false,
        ));
        out.push(Line::new(
            format!("  new root: {}", leaf.new_root_hash),
            8.0,
            false,
        ));
        out.push(Line::new(
            format!("  node Ed25519 sig: {}", leaf.ed25519_node_sig),
            8.0,
            false,
        ));
    }
    out
}

/// Build the certificate; `None` if the incident has no ledger entries.
#[must_use]
pub fn build(
    ledger: &Ledger,
    node: &NodeKey,
    incident_id: &Uuid,
    device: &DeviceInfo,
    generated_at: &str,
) -> Option<Bsa63Certificate> {
    let leaves = ledger.leaves(incident_id);
    if leaves.is_empty() {
        return None;
    }
    let root = ledger.root_hex(incident_id)?;
    let size = leaves.len();
    let verified: Vec<bool> = ledger
        .proofs(incident_id)
        .iter()
        .map(|p| p.verified)
        .collect();
    let sig = node.sign_hex(certificate_message(incident_id, &root, size, generated_at).as_bytes());
    let h = |t: &str| Line::new(t, 12.0, true);
    let p = |t: String| Line::new(t, 9.5, false);
    let mut lines = vec![
        Line::new(
            "CERTIFICATE UNDER SECTION 63(4)(c), BHARATIYA SAKSHYA ADHINIYAM, 2023",
            13.0,
            true,
        ),
        p(
            "Electronic record: CHAKADOLA incident evidence ledger (RFC 6962 SHA-256 Merkle tree)"
                .into(),
        ),
        p(format!("Incident ID: {incident_id}")),
        p(format!("Generated at (UTC): {generated_at}")),
        p(String::new()),
        h("PART A - To be filled by the party (system / device details)"),
        p(format!("Device / node identifier: {}", device.device_id)),
        p(format!("Producing software: {}", device.software)),
        p(
            "Hash algorithm: SHA-256 (FIPS 180-4); tree: RFC 6962 (leaf 0x00, node 0x01 prefixes)"
                .into(),
        ),
        p("Signature algorithm: Ed25519 (RFC 8032) node key".into()),
        p(format!("Node Ed25519 public key: {}", node.pubkey_hex())),
        p(NTP_NOTE.into()),
        p(format!("NTP sync status: {}", device.ntp_sync_status)),
        p("The record was produced by the above computer system in the ordinary course of".into()),
        p("activity; the system was operating properly during the period of production.".into()),
        p(String::new()),
        h("PART B - To be filled by the expert (hash report)"),
        p(format!("Merkle tree size: {size} leaves")),
        p(format!("Current Merkle root (SHA-256): {root}")),
        p(format!(
            "Certificate Ed25519 signature over '{}':",
            certificate_message(incident_id, "<root>", size, generated_at)
        )),
        Line::new(sig.clone(), 8.0, false),
        p(String::new()),
        h("Leaf register"),
    ];
    lines.extend(leaf_lines(&leaves, &verified));
    lines.push(p(String::new()));
    lines.push(p(
        "Verification: recompute each leaf hash and audit path with RFC 6962 and compare".into(),
    ));
    lines.push(p(
        "against the root above; verify signatures with the node public key.".into(),
    ));
    if node.is_dev_default() {
        lines.push(Line::new(
            "WARNING: signed with the all-zero DEV seed - demo only, not admissible.",
            9.5,
            true,
        ));
    }
    let pdf = render(&format!("BSA 63 certificate {incident_id}"), &lines);
    Some(Bsa63Certificate {
        pdf,
        root_hash: root,
        tree_size: size,
        certificate_sig: sig,
    })
}
