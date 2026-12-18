"""`python -m vision_moi` -> uvicorn on VISION_MOI_BIND (default 0.0.0.0:8083)."""

from __future__ import annotations

import os

import uvicorn


def main() -> None:
    host, _, port = os.environ.get("VISION_MOI_BIND", "0.0.0.0:8083").rpartition(":")
    uvicorn.run("vision_moi.app:app", host=host or "0.0.0.0", port=int(port or 8083))


if __name__ == "__main__":
    main()
