#![allow(clippy::unwrap_used, clippy::expect_used)]
//! Property tests: RFC 6962 inclusion proofs and Ed25519 sign/verify.

use chakadola_crypto::merkle::{MerkleTree, leaf_hash, verify_consistency, verify_inclusion};
use chakadola_crypto::node_key::{NodeKey, verify_hex};
use proptest::prelude::*;

proptest! {
    #![proptest_config(ProptestConfig { failure_persistence: None, ..ProptestConfig::with_cases(96) })]

    #[test]
    fn every_leaf_proves_against_every_historic_head(
        data in proptest::collection::vec(proptest::collection::vec(any::<u8>(), 0..48), 1..40)
    ) {
        let mut t = MerkleTree::new();
        for d in &data { t.push_data(d); }
        for size in 1..=data.len() {
            let root = t.root_at(size);
            for (i, d) in data.iter().enumerate().take(size) {
                let proof = t.inclusion_proof(i, size).unwrap();
                prop_assert!(verify_inclusion(&leaf_hash(d), i, size, &proof, &root));
            }
        }
    }

    #[test]
    fn mutated_leaf_or_index_fails(
        data in proptest::collection::vec(proptest::collection::vec(any::<u8>(), 1..32), 2..33),
        pick in any::<prop::sample::Index>(),
        flip in any::<u8>(),
    ) {
        let mut t = MerkleTree::new();
        for d in &data { t.push_data(d); }
        let n = data.len();
        let i = pick.index(n);
        let proof = t.inclusion_proof(i, n).unwrap();
        let mut bad = data[i].clone();
        bad[0] ^= flip | 1;
        prop_assert!(!verify_inclusion(&leaf_hash(&bad), i, n, &proof, &t.root()));
        let j = (i + 1) % n;
        if data[j] != data[i] {
            prop_assert!(!verify_inclusion(&leaf_hash(&data[i]), j, n, &proof, &t.root()));
        }
    }

    #[test]
    fn ed25519_sign_verify_and_tamper(seed in any::<[u8; 32]>(), msg in proptest::collection::vec(any::<u8>(), 0..256), bit in 0usize..8) {
        let k = NodeKey::from_seed(seed);
        let sig = k.sign_hex(&msg);
        prop_assert!(verify_hex(&k.pubkey_hex(), &msg, &sig));
        let mut tampered = msg.clone();
        if tampered.is_empty() { tampered.push(0); } else { tampered[0] ^= 1 << bit; }
        prop_assert!(!verify_hex(&k.pubkey_hex(), &tampered, &sig));
        let other = NodeKey::from_seed([seed[0].wrapping_add(1); 32]);
        if other.pubkey_hex() != k.pubkey_hex() {
            prop_assert!(!verify_hex(&other.pubkey_hex(), &msg, &sig));
        }
    }

    #[test]
    fn consistency_proof_holds_across_arbitrary_prefixes(
        data in proptest::collection::vec(proptest::collection::vec(any::<u8>(), 0..32), 2..36),
        pick_a in any::<prop::sample::Index>(),
        pick_b in any::<prop::sample::Index>(),
    ) {
        let mut t = MerkleTree::new();
        for d in &data { t.push_data(d); }
        let i = pick_a.index(data.len() + 1);
        let j = pick_b.index(data.len() + 1);
        let (first, second) = if i <= j { (i, j) } else { (j, i) };
        let r1 = t.root_at(first);
        let r2 = t.root_at(second);
        let cp = t.consistency_proof(first, second).unwrap();
        prop_assert!(verify_consistency(first, second, &r1, &r2, &cp));
    }
}
