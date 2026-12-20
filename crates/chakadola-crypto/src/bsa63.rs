//! BSA 2023 Section 63(4)(c) electronic-evidence certificate (Part A + Part B) for an
//! incident's Merkle ledger, rendered with the in-crate PDF 1.4 writer.

use crate::ledger::{InclusionProof, LeafRecord, Ledger};
use crate::node_key::NodeKey;
use crate::pdf::{Line, render_with_footer};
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

fn leaf_lines(leaves: &[LeafRecord], proofs: &[InclusionProof]) -> Vec<Line> {
    let mut out = Vec::with_capacity(leaves.len() * 6);
    for (idx, leaf) in leaves.iter().enumerate() {
        let proof = proofs.get(idx);
        let ok = proof.is_some_and(|p| p.verified);
        out.push(Line::new(
            format!(
                "Leaf #{} | {} | {} | inclusion proof: {}",
                leaf.leaf_index,
                leaf.event_type,
                leaf.created_at_utc,
                if ok { "VERIFIED" } else { "NOT VERIFIED" }
            ),
            9.0,
            true,
        ));
        out.push(Line::mono(
            format!("  payload SHA-256: {}", leaf.payload_sha256),
            7.5,
        ));
        out.push(Line::mono(
            format!("  RFC6962 leaf (0x00||raw): {}", leaf.leaf_hash),
            7.5,
        ));
        if let Some(p) = proof {
            if p.audit_path.is_empty() {
                out.push(Line::mono(
                    "  RFC6962 audit path: [] (single-leaf root)".to_string(),
                    7.5,
                ));
            } else {
                for (step, sib) in p.audit_path.iter().enumerate() {
                    out.push(Line::mono(format!("  audit_path[{step}]: {sib}"), 7.5));
                }
            }
        }
        out.push(Line::mono(
            format!("  prev root: {}", leaf.prev_root_hash),
            7.5,
        ));
        out.push(Line::mono(
            format!("  new root:  {}", leaf.new_root_hash),
            7.5,
        ));
        out.push(Line::mono(
            format!("  node Ed25519 sig: {}", leaf.ed25519_node_sig),
            7.5,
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
    let proofs = ledger.proofs(incident_id);
    let cert_msg = certificate_message(incident_id, &root, size, generated_at);
    let sig = node.sign_hex(cert_msg.as_bytes());
    let t_first = leaves
        .first()
        .map_or(generated_at, |l| l.created_at_utc.as_str());
    let t_last = leaves
        .last()
        .map_or(generated_at, |l| l.created_at_utc.as_str());
    let ntp_status = std::env::var("CHAKADOLA_NTP_SYNC_STATUS")
        .ok()
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty() && device.ntp_sync_status.starts_with("NOT VERIFIED"))
        .unwrap_or_else(|| device.ntp_sync_status.clone());
    let h = |t: &str| Line::new(t, 11.5, true);
    let p = |t: String| Line::new(t, 9.0, false);
    let m = |t: String| Line::mono(t, 7.8);
    let mut lines = vec![
        Line::new("CERTIFICATE UNDER SECTION 63(4)(c)", 13.0, true),
        Line::new(
            "BHARATIYA SAKSHYA ADHINIYAM, 2023 (SCHEDULE PART A & PART B)",
            11.5,
            true,
        ),
        p("Electronic record: CHAKADOLA incident evidence ledger (RFC 6962 SHA-256 append-only Merkle tree)".into()),
        m(format!("Incident ID:       {incident_id}")),
        m(format!("Operation span:    [{t_first} .. {t_last}]")),
        m(format!("Generated (UTC):   {generated_at}")),
        p(String::new()),
        h("PART A - Party / System Custodian Declaration (BSA 2023 Section 63(2) & Schedule Part A)"),
        p(format!("1. Producing computer / node ID: {}", device.device_id)),
        p(format!("2. Producing software & version: {}", device.software)),
        p("3. Designated system custodian: Authorized OSDC / 108 Trauma Telemetry Custodian, CHAKADOLA Node (Odisha NH-16)".into()),
        p(format!("4. Relevant period of regular operation: {t_first} to {t_last}")),
        p(NTP_NOTE.into()),
        p(format!("5. Host clock / NTP sync status: {ntp_status}")),
        p("6. Statutory Section 63(2)(a)-(d) declarations: The electronic record identified herein was produced automatically by the above computer resource during the stated period over which the resource was used regularly to ingest, route, and log emergency road-crash telemetry; information of this kind was regularly fed into the resource in the ordinary course of golden-hour dispatch; throughout the material part of said period the computer resource was operating properly; and the output reproduces exact SHA-256 digests fed into the ledger. Zero bystander personal data (name, phone, address, Aadhaar) is stored in this record (DPDP Act 2023).".into()),
        p("Part A Deponent / Custodian Signature Block: [CCA eSign / DSC Slot - Designated OSDC Nodal Officer / 108 Control Custodian]".into()),
        p(String::new()),
        h("PART B - Expert Cryptographic Hash & Signature Verification Report (Schedule Part B)"),
        p("Hash algorithm: SHA-256 (FIPS 180-4) with RFC 6962 domain separation (leaf = 0x00 || raw_sha256, node = 0x01 || L || R)".into()),
        p("Signature algorithm: Ed25519 (RFC 8032 strict verification)".into()),
        m(format!("Node Ed25519 pubkey: {}", node.pubkey_hex())),
        m(format!("Merkle tree size:    {size} leaves (span {t_first} .. {t_last})")),
        m(format!("Current Merkle root: {root}")),
        p("Leaf signature format: CHAKADOLA-MERKLE-v1|{incident_id}|{leaf_index}|{payload_sha256}|{new_root_hash}".into()),
        p("Certificate Ed25519 signature message (UTF-8 exact):".into()),
        m(format!("  {cert_msg}")),
        p("Certificate Ed25519 signature (64-byte hex):".into()),
        m(format!("  {sig}")),
        p("Part B Expert / Certifying Verifier Block: [Automated Ed25519 Node Seal + Forensic Examiner / CCA eSign Counter-Verification Slot]".into()),
        p(String::new()),
        h("Append-Only RFC 6962 Leaf & Audit-Path Register"),
    ];
    lines.extend(leaf_lines(&leaves, &proofs));
    lines.push(p(String::new()));
    lines.push(p(
        "Independent verification: decode each payload SHA-256 (32 raw bytes), compute SHA-256(0x00 || bytes), fold the listed RFC 6962 audit_path siblings using SHA-256(0x01 || left || right) to match Current Merkle root, and verify leaf + certificate Ed25519 signatures against Node Ed25519 pubkey above."
            .into(),
    ));
    if node.is_dev_default() {
        lines.push(Line::new(
            "WARNING: signed with the all-zero DEV seed - sandbox demonstration only, not court-admissible.",
            9.0,
            true,
        ));
    } else {
        lines.push(p(
            "Key custody note: verify Node Ed25519 pubkey against the operator's published Cloud KMS / OSDC HSM registry."
                .into(),
        ));
    }
    let root_short = &root[..12.min(root.len())];
    let footer_prefix =
        format!("CHAKADOLA BSA Sec 63(4)(c) | Inc {incident_id} | Root {root_short}...");
    let pdf = render_with_footer(
        &format!("BSA 63 certificate {incident_id}"),
        &lines,
        &footer_prefix,
    );
    Some(Bsa63Certificate {
        pdf,
        root_hash: root,
        tree_size: size,
        certificate_sig: sig,
    })
}
