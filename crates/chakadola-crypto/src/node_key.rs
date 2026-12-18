//! Node Ed25519 signing identity (seed from `CHAKADOLA_NODE_ED25519_SEED_HEX`).

use ed25519_dalek::{Signature, Signer, SigningKey, Verifier, VerifyingKey};

pub const SEED_ENV: &str = "CHAKADOLA_NODE_ED25519_SEED_HEX";

/// Node signing key. Production uses Cloud KMS; dev uses a hex seed from env.
#[derive(Clone)]
pub struct NodeKey {
    signing: SigningKey,
    dev_default: bool,
}

impl std::fmt::Debug for NodeKey {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("NodeKey")
            .field("pubkey", &self.pubkey_hex())
            .field("dev_default", &self.dev_default)
            .finish()
    }
}

impl NodeKey {
    #[must_use]
    pub fn from_seed(seed: [u8; 32]) -> Self {
        Self {
            dev_default: seed == [0u8; 32],
            signing: SigningKey::from_bytes(&seed),
        }
    }

    /// Parse a 64-hex-char seed.
    pub fn from_seed_hex(seed_hex: &str) -> Result<Self, String> {
        let bytes = hex::decode(seed_hex.trim()).map_err(|e| format!("invalid hex seed: {e}"))?;
        let seed: [u8; 32] = bytes
            .try_into()
            .map_err(|_| "seed must be exactly 32 bytes (64 hex chars)".to_string())?;
        Ok(Self::from_seed(seed))
    }

    /// Load from env; falls back to the all-zero dev seed with a loud warning.
    #[must_use]
    pub fn from_env() -> Self {
        let key = match std::env::var(SEED_ENV) {
            Ok(v) if !v.trim().is_empty() => Self::from_seed_hex(&v).unwrap_or_else(|e| {
                tracing::warn!("{SEED_ENV} invalid ({e}); falling back to all-zero DEV seed");
                Self::from_seed([0u8; 32])
            }),
            _ => Self::from_seed([0u8; 32]),
        };
        if key.dev_default {
            tracing::warn!(
                "node Ed25519 key uses the all-zero DEV seed — NOT for production (set {SEED_ENV} / use KMS)"
            );
        }
        key
    }

    #[must_use]
    pub fn is_dev_default(&self) -> bool {
        self.dev_default
    }

    #[must_use]
    pub fn verifying_key(&self) -> VerifyingKey {
        self.signing.verifying_key()
    }

    #[must_use]
    pub fn pubkey_hex(&self) -> String {
        hex::encode(self.verifying_key().to_bytes())
    }

    #[must_use]
    pub fn sign(&self, msg: &[u8]) -> Signature {
        self.signing.sign(msg)
    }

    #[must_use]
    pub fn sign_hex(&self, msg: &[u8]) -> String {
        hex::encode(self.sign(msg).to_bytes())
    }
}

/// Parse a 64-hex-char Ed25519 public key.
pub fn parse_pubkey_hex(pk_hex: &str) -> Result<VerifyingKey, String> {
    let bytes = hex::decode(pk_hex).map_err(|e| format!("pubkey not hex: {e}"))?;
    let arr: [u8; 32] = bytes
        .try_into()
        .map_err(|_| "pubkey must be 32 bytes (64 hex chars)".to_string())?;
    VerifyingKey::from_bytes(&arr).map_err(|e| format!("invalid Ed25519 pubkey: {e}"))
}

/// Parse a 128-hex-char Ed25519 signature.
pub fn parse_sig_hex(sig_hex: &str) -> Result<Signature, String> {
    let bytes = hex::decode(sig_hex).map_err(|e| format!("signature not hex: {e}"))?;
    let arr: [u8; 64] = bytes
        .try_into()
        .map_err(|_| "signature must be 64 bytes (128 hex chars)".to_string())?;
    Ok(Signature::from_bytes(&arr))
}

/// Strict verification of a hex signature over `msg` with a hex pubkey.
#[must_use]
pub fn verify_hex(pk_hex: &str, msg: &[u8], sig_hex: &str) -> bool {
    match (parse_pubkey_hex(pk_hex), parse_sig_hex(sig_hex)) {
        (Ok(pk), Ok(sig)) => pk.verify_strict(msg, &sig).is_ok() && pk.verify(msg, &sig).is_ok(),
        _ => false,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn zero_seed_is_flagged_dev() {
        let k = NodeKey::from_seed_hex(&"00".repeat(32)).unwrap();
        assert!(k.is_dev_default());
        let sig = k.sign_hex(b"hello");
        assert!(verify_hex(&k.pubkey_hex(), b"hello", &sig));
        assert!(!verify_hex(&k.pubkey_hex(), b"hellp", &sig));
    }

    #[test]
    fn bad_seed_rejected() {
        assert!(NodeKey::from_seed_hex("abcd").is_err());
        assert!(NodeKey::from_seed_hex("zz").is_err());
    }
}
