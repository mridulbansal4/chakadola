"""Poll every CHAKADOLA service /health until up (used by `just demo`)."""
import sys
import time
import urllib.request

SERVICES = {
    "orchestrator": "http://127.0.0.1:8080/health",
    "ingestor": "http://127.0.0.1:8081/health",
    "router": "http://127.0.0.1:8082/health",
    "vision": "http://127.0.0.1:8083/health",
    "web": "http://localhost:3000/",
    "rakshak-pwa": "http://localhost:3001/",
}


def ok(url: str) -> bool:
    try:
        with urllib.request.urlopen(url, timeout=3) as r:
            return r.status == 200
    except Exception:
        return False


def main(timeout_s: int = 300) -> int:
    pending = dict(SERVICES)
    deadline = time.time() + timeout_s
    while pending and time.time() < deadline:
        for name, url in list(pending.items()):
            if ok(url):
                print(f"[up] {name:13s} {url}")
                pending.pop(name)
        time.sleep(2)
    for name, url in pending.items():
        print(f"[DOWN] {name} {url}")
    if not pending:
        print("CHAKADOLA ready: web http://localhost:3000  pwa http://localhost:3001")
    return 1 if pending else 0


if __name__ == "__main__":
    sys.exit(main())
