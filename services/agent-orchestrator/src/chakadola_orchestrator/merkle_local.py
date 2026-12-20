"""Merkle T-event append via router crypto (:8082), with an honest, UNSIGNED local hash-chain fallback."""

from __future__ import annotations

import hashlib
import json
from datetime import UTC, datetime
from typing import Any

from .downstream import Downstream, DownstreamDown
from .persistence import Repository

EMPTY_MERKLE_ROOT = hashlib.sha256(b"").hexdigest()


def canonical_sha256(payload: dict[str, Any]) -> str:
    return hashlib.sha256(json.dumps(payload, sort_keys=True, separators=(",", ":"), default=str).encode()).hexdigest()


def _rfc6962_leaf_hash(payload_sha_hex: str) -> bytes:
    return hashlib.sha256(b"\x00" + bytes.fromhex(payload_sha_hex)).digest()


def _rfc6962_mth(leaf_hashes: list[bytes]) -> bytes:
    """Balanced RFC 6962 §2.1 Merkle Tree Hash matching crates/chakadola-crypto/src/merkle.rs."""
    n = len(leaf_hashes)
    if n == 0:
        return hashlib.sha256(b"").digest()
    if n == 1:
        return leaf_hashes[0]
    k = 1 << ((n - 1).bit_length() - 1)
    left = _rfc6962_mth(leaf_hashes[:k])
    right = _rfc6962_mth(leaf_hashes[k:])
    return hashlib.sha256(b"\x01" + left + right).digest()


async def merkle_append(
    ds: Downstream,
    repo: Repository,
    incident_id: str,
    event_type: str,
    payload: dict[str, Any],
    *,
    allow_unsigned: bool = True,
) -> dict[str, Any]:
    try:
        leaf = await ds.json("router", "POST", "/internal/merkle/append",
                             json={"incident_id": incident_id, "event_type": event_type, "payload": payload})
        if isinstance(leaf, dict) and "new_root_hash" in leaf:
            leaf.setdefault("incident_id", incident_id)
            leaf.setdefault("event_type", event_type)
            leaf["source"] = "router_crypto_ed25519"
            if not any(x.get("new_root_hash") == leaf["new_root_hash"] for x in repo.local_leaves):
                repo.local_leaves.append({**leaf, "payload": payload})
            if repo.pg is not None and repo.pg.ok:
                from .ledger_store import insert_leaf

                if await insert_leaf(repo.pg, leaf):
                    repo.mirrored_roots.add(leaf["new_root_hash"])
            return leaf
    except (DownstreamDown, ValueError):
        if not allow_unsigned:
            raise DownstreamDown("router", "ed25519_signature_required") from None

    if not allow_unsigned:
        raise DownstreamDown("router", "ed25519_signature_required")

    inc_leaves = repo.leaves_for(incident_id)
    leaf_idx = len(inc_leaves)
    prev = inc_leaves[-1]["new_root_hash"] if inc_leaves else EMPTY_MERKLE_ROOT
    digest = canonical_sha256(payload)
    prior_hashes = [_rfc6962_leaf_hash(str(x["payload_sha256"])) for x in inc_leaves if x.get("payload_sha256")]
    new_root = _rfc6962_mth([*prior_hashes, _rfc6962_leaf_hash(digest)]).hex()
    created_utc = datetime.now(UTC).isoformat().replace("+00:00", "Z")
    leaf = {
        "leaf_index": leaf_idx, "incident_id": incident_id, "event_type": event_type,
        "payload": payload, "payload_sha256": digest, "prev_root_hash": prev, "new_root_hash": new_root,
        "ed25519_node_sig": "", "created_at_utc": created_utc, "source": "local_fallback_unsigned_hash_chain",
    }
    repo.local_leaves.append(leaf)
    if repo.pg is not None and repo.pg.ok:
        from .ledger_store import insert_leaf

        if await insert_leaf(repo.pg, leaf):
            repo.mirrored_roots.add(new_root)
    return leaf
