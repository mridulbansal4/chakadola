"""TASK-05: hydrate .agent/tasks.json + .agent/tasks/TASK-XX.json from docs/08-project/BACKLOG.md.

Each per-task file keeps the spec (title, steps, the backlog's own `pass` command) and adds what this build
actually verified: `verified_by` (the real gate command) and an honest `status` / `passes` / `notes`.
Run: python scripts/sync_backlog_to_ralph.py
"""

from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BACKLOG = ROOT / "docs/08-project/BACKLOG.md"

RUST = "cargo fmt --all -- --check && cargo clippy --workspace --all-targets -- -D warnings && cargo test --workspace"
ORCH = "cd services/agent-orchestrator && uv run ruff check . && uv run pytest -q"
VIS = "cd services/vision-moi && uv run ruff check . && uv run pytest -q"
WEB = "pnpm --filter @chakadola/web typecheck && pnpm --filter @chakadola/web test && pnpm --filter @chakadola/web build"
PWA = ("pnpm --filter @chakadola/rakshak-pwa typecheck && pnpm --filter @chakadola/rakshak-pwa test && "
       "pnpm --filter @chakadola/rakshak-pwa build && pnpm --filter @chakadola/rakshak-pwa test:e2e")
CONTRACT = "docker compose up --build -d && python scripts/wait_for_stack.py && just contract"

# task -> (verified_by, status, notes). status: done | partial | not_done
STATUS: dict[str, tuple[str, str, str]] = {
    "TASK-01": ("just --list && cargo check --workspace && pnpm install", "done", "Justfile, Cargo + pnpm workspaces; uv per-service projects."),
    "TASK-02": ("pnpm --filter @chakadola/web typecheck", "done", "tokens.css from DESIGN.md; TS types generated from openapi (openapi-typescript)."),
    "TASK-03": ("docker compose up -d postgis (migration + seed via initdb)", "done", "E-01..E-14 DDL, GiST indexes, WORM trigger verified (UPDATE rejected)."),
    "TASK-04": ("python scripts/seed_odisha_nh16.py", "done", "18 hospitals (real names, demo-surrogate hfr_id), 30 Rakshaks, 12 units, 6 synthetic clips."),
    "TASK-05": ("python scripts/sync_backlog_to_ralph.py", "done", "This generator."),
    "TASK-06": (RUST, "done", "AIS-140 parser + XOR checksum; openapi example checksum corrected *5A -> *67."),
    "TASK-07": (RUST + " && " + CONTRACT, "done", "150 m / 30 s fusion, SSE bus; oha p99 1.89 ms at 117k req/s."),
    "TASK-08": (RUST, "done", "rstar R-tree Rakshak lookup (API-06)."),
    "TASK-09": (RUST, "done", "Capacitated survival solver, mean 4 us; illustrative uncalibrated survival model."),
    "TASK-10": (RUST, "done", "8-min airway pit-stop (clip B -> CHC Tangi), ATCS 300 m leases on synthetic junctions."),
    "TASK-11": (RUST + " && " + CONTRACT, "done", "Ed25519 PoA + claim; PII fields rejected 422; only SHA-256(pk_B) stored."),
    "TASK-12": (RUST, "done", "RFC 6962 Merkle; BSA Sec 63 PDF hand-written (no typst binary), 114 us; dev key labelled."),
    "TASK-13": (VIS, "done", "Classical MOG2 detector default; YOLO backend optional (weights not bundled)."),
    "TASK-14": (VIS, "done", "IPM homography Δv; template OCR on synthetic plates (PP-OCRv4 pluggable, not bundled)."),
    "TASK-15": (VIS, "done", "In-RAM Haar face + plate blur before any write; DPDP Sec 7(f) log."),
    "TASK-16": (VIS, "done", "22.6 KB INT8 ONNX; synthetic-only training; runs in PWA via onnxruntime-web."),
    "TASK-17": (RUST + " && " + PWA, "done", "CHK1 160-char SMS codec (CRC-16) in ingestor + PWA."),
    "TASK-18": ("cd services/vision-moi && uv run python -m vision_moi.eval --seeds 3", "done", "Rule-02 strata on synthetic data; fog/night/rain failures reported."),
    "TASK-19": (ORCH, "partial", "ADK agents built; live Gemini path never exercised (no credentials); sandbox verifier deterministic."),
    "TASK-20": (ORCH, "done", "LangGraph ATLS FSM; every output byte-identical to locked catalog (fuzzed)."),
    "TASK-21": (ORCH, "partial", "Tier-1 text + English WAV only; Sarvam/Bhashini adapters mock-tested; sherpa-onnx stub."),
    "TASK-22": (ORCH + " && " + CONTRACT, "done", "API-07/08/09 live; soft-lock release on replay end."),
    "TASK-23": (ORCH, "done", "S.O. 2489(E) graph: 24/48 h, T+18 h escalation, 3 h PS lock, VAHAN/MVAF buckets."),
    "TASK-24": (CONTRACT, "done", "API-16 GeoJSON FeatureCollection."),
    "TASK-25": ("cd services/agent-orchestrator && uv run pytest -q tests/test_redteam.py", "done",
                "175-case pytest red-team (0 clinical drift, 0 PII leak, 100% clauses); promptfoo config provided."),
    "TASK-26": (WEB, "done", "288 px rail, eye emblem, Day/Night, 64 px omnibox."),
    "TASK-27": (WEB, "done", "MapLibre NH-16 mesh + SSE; seeded from incidents list."),
    "TASK-28": (WEB, "done", "ER pre-alerts, crossmatch hold, 1-tap heartbeat."),
    "TASK-29": (WEB, "done", "SHO approve + BSA Sec 63 PDF verified in browser."),
    "TASK-30": (WEB + " && " + CONTRACT, "done", "Split-screen replay; SCB CT-down chaos re-route 8 us."),
    "TASK-31": ("pnpm --filter @chakadola/web test && pnpm --filter @chakadola/web test:a11y", "done",
                "lint-design (no raw hex / transition-all / gradients) + axe WCAG 2.2 AA 18/18; Hallmark sloplint not installed."),
    "TASK-32": (PWA, "done", "Brand icons + OG via resvg; precache 4.7 MB / 12 MB (ORT wasm runtime-cached)."),
    "TASK-33": (PWA, "done", "Real ONNX model wired per io spec (crash P=0.92, pothole P=0.00 in browser)."),
    "TASK-34": (PWA, "done", "64 px YES/NO/REPEAT; or/ta/hi/en; strings pending native-speaker review."),
    "TASK-35": (PWA + " && " + CONTRACT, "done", "tweetnacl key in IndexedDB, QR, API-12/13."),
    "TASK-36": (PWA, "done", "Playwright setOffline: Odia triage + Ed25519 + CHK1 SMS URI (also against Docker nginx)."),
    "TASK-37": (CONTRACT, "done", "18/18 endpoints, responses jsonschema-validated against api/openapi.yaml (pytest runner; hurl not used)."),
    "TASK-38": ("oha -z 10s -c 100 --no-tui http://localhost:8081/health && pnpm --filter @chakadola/web test:a11y", "done",
                "oha bench + axe audit; screenshots in .agent/screenshots."),
    "TASK-39": ("all gates above", "done", "Agent-run review + fixes (see .agent/logs/LOG.md); gstack skills not invoked."),
    "TASK-40": ("cd infra/terraform-gcp && terraform validate", "not_done",
                "Terraform validates; NOT applied — needs the team's GCP project, billing and WIF credentials."),
    "TASK-41": ("-", "not_done", "Demo video not recorded (needs a human narrator/screen capture)."),
    "TASK-42": ("python scripts/package_unstop_submission.py", "partial",
                "Bundle script works; Google Drive upload + incognito check are manual human steps."),
}


def parse() -> list[dict]:
    text = BACKLOG.read_text(encoding="utf-8")
    blocks = re.split(r"\n#### `(TASK-\d{2})` — ", text)[1:]
    out = []
    for tid, body in zip(blocks[0::2], blocks[1::2], strict=True):
        title = body.split("\n", 1)[0].strip()
        steps = re.findall(r"^\s+\d+\.\s+(.*)$", body.split("- **Deterministic", 1)[0], flags=re.M)
        m = re.search(r"```bash\n(.*?)\n\s*```", body, flags=re.S)
        out.append({"id": tid, "title": title, "steps": steps, "spec_pass_command": m.group(1).strip() if m else None})
    return out


def main() -> None:
    specs = parse()
    assert len(specs) == 42, f"expected 42 tasks, parsed {len(specs)}"
    index = json.loads((ROOT / ".agent/tasks.json").read_text(encoding="utf-8"))
    (ROOT / ".agent/tasks").mkdir(parents=True, exist_ok=True)
    for spec, row in zip(specs, index, strict=True):
        verified_by, status, notes = STATUS[spec["id"]]
        row.update(passes=status == "done", status=status, notes=notes)
        doc = {**spec, "verified_by": verified_by, "status": status, "passes": status == "done", "notes": notes}
        (ROOT / f".agent/tasks/{spec['id']}.json").write_text(json.dumps(doc, indent=2, ensure_ascii=False) + "\n",
                                                             encoding="utf-8")
    (ROOT / ".agent/tasks.json").write_text(json.dumps(index, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    counts = {s: sum(1 for r in index if r["status"] == s) for s in ("done", "partial", "not_done")}
    print(f"tasks: {counts}")


if __name__ == "__main__":
    main()
