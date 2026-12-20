//! RFC 6962 / RFC 9162 Merkle Tree Hash (MTH) with inclusion and consistency proofs.
//!
//! * leaf hash  = SHA-256(0x00 || data)
//! * node hash  = SHA-256(0x01 || left || right)
//! * empty tree = SHA-256("")
//!
//! Implemented directly so the RFC 6962 domain separation prefixes and the
//! unbalanced-tree split rule (largest power of two < n) are explicit and auditable.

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

/// Largest power of two strictly smaller than `n` (requires `n > 1`), overflow-safe.
fn split_point(n: usize) -> usize {
    debug_assert!(n > 1);
    1usize << (n - 1).ilog2()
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

/// RFC 6962 §2.1.2 SUBPROOF(m, D[n], b) for tree-head consistency proofs.
fn subproof(m: usize, leaves: &[Hash], complete_subtree: bool, out: &mut Vec<Hash>) {
    let n = leaves.len();
    if m == n {
        if !complete_subtree {
            out.push(mth(leaves));
        }
        return;
    }
    let k = split_point(n);
    if m <= k {
        subproof(m, &leaves[..k], complete_subtree, out);
        out.push(mth(&leaves[k..]));
    } else {
        subproof(m - k, &leaves[k..], false, out);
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

    /// RFC 6962 / RFC 9162 consistency proof showing the first `first_size` leaves are an
    /// unmodified append-only prefix of the first `second_size` leaves.
    #[must_use]
    pub fn consistency_proof(&self, first_size: usize, second_size: usize) -> Option<Vec<Hash>> {
        if first_size > second_size || second_size > self.leaves.len() {
            return None;
        }
        if first_size == 0 || first_size == second_size {
            return Some(Vec::new());
        }
        let mut out = Vec::new();
        subproof(first_size, &self.leaves[..second_size], true, &mut out);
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

/// Verify an RFC 9162 §2.1.4.2 consistency proof between two tree heads.
#[must_use]
pub fn verify_consistency(
    first_size: usize,
    second_size: usize,
    first_root: &Hash,
    second_root: &Hash,
    proof: &[Hash],
) -> bool {
    if first_size > second_size {
        return false;
    }
    if first_size == 0 {
        let empty = sha256(b"");
        return first_root == &empty
            && proof.is_empty()
            && (second_size > 0 || second_root == &empty);
    }
    if first_size == second_size {
        return proof.is_empty() && first_root == second_root;
    }
    if proof.is_empty() {
        return false;
    }
    let (mut fr, mut sr, rest) = if first_size.is_power_of_two() {
        (*first_root, *first_root, proof)
    } else {
        (proof[0], proof[0], &proof[1..])
    };
    let (mut fnode, mut snode) = (first_size - 1, second_size - 1);
    while fnode & 1 == 1 {
        fnode >>= 1;
        snode >>= 1;
    }
    for p in rest {
        if snode == 0 {
            return false;
        }
        if fnode & 1 == 1 || fnode == snode {
            fr = node_hash(p, &fr);
            sr = node_hash(p, &sr);
            if fnode & 1 == 0 {
                while fnode & 1 == 0 && fnode != 0 {
                    fnode >>= 1;
                    snode >>= 1;
                }
            }
        } else {
            sr = node_hash(&sr, p);
        }
        fnode >>= 1;
        snode >>= 1;
    }
    snode == 0 && &fr == first_root && &sr == second_root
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

    #[test]
    fn consistency_proof_verifies_all_prefixes_and_rejects_tamper() {
        let mut t = MerkleTree::new();
        for i in 0..17u8 {
            t.push_data(&[i, i.wrapping_mul(3)]);
        }
        for first in 0..=17 {
            for second in first..=17 {
                let r1 = t.root_at(first);
                let r2 = t.root_at(second);
                let cp = t.consistency_proof(first, second).unwrap();
                assert!(
                    verify_consistency(first, second, &r1, &r2, &cp),
                    "consistency failed for ({first}, {second})"
                );
                if !cp.is_empty() {
                    let mut tampered = cp.clone();
                    tampered[0][0] ^= 0x80;
                    assert!(!verify_consistency(first, second, &r1, &r2, &tampered));
                }
            }
        }
        assert!(t.consistency_proof(5, 4).is_none());
        assert!(t.consistency_proof(4, 18).is_none());
    }
}
