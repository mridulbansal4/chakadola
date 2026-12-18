# oha load benchmark — chakadola-ingestor (release build, Windows 11 laptop, localhost)
Date: 2026-12-19. `oha -z 10s -c 100`.
| Endpoint | Req/s | Avg | p50 | p99 | p99.9 | Success |
|---|---|---|---|---|---|---|
| GET /health | 136,266 | 0.73 ms | 0.69 ms | 1.63 ms | 2.20 ms | 100% |
| POST /api/v1/ingest/ais140 ($PVT frame, checksum-verified) | 117,848 | 0.85 ms | 0.80 ms | 1.89 ms | 2.46 ms | 100% (1,179,036 x 202) |
Latency is client-observed round trip incl. loopback TCP; server-side parse_latency_us is ~4 us.
