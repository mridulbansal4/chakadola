"""Runtime configuration (env-driven; every default works offline with zero keys)."""

from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path


def _find_repo_root() -> Path:
    env = os.getenv("CHAKADOLA_REPO_ROOT")
    if env:
        return Path(env)
    here = Path(__file__).resolve()
    for parent in here.parents:
        if (parent / "ai" / "prompts" / "atls_protocol.json").exists():
            return parent
    return Path.cwd()


def _path(env: str, default: Path) -> Path:
    raw = os.getenv(env)
    if not raw:
        return default
    p = Path(raw)
    return p if p.is_absolute() else _find_repo_root() / p


@dataclass
class Settings:
    dpi_adapter_mode: str = "sandbox_local"
    database_url: str | None = None
    ingestor_url: str = "http://localhost:8081"
    router_url: str = "http://localhost:8082"
    vision_url: str = "http://localhost:8083"
    public_base_url: str = "http://localhost:8080"
    pwa_url: str = "http://localhost:3001"
    repo_root: Path = field(default_factory=_find_repo_root)
    seed_path: Path = field(
        default_factory=lambda: _path("SEED_PATH", _find_repo_root() / "data/seed/odisha_nh16.json")
    )
    prompts_path: Path = field(
        default_factory=lambda: _path("ATLS_CATALOG_PATH", _find_repo_root() / "ai/prompts/atls_protocol.json")
    )
    audio_bank_dir: Path = field(default_factory=lambda: _path("AUDIO_BANK_DIR", _find_repo_root() / "data/audio_bank"))
    downstream_timeout_s: float = 2.5
    gemini_model: str = "gemini-2.5-flash"
    gcp_location: str = "asia-south1"
    sarvam_api_key: str | None = None
    bhashini_user_id: str | None = None
    bhashini_ulca_api_key: str | None = None
    bhashini_inference_api_key: str | None = None
    bhashini_pipeline_url: str = "https://dhruva-api.bhashini.gov.in/services/inference/pipeline"
    cors_origins: tuple[str, ...] = (
        "http://localhost:3000",
        "http://localhost:3001",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:3001",
    )
    internal_token: str | None = None

    VALID_DPI_MODES = ("sandbox_local", "hybrid_live_ai", "production_nic")

    @property
    def live_mode(self) -> bool:
        """Live AI providers (Gemini / Sarvam / Bhashini)."""
        return self.dpi_adapter_mode in ("hybrid_live_ai", "production_nic")

    @property
    def dpi_simulated(self) -> bool:
        """Government DPI (108 EMT PKI, eDAR, TMS 2.0, VAHAN) is simulated unless production_nic.
        Demo helpers (sandbox EMT signer, statutory clock) are allowed only while DPI is simulated."""
        return self.dpi_adapter_mode != "production_nic"

    @classmethod
    def from_env(cls) -> Settings:
        raw_mode = os.getenv("DPI_ADAPTER_MODE")
        mode = raw_mode.strip() if raw_mode is not None and raw_mode.strip() else "sandbox_local"
        if mode not in cls.VALID_DPI_MODES:
            raise ValueError(
                f"Invalid DPI_ADAPTER_MODE={mode!r}; must be one of {cls.VALID_DPI_MODES} (fail-closed)"
            )
        pub_raw = (
            os.getenv("PUBLIC_ORCHESTRATOR_URL")
            or os.getenv("PUBLIC_BASE_URL")
            or os.getenv("ORCHESTRATOR_URL", "http://localhost:8080")
        ).rstrip("/")
        if not os.getenv("PUBLIC_ORCHESTRATOR_URL") and not os.getenv("PUBLIC_BASE_URL"):
            if pub_raw.startswith("http://orchestrator:"):
                pub_raw = "http://localhost:8080"

        origins = list(cls.cors_origins)
        extra_cors = os.getenv("CORS_ALLOWED_ORIGINS", "")
        for item in extra_cors.split(","):
            cleaned = item.strip().rstrip("/")
            if cleaned and cleaned not in origins:
                origins.append(cleaned)

        tok = os.getenv("CHAKADOLA_INTERNAL_TOKEN", "").strip() or None
        return cls(
            dpi_adapter_mode=mode,
            database_url=os.getenv("DATABASE_URL") or None,
            ingestor_url=os.getenv("INGESTOR_URL", "http://localhost:8081").rstrip("/"),
            router_url=os.getenv("ROUTER_URL", "http://localhost:8082").rstrip("/"),
            vision_url=os.getenv("VISION_URL", "http://localhost:8083").rstrip("/"),
            public_base_url=pub_raw,
            pwa_url=os.getenv("NEXT_PUBLIC_RAKSHAK_PWA_URL", "http://localhost:3001").rstrip("/"),
            gemini_model=os.getenv("GEMINI_MODEL_MULTIMODAL", "gemini-2.5-flash"),
            gcp_location=os.getenv("GCP_REGION", "asia-south1"),
            sarvam_api_key=os.getenv("SARVAM_API_KEY") or None,
            bhashini_user_id=os.getenv("BHASHINI_USER_ID") or None,
            bhashini_ulca_api_key=os.getenv("BHASHINI_ULCA_API_KEY") or None,
            bhashini_inference_api_key=os.getenv("BHASHINI_INFERENCE_API_KEY") or None,
            bhashini_pipeline_url=os.getenv(
                "BHASHINI_PIPELINE_URL", "https://dhruva-api.bhashini.gov.in/services/inference/pipeline"
            ),
            cors_origins=tuple(origins),
            internal_token=tok,
        )
