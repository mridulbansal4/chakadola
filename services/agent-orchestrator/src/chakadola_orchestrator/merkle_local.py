"""Merkle T-event append via router crypto (:8082), with an honest, UNSIGNED local hash-chain fallback."""

from __future__ import annotations

import hashlib
import json
from typing import Any

from .downstream import Downstream, DownstreamDown
from .persistence import Repository

GENESIS = "0" * 64


def canonical_sha256(payload: dict[str, Any]) -> str:
    return hashlib.sha256(json.dumps(payload, sort_keys=True, separators=(",", ":"), default=str).encode()).hexdigest()


async def merkle_append(
    ds: Downstream, repo: Repository, incident_id: str, event_type: str, payload: dict[str, Any]
) -> dict[str, Any]:
    try:
        leaf = await ds.json("router", "POST", "/internal/merkle/append",
                             json={"incident_id": incident_id, "event_type": event_type, "payload": payload})
        if isinstance(leaf, dict) and "new_root_hash" in leaf:
            leaf.setdefault("incident_id", incident_id)
            leaf.setdefault("event_type", event_type)
            leaf["source"] = "router_crypto_ed25519"
            if repo.pg is not None and repo.pg.ok:
                from .ledger_store import insert_leaf

                await insert_leaf(repo.pg, leaf)
                repo.mirrored_roots.add(leaf["new_root_hash"])
            return leaf
    except (DownstreamDown, ValueError):
        pass
    prev = repo.local_leaves[-1]["new_root_hash"] if repo.local_leaves else GENESIS
    digest = canonical_sha256(payload)
    new_root = hashlib.sha256(bytes.fromhex(prev) + bytes.fromhex(digest)).hexdigest()
    leaf = {"leaf_index": len(repo.local_leaves), "incident_id": incident_id, "event_type": event_type,
            "payload": payload, "payload_sha256": digest, "prev_root_hash": prev, "new_root_hash": new_root,
            "ed25519_node_sig": "", "source": "local_fallback_unsigned_hash_chain"}
    repo.local_leaves.append(leaf)
    return leaf
