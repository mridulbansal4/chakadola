//! RFC 6962 / RFC 9162 Merkle Tree Hash (MTH) with inclusion proofs.
//!
//! * leaf hash  = SHA-256(0x00 || data)
//! * node hash  = SHA-256(0x01 || left || right)
//! * empty tree = SHA-256("")
//!
//! Implemented directly (≈100 lines) instead of `rs_merkle` so the RFC 6962 domain
//! separation prefixes and the unbalanced-tree split rule (largest power of two < n)
//! are explicit and auditable.

use sha2::{Digest, Sha256};

/// A 32-byte SHA-256 digest.
pub type Hash = [u8; 32];

/// RFC 6962 leaf hash: `SHA-256(0x00 || data)`.
#[must_use]
pub fn leaf_hash(data: &[u8]) -> Hash {
    let mut h = Sha256::new();
    h.update([0x00]);
    h.update(data);
    h.finalize().into()
}

/// RFC 6962 interior node hash: `SHA-256(0x01 || left || right)`.
#[must_use]
pub fn node_hash(left: &Hash, right: &Hash) -> Hash {
    let mut h = Sha256::new();
    h.update([0x01]);
    h.update(left);
    h.update(right);
    h.finalize().into()
}

/// Plain SHA-256 helper.
#[must_use]
pub fn sha256(data: &[u8]) -> Hash {
    Sha256::digest(data).into()
}

/// Largest power of two strictly smaller than `n` (requires `n > 1`).
fn split_point(n: usize) -> usize {
    let mut k = 1usize;
    while k << 1 < n {
        k <<= 1;
    }
    k
}

/// Merkle Tree Hash over already-hashed leaves.
fn mth(leaves: &[Hash]) -> Hash {
    match leaves.len() {
        0 => sha256(b""),
        1 => leaves[0],
        n => {
            let k = split_point(n);
            node_hash(&mth(&leaves[..k]), &mth(&leaves[k..]))
        }
    }
}

/// RFC 6962 audit PATH(m, D[n]).
fn path(m: usize, leaves: &[Hash], out: &mut Vec<Hash>) {
    let n = leaves.len();
    if n <= 1 {
        return;
    }
    let k = split_point(n);
    if m < k {
        path(m, &leaves[..k], out);
        out.push(mth(&leaves[k..]));
    } else {
        path(m - k, &leaves[k..], out);
        out.push(mth(&leaves[..k]));
    }
}

/// Append-only RFC 6962 Merkle tree storing leaf hashes.
#[derive(Debug, Clone, Default)]
pub struct MerkleTree {
    leaves: Vec<Hash>,
}

impl MerkleTree {
    #[must_use]
    pub fn new() -> Self {
        Self::default()
    }

    /// Append raw leaf data; returns the new leaf index.
    pub fn push_data(&mut self, data: &[u8]) -> usize {
        self.leaves.push(leaf_hash(data));
        self.leaves.len() - 1
    }

    #[must_use]
    pub fn len(&self) -> usize {
        self.leaves.len()
    }

    #[must_use]
    pub fn is_empty(&self) -> bool {
        self.leaves.is_empty()
    }

    #[must_use]
    pub fn leaf(&self, index: usize) -> Option<Hash> {
        self.leaves.get(index).copied()
    }

    /// Current root (MTH of all leaves).
    #[must_use]
    pub fn root(&self) -> Hash {
        mth(&self.leaves)
    }

    /// Root of the first `size` leaves (historic tree head).
    #[must_use]
    pub fn root_at(&self, size: usize) -> Hash {
        mth(&self.leaves[..size.min(self.leaves.len())])
    }

    /// Inclusion proof for `index` in the tree of the first `tree_size` leaves.
    #[must_use]
    pub fn inclusion_proof(&self, index: usize, tree_size: usize) -> Option<Vec<Hash>> {
        if tree_size > self.leaves.len() || index >= tree_size {
            return None;
        }
        let mut out = Vec::new();
        path(index, &self.leaves[..tree_size], &mut out);
        Some(out)
    }
}

/// Verify an RFC 9162 §2.1.3.2 inclusion proof.
#[must_use]
pub fn verify_inclusion(
    leaf: &Hash,
    index: usize,
    tree_size: usize,
    proof: &[Hash],
    root: &Hash,
) -> bool {
    if index >= tree_size {
        return false;
    }
    let (mut fnode, mut snode) = (index, tree_size - 1);
    let mut r = *leaf;
    for p in proof {
        if snode == 0 {
            return false;
        }
        if fnode & 1 == 1 || fnode == snode {
            r = node_hash(p, &r);
            if fnode & 1 == 0 {
                while fnode & 1 == 0 && fnode != 0 {
                    fnode >>= 1;
                    snode >>= 1;
                }
            }
        } else {
            r = node_hash(&r, p);
        }
        fnode >>= 1;
        snode >>= 1;
    }
    snode == 0 && &r == root
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn empty_root_is_sha256_of_empty_string() {
        assert_eq!(
            hex::encode(MerkleTree::new().root()),
            "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
        );
    }

    #[test]
    fn single_leaf_root_is_leaf_hash() {
        let mut t = MerkleTree::new();
        t.push_data(b"T0");
        assert_eq!(t.root(), leaf_hash(b"T0"));
    }

    #[test]
    fn three_leaf_shape_matches_rfc6962() {
        let mut t = MerkleTree::new();
        for d in [b"a", b"b", b"c"] {
            t.push_data(d);
        }
        let (a, b, c) = (leaf_hash(b"a"), leaf_hash(b"b"), leaf_hash(b"c"));
        assert_eq!(t.root(), node_hash(&node_hash(&a, &b), &c));
        let proof = t.inclusion_proof(2, 3).unwrap();
        assert_eq!(proof, vec![node_hash(&a, &b)]);
        assert!(verify_inclusion(&c, 2, 3, &proof, &t.root()));
    }

    #[test]
    fn tampered_leaf_fails() {
        let mut t = MerkleTree::new();
        for i in 0..7u8 {
            t.push_data(&[i]);
        }
        let proof = t.inclusion_proof(4, 7).unwrap();
        assert!(!verify_inclusion(
            &leaf_hash(&[99]),
            4,
            7,
            &proof,
            &t.root()
        ));
        assert!(!verify_inclusion(&leaf_hash(&[4]), 3, 7, &proof, &t.root()));
        assert!(t.inclusion_proof(7, 7).is_none());
    }
}
