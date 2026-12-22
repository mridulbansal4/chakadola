# DATA MODEL - CHAKADOLA (`ଚକାଡୋଳା`)
> Project: **CHAKADOLA** · Owner: Principal Data, Geospatial & Cryptographic Ledger Architect · Status: Locked v1.0 · Last updated: 2026-12-18
> Related: [MAP](../../MAP.md) · [PROJECT_BRIEF](../00-overview/PROJECT_BRIEF.md) · [ARCHITECTURE](./ARCHITECTURE.md) · [TECH_STACK](./TECH_STACK.md) · [API_SPEC](./API_SPEC.md) · [OpenAPI 3.1](../../api/openapi.yaml) · [PRIVACY](../06-security-compliance/PRIVACY.md) · [ADR-0003](./adr/ADR-0003-postgis-cloudsql-firestore-dual-store.md) · [ADR-0005](./adr/ADR-0005-ed25519-merkle-zero-pii-rahveer-bsa63.md)

---

## 1. Dual-Store Architecture Overview (`ADR-0003`)

**CHAKADOLA (`ଚକାଡୋଳା`)** enforces a strict CQRS-style split between its **System of Legal & Spatial Record** and its **Sub-30ms Live Operational Projection**:

1. **System of Record - Cloud SQL for PostgreSQL `16.6` + `PostGIS 3.4.3` (`asia-south1` Mumbai):**
   - Stores all **14 canonical entities (`E-01` through `E-14`)** with strict foreign keys, `GEOGRAPHY(Point, 4326)` GiST spatial indexes, `SELECT ... FOR UPDATE SKIP LOCKED` trauma-bay reservation leases (`F-10`), monthly range partitioning for high-rate `AIS-140` packets (`E-03`), and append-only `DELETE/UPDATE`-blocked database triggers on `merkle_audit_leaves` (`E-12`, `F-09`).
2. **Live Operational Projection - Google Cloud Firestore (`asia-south1`) *(Local parity: Firestore Emulator `:8085` / Redis `7.4` `:6379`)*:**
   - Mirrors active `0–60 minute` incidents, ambulance telemetry, ER soft-locks, and `PM-RAHAT` countdown timers into lightweight denormalized documents containing **zero raw PII**, driving `<30 ms` snapshot updates alongside the Rust `API-18` SSE/WebSocket command bus (`<5 ms`).

---

## 2. Entity-Relationship Diagram (`E-01` through `E-14`)

```mermaid
erDiagram
    CRASH_INCIDENT ||--o{ KINEMATIC_MOI_EVIDENCE : "E-01 -> E-02"
    CRASH_INCIDENT ||--o{ AIS140_PACKET_LOG : "E-01 -> E-03"
    CRASH_INCIDENT ||--o{ TRIAGE_ASSESSMENT : "E-01 -> E-04"
    CRASH_INCIDENT ||--o{ ROUTING_DECISION : "E-01 -> E-08"
    CRASH_INCIDENT ||--o{ GOOD_SAMARITAN_POA_TOKEN : "E-01 -> E-10"
    CRASH_INCIDENT ||--o| PM_RAHAT_PREAUTH_CASE : "E-01 -> E-11"
    CRASH_INCIDENT ||--|{ MERKLE_AUDIT_LEAF : "E-01 -> E-12"
    CRASH_INCIDENT ||--|{ DPDP_EMERGENCY_LOG : "E-01 -> E-13"
    CRASH_INCIDENT ||--o{ AMBULANCE_UNIT : "assigned_incident_id (E-07)"

    HOSPITAL_FACILITY_TPL ||--|| BLOOD_STOCK_SNAPSHOT : "E-05 -> E-06"
    HOSPITAL_FACILITY_TPL ||--o{ ROUTING_DECISION : "selected / pitstop / euclidean (E-08)"
    HOSPITAL_FACILITY_TPL ||--o{ AMBULANCE_UNIT : "target / pitstop (E-07)"

    AMBULANCE_UNIT ||--o{ GOOD_SAMARITAN_POA_TOKEN : "emt_unit_id (E-10)"
    AMBULANCE_UNIT ||--o{ GREEN_CORRIDOR_SIGNAL_LEASE : "E-07 -> E-14"

    CRASH_INCIDENT {
        uuid incident_id PK
        timestamptz detected_at_utc
        boolean ntp_synced
        geography_point geom_point
        varchar chainage_nh
        text_array trigger_sources
        jsonb moi_vector
        varchar predicted_iss_tier
        varchar status
        char64 merkle_root_hash
    }
    KINEMATIC_MOI_EVIDENCE {
        uuid evidence_id PK
        uuid incident_id FK
        numeric delta_v_kmh
        numeric peak_g
        boolean rollover_flag
        boolean ejection_flag
        boolean fire_smoke_flag
        boolean entrapment_flag
        bytea offending_vrn_anpr
        text redacted_clip_gcs_uri
        char64 sha256_digest
    }
    AIS140_PACKET_LOG {
        bigint packet_id PK
        timestamptz received_at_utc PK
        uuid incident_id FK
        varchar imei
        bytea vrn
        varchar packet_type
        smallint alert_id
        double lat
        double lon
        numeric speed_kmh
        integer cell_id
        integer lac
        char64 raw_frame_hash
    }
    TRIAGE_ASSESSMENT {
        uuid triage_id PK
        uuid incident_id FK
        varchar airway_status
        boolean hemorrhage_severe
        boolean gcs_proxy_unconscious
        boolean entrapped
        numeric shock_index_est
        jsonb syndromic_vector
        varchar language_code
        text transcript_redacted
    }
    HOSPITAL_FACILITY_TPL {
        varchar hfr_id PK
        varchar name
        varchar district
        geography_point geom_point
        boolean pm_rahat_empanelled
        varchar tpl_tier
        boolean ct_functional
        boolean neurosurgeon_on_call
        boolean ortho_on_call
        smallint icu_ventilators_free
        boolean ot_available
        timestamptz last_heartbeat_at
    }
    BLOOD_STOCK_SNAPSHOT {
        varchar facility_id PK_FK
        smallint o_neg_prbc_units
        smallint a_pos_prbc
        smallint b_pos_prbc
        smallint ffp_units
        timestamptz synced_at
    }
    AMBULANCE_UNIT {
        varchar unit_id PK
        varchar unit_class
        geography_point current_geom
        varchar status
        uuid assigned_incident_id FK
        varchar target_hfr_id FK
        varchar pitstop_hfr_id FK
        integer eta_seconds
    }
    ROUTING_DECISION {
        uuid decision_id PK
        uuid incident_id FK
        varchar euclidean_nearest_hfr FK
        varchar selected_optimal_hfr FK
        varchar stabilize_pitstop_hfr FK
        numeric survival_prob_euclidean
        numeric survival_prob_chakadola
        text_array bypass_reasons
        timestamptz soft_lock_expires_at
    }
    RAKSHAK_RESPONDER {
        varchar rakshak_id PK
        varchar district
        geography_point base_geom
        text_array languages
        varchar active_status
        integer completed_assists_count
        bytea contact_cipher_aes256
    }
    GOOD_SAMARITAN_POA_TOKEN {
        uuid poa_token_id PK
        uuid incident_id FK
        char64 ephemeral_pubkey_hash
        varchar emt_unit_id FK
        varchar handover_geohash7
        varchar emt_ed25519_sig
        boolean rah_veer_eligible
        boolean claimed_via_pfms
    }
    PM_RAHAT_PREAUTH_CASE {
        uuid case_id PK
        uuid incident_id FK
        varchar tms_patient_reg_id
        varchar edar_victim_id
        varchar jurisdiction_ps_code
        varchar mvaf_account_bucket
        varchar vahan_insurer_code
        timestamptz deadline_24h_48h_utc
        timestamptz police_verified_at
        integer cap_inr
    }
    MERKLE_AUDIT_LEAF {
        bigint leaf_index PK
        uuid incident_id FK
        varchar event_type
        char64 payload_sha256
        char64 prev_root_hash
        char64 new_root_hash
        varchar ed25519_node_sig
        text bsa_sec63_cert_uri
    }
    DPDP_EMERGENCY_LOG {
        uuid log_id PK
        uuid incident_id FK
        varchar legal_basis
        timestamptz invoked_at
        varchar abdm_consent_artefact_id
        timestamptz auto_purge_scheduled_at
    }
    GREEN_CORRIDOR_SIGNAL_LEASE {
        uuid lease_id PK
        varchar ambulance_id FK
        varchar junction_id
        varchar phase_requested
        timestamptz granted_at
        smallint ttl_seconds
    }
```

---

## 3. Complete PostgreSQL `16` + `PostGIS 3.4` DDL (`E-01` through `E-14`)

The DDL below is directly executable in `migrations/0001_chakadola_core.sql` via `sqlx migrate run`:

```sql
-- ============================================================================
-- CHAKADOLA (ଚକାଡୋଳା) Canonical PostgreSQL 16 + PostGIS 3.4 Schema (E-01..E-14)
-- Region: GCP asia-south1 (Mumbai) | Encoding: UTF8 | Timezone: UTC
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- E-01: CrashIncident - Master Golden-Hour Incident Lifecycle Record
-- ----------------------------------------------------------------------------
CREATE TABLE crash_incidents (
    incident_id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    detected_at_utc      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ntp_synced           BOOLEAN NOT NULL DEFAULT TRUE,
    geom_point           GEOGRAPHY(Point, 4326) NOT NULL,
    chainage_nh          VARCHAR(64) NOT NULL, -- e.g. 'NH-16 Km 364+200 LHS (Tangi)'
    trigger_sources      TEXT[] NOT NULL CHECK (cardinality(trigger_sources) >= 1),
    moi_vector           JSONB NOT NULL DEFAULT '{}'::jsonb,
    predicted_iss_tier   VARCHAR(24) NOT NULL DEFAULT 'MODERATE_9_15'
                         CHECK (predicted_iss_tier IN ('MINOR_1_8', 'MODERATE_9_15', 'SEVERE_16_24', 'CRITICAL_25_PLUS')),
    status               VARCHAR(32) NOT NULL DEFAULT 'DETECTED'
                         CHECK (status IN (
                             'DETECTED', 'RAKSHAK_MOBILIZED', 'TRIAGED',
                             'AMBULANCE_EN_ROUTE', 'PITSTOP_STABILIZING',
                             'ER_ADMITTED', 'PM_RAHAT_VERIFIED', 'CLOSED', 'CANCELLED_FALSE_ALARM'
                         )),
    merkle_root_hash     CHAR(64) NOT NULL,
    updated_at_utc       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_crash_incidents_geom ON crash_incidents USING GIST (geom_point);
CREATE INDEX idx_crash_incidents_active_status ON crash_incidents (status, detected_at_utc DESC)
    WHERE status NOT IN ('CLOSED', 'CANCELLED_FALSE_ALARM');

-- ----------------------------------------------------------------------------
-- E-02: KinematicMOIEvidence - Vision / Edge Sensor Crash Telemetry
-- ----------------------------------------------------------------------------
CREATE TABLE kinematic_moi_evidence (
    evidence_id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    incident_id           UUID NOT NULL REFERENCES crash_incidents(incident_id) ON DELETE RESTRICT,
    camera_or_sensor_id   VARCHAR(64) NOT NULL,
    delta_v_kmh           NUMERIC(5,2) NOT NULL CHECK (delta_v_kmh >= 0 AND delta_v_kmh <= 300),
    peak_g                NUMERIC(5,2) NOT NULL CHECK (peak_g >= 0 AND peak_g <= 150),
    rollover_flag         BOOLEAN NOT NULL DEFAULT FALSE,
    ejection_flag         BOOLEAN NOT NULL DEFAULT FALSE,
    fire_smoke_flag       BOOLEAN NOT NULL DEFAULT FALSE,
    entrapment_flag       BOOLEAN NOT NULL DEFAULT FALSE,
    offending_vrn_anpr    BYTEA, -- AES-256-GCM encrypted VRN for VAHAN / eDAR lookup (RESTRICTED_ENCRYPTED)
    redacted_clip_gcs_uri TEXT NOT NULL, -- Face & bystander plate blurred in RAM prior to upload
    sha256_digest         CHAR(64) NOT NULL UNIQUE,
    captured_at_utc       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_moi_evidence_incident ON kinematic_moi_evidence (incident_id);

-- ----------------------------------------------------------------------------
-- E-03: AIS140PacketLog - High-Rate Commercial VLTD Frames (Monthly Partitioned)
-- ----------------------------------------------------------------------------
CREATE TABLE ais140_packet_logs (
    packet_id        BIGINT GENERATED ALWAYS AS IDENTITY,
    received_at_utc  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    incident_id      UUID REFERENCES crash_incidents(incident_id) ON DELETE SET NULL,
    imei             VARCHAR(16) NOT NULL CHECK (imei ~ '^[0-9]{15}$'),
    vrn              BYTEA NOT NULL, -- AES-256-GCM encrypted vehicle registration number
    packet_type      VARCHAR(12) NOT NULL CHECK (packet_type IN ('PVT', 'EPB', 'ALT', 'HBT')),
    alert_id         SMALLINT NOT NULL CHECK (alert_id BETWEEN 1 AND 32), -- 10=EA SOS, 19=Tilt/Crash, 13=HarshBrake, 3=BattCut
    lat              DOUBLE PRECISION NOT NULL CHECK (lat BETWEEN 6.0 AND 38.0),
    lon              DOUBLE PRECISION NOT NULL CHECK (lon BETWEEN 68.0 AND 98.0),
    speed_kmh        NUMERIC(5,2) NOT NULL CHECK (speed_kmh >= 0),
    cell_id          INTEGER NOT NULL,
    lac              INTEGER NOT NULL,
    raw_frame_hash   CHAR(64) NOT NULL,
    PRIMARY KEY (packet_id, received_at_utc)
) PARTITION BY RANGE (received_at_utc);

CREATE TABLE ais140_packet_logs_2026_12 PARTITION OF ais140_packet_logs
    FOR VALUES FROM ('2026-12-01 00:00:00+00') TO ('2027-01-01 00:00:00+00');
CREATE TABLE ais140_packet_logs_2027_01 PARTITION OF ais140_packet_logs
    FOR VALUES FROM ('2027-01-01 00:00:00+00') TO ('2027-02-01 00:00:00+00');

CREATE INDEX idx_ais140_alert_time ON ais140_packet_logs (alert_id, received_at_utc DESC)
    WHERE alert_id IN (3, 10, 13, 19);

-- ----------------------------------------------------------------------------
-- E-04: TriageAssessment - Deterministic ATLS / START Clinical State
-- ----------------------------------------------------------------------------
CREATE TABLE triage_assessments (
    triage_id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    incident_id            UUID NOT NULL REFERENCES crash_incidents(incident_id) ON DELETE RESTRICT,
    airway_status          VARCHAR(24) NOT NULL CHECK (airway_status IN ('CLEAR', 'COMPROMISED', 'OBSTRUCTED', 'UNKNOWN')),
    hemorrhage_severe      BOOLEAN NOT NULL DEFAULT FALSE,
    gcs_proxy_unconscious  BOOLEAN NOT NULL DEFAULT FALSE,
    entrapped              BOOLEAN NOT NULL DEFAULT FALSE,
    shock_index_est        NUMERIC(4,2) NOT NULL DEFAULT 0.75 CHECK (shock_index_est BETWEEN 0.20 AND 3.50),
    syndromic_vector       JSONB NOT NULL, -- {"airway":0.9,"bleed":0.8,"tbi":0.85,"spine":0.6,"entrap":0.0}
    language_code          VARCHAR(8) NOT NULL CHECK (language_code IN ('or', 'ta', 'hi', 'en')),
    transcript_redacted    TEXT, -- PII-stripped clinical transcript
    assessed_at_utc        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_triage_incident ON triage_assessments (incident_id, assessed_at_utc DESC);

-- ----------------------------------------------------------------------------
-- E-05: HospitalFacilityTPL - Static ABDM HFR + Dynamic CoERS TPL Capability
-- ----------------------------------------------------------------------------
CREATE TABLE hospital_facilities_tpl (
    hfr_id                VARCHAR(32) PRIMARY KEY, -- Official ABDM Health Facility Registry ID
    name                  VARCHAR(160) NOT NULL,
    district              VARCHAR(64) NOT NULL,
    geom_point            GEOGRAPHY(Point, 4326) NOT NULL,
    pm_rahat_empanelled   BOOLEAN NOT NULL DEFAULT TRUE,
    tpl_tier              VARCHAR(16) NOT NULL CHECK (tpl_tier IN ('LEVEL_1', 'LEVEL_2', 'LEVEL_3', 'LEVEL_4_CHC')),
    ct_functional         BOOLEAN NOT NULL DEFAULT FALSE,
    neurosurgeon_on_call  BOOLEAN NOT NULL DEFAULT FALSE,
    ortho_on_call         BOOLEAN NOT NULL DEFAULT FALSE,
    icu_ventilators_free  SMALLINT NOT NULL DEFAULT 0 CHECK (icu_ventilators_free >= 0),
    ot_available          BOOLEAN NOT NULL DEFAULT FALSE,
    last_heartbeat_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_hospital_tpl_geom ON hospital_facilities_tpl USING GIST (geom_point);
CREATE INDEX idx_hospital_tpl_capable ON hospital_facilities_tpl (tpl_tier, ct_functional, icu_ventilators_free);

-- ----------------------------------------------------------------------------
-- E-06: BloodStockSnapshot - e-RaktKosh ABDM UHI (nic2008:86906) Live Cache
-- ----------------------------------------------------------------------------
CREATE TABLE blood_stock_snapshots (
    facility_id       VARCHAR(32) PRIMARY KEY REFERENCES hospital_facilities_tpl(hfr_id) ON DELETE CASCADE,
    o_neg_prbc_units  SMALLINT NOT NULL DEFAULT 0 CHECK (o_neg_prbc_units >= 0),
    a_pos_prbc        SMALLINT NOT NULL DEFAULT 0 CHECK (a_pos_prbc >= 0),
    b_pos_prbc        SMALLINT NOT NULL DEFAULT 0 CHECK (b_pos_prbc >= 0),
    ffp_units         SMALLINT NOT NULL DEFAULT 0 CHECK (ffp_units >= 0),
    synced_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- E-07: AmbulanceUnit - 108 EMAS BLS/ALS & CoERS VEERA Extrication Fleet
-- ----------------------------------------------------------------------------
CREATE TABLE ambulance_units (
    unit_id               VARCHAR(32) PRIMARY KEY, -- e.g. 'OD-108-ALS-042' or 'OD-VEERA-003'
    unit_class            VARCHAR(12) NOT NULL CHECK (unit_class IN ('BLS', 'ALS', 'VEERA')),
    current_geom          GEOGRAPHY(Point, 4326) NOT NULL,
    status                VARCHAR(24) NOT NULL DEFAULT 'AVAILABLE'
                          CHECK (status IN ('AVAILABLE', 'DISPATCHED', 'ON_SCENE', 'PITSTOP_HOLD', 'EN_ROUTE_HOSPITAL', 'OFF_DUTY')),
    assigned_incident_id  UUID REFERENCES crash_incidents(incident_id) ON DELETE SET NULL,
    target_hfr_id         VARCHAR(32) REFERENCES hospital_facilities_tpl(hfr_id),
    pitstop_hfr_id        VARCHAR(32) REFERENCES hospital_facilities_tpl(hfr_id),
    eta_seconds           INTEGER CHECK (eta_seconds >= 0),
    updated_at_utc        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_ambulance_geom_status ON ambulance_units USING GIST (current_geom) WHERE status = 'AVAILABLE';

-- ----------------------------------------------------------------------------
-- E-08: RoutingDecision - Auditable Capacitated Survival Solver Output
-- ----------------------------------------------------------------------------
CREATE TABLE routing_decisions (
    decision_id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    incident_id              UUID NOT NULL REFERENCES crash_incidents(incident_id) ON DELETE RESTRICT,
    euclidean_nearest_hfr    VARCHAR(32) NOT NULL REFERENCES hospital_facilities_tpl(hfr_id),
    selected_optimal_hfr     VARCHAR(32) NOT NULL REFERENCES hospital_facilities_tpl(hfr_id),
    stabilize_pitstop_hfr    VARCHAR(32) REFERENCES hospital_facilities_tpl(hfr_id),
    survival_prob_euclidean  NUMERIC(5,4) NOT NULL CHECK (survival_prob_euclidean BETWEEN 0 AND 1),
    survival_prob_chakadola  NUMERIC(5,4) NOT NULL CHECK (survival_prob_chakadola BETWEEN 0 AND 1),
    bypass_reasons           TEXT[] NOT NULL DEFAULT '{}',
    soft_lock_expires_at     TIMESTAMPTZ NOT NULL,
    decided_at_utc           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_routing_decisions_incident ON routing_decisions (incident_id, decided_at_utc DESC);

-- ----------------------------------------------------------------------------
-- E-09: RakshakResponder - Certified Odisha Community First Responders
-- ----------------------------------------------------------------------------
CREATE TABLE rakshak_responders (
    rakshak_id               VARCHAR(32) PRIMARY KEY,
    district                 VARCHAR(64) NOT NULL,
    base_geom                GEOGRAPHY(Point, 4326) NOT NULL,
    languages                TEXT[] NOT NULL DEFAULT ARRAY['or'],
    active_status            VARCHAR(16) NOT NULL DEFAULT 'ACTIVE' CHECK (active_status IN ('ACTIVE', 'BUSY', 'INACTIVE')),
    completed_assists_count  INTEGER NOT NULL DEFAULT 0 CHECK (completed_assists_count >= 0),
    contact_cipher_aes256    BYTEA NOT NULL -- Encrypted push/WhatsApp dispatch endpoint; never exposed to UI/police
);

CREATE INDEX idx_rakshak_geom_active ON rakshak_responders USING GIST (base_geom) WHERE active_status = 'ACTIVE';

-- ----------------------------------------------------------------------------
-- E-10: GoodSamaritanPoAToken - Zero-PII Ed25519 Rah-Veer Proof-of-Assistance
-- ----------------------------------------------------------------------------
CREATE TABLE good_samaritan_poa_tokens (
    poa_token_id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    incident_id            UUID NOT NULL REFERENCES crash_incidents(incident_id) ON DELETE RESTRICT,
    ephemeral_pubkey_hash  CHAR(64) NOT NULL UNIQUE, -- SHA-256(pk_B); ZERO name/phone/address!
    emt_unit_id            VARCHAR(32) NOT NULL REFERENCES ambulance_units(unit_id),
    handover_geohash7      VARCHAR(7) NOT NULL,
    emt_ed25519_sig        VARCHAR(128) NOT NULL, -- Hex-encoded 64-byte Ed25519 signature
    rah_veer_eligible      BOOLEAN NOT NULL DEFAULT FALSE,
    claimed_via_pfms       BOOLEAN NOT NULL DEFAULT FALSE,
    minted_at_utc          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- E-11: PMRahatPreAuthCase - Gazette S.O. 2489(E) eDAR <-> NHA TMS 2.0 Bridge
-- ----------------------------------------------------------------------------
CREATE TABLE pm_rahat_preauth_cases (
    case_id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    incident_id            UUID NOT NULL UNIQUE REFERENCES crash_incidents(incident_id) ON DELETE RESTRICT,
    tms_patient_reg_id     VARCHAR(48) NOT NULL UNIQUE,
    edar_victim_id         VARCHAR(48) UNIQUE, -- Populated on Police SHO 1-tap sign-off
    jurisdiction_ps_code   VARCHAR(32) NOT NULL,
    mvaf_account_bucket    VARCHAR(20) NOT NULL CHECK (mvaf_account_bucket IN ('INSURED', 'HIT_AND_RUN', 'UNINSURED')),
    vahan_insurer_code     VARCHAR(32),
    deadline_24h_48h_utc   TIMESTAMPTZ NOT NULL,
    police_verified_at     TIMESTAMPTZ,
    cap_inr                INTEGER NOT NULL DEFAULT 150000 CHECK (cap_inr = 150000),
    case_status            VARCHAR(28) NOT NULL DEFAULT 'PROVISIONAL_STABILIZATION'
                           CHECK (case_status IN ('PROVISIONAL_STABILIZATION', 'POLICE_VERIFIED_ACTIVE', 'DC_ESCALATED_T18H', 'DISCHARGED_SETTLED'))
);

CREATE INDEX idx_pm_rahat_pending_deadline ON pm_rahat_preauth_cases (deadline_24h_48h_utc)
    WHERE police_verified_at IS NULL;

-- ----------------------------------------------------------------------------
-- E-12: MerkleAuditLeaf - Append-Only RFC 6962 Ledger & BSA 2023 Sec 63 Chain
-- ----------------------------------------------------------------------------
CREATE TABLE merkle_audit_leaves (
    leaf_index         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    incident_id        UUID NOT NULL REFERENCES crash_incidents(incident_id) ON DELETE RESTRICT,
    event_type         VARCHAR(40) NOT NULL CHECK (event_type IN (
                           'T0_CRASH_DETECTED', 'T1_RAKSHAK_ARRIVED', 'T2_108_DISPATCHED',
                           'T2B_POA_HANDSHAKE_MINTED', 'T3_ER_SOFTLOCK_ADMITTED', 'T4_EDAR_POLICE_VERIFIED',
                           'HOSPITAL_DIVERSION_LOGGED'
                       )),
    payload_sha256     CHAR(64) NOT NULL,
    prev_root_hash     CHAR(64) NOT NULL,
    new_root_hash      CHAR(64) NOT NULL,
    ed25519_node_sig   VARCHAR(128) NOT NULL,
    bsa_sec63_cert_uri TEXT,
    created_at_utc     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_merkle_leaves_incident ON merkle_audit_leaves (incident_id, leaf_index ASC);

-- Immutability Trigger: Forbid UPDATE or DELETE on merkle_audit_leaves (WORM DB Guarantee)
CREATE OR REPLACE FUNCTION forbid_merkle_mutation() RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'merkle_audit_leaves is an append-only RFC 6962 / BSA Sec 63 WORM ledger';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_immutable_merkle_leaves
    BEFORE UPDATE OR DELETE ON merkle_audit_leaves
    FOR EACH ROW EXECUTE FUNCTION forbid_merkle_mutation();

-- ----------------------------------------------------------------------------
-- E-13: DPDPEmergencyLog - DPDP Act 2023 Section 7(f) Statutory Invocation Log
-- ----------------------------------------------------------------------------
CREATE TABLE dpdp_emergency_logs (
    log_id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    incident_id                UUID NOT NULL REFERENCES crash_incidents(incident_id) ON DELETE RESTRICT,
    legal_basis                VARCHAR(40) NOT NULL DEFAULT 'DPDP_SEC_7F_MEDICAL_EMERGENCY'
                               CHECK (legal_basis = 'DPDP_SEC_7F_MEDICAL_EMERGENCY'),
    invoked_at                 TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    abdm_consent_artefact_id   VARCHAR(64), -- Linked post-stabilization when patient/kin regains capacity
    auto_purge_scheduled_at    TIMESTAMPTZ NOT NULL,
    purged_at                  TIMESTAMPTZ
);

-- ----------------------------------------------------------------------------
-- E-14: GreenCorridorSignalLease - Bounded ATCS Intersection Preemption Lease
-- ----------------------------------------------------------------------------
CREATE TABLE green_corridor_signal_leases (
    lease_id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ambulance_id     VARCHAR(32) NOT NULL REFERENCES ambulance_units(unit_id) ON DELETE CASCADE,
    junction_id      VARCHAR(32) NOT NULL,
    phase_requested  VARCHAR(24) NOT NULL, -- e.g. 'NB_THROUGH_GREEN_EXT'
    granted_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ttl_seconds      SMALLINT NOT NULL DEFAULT 45 CHECK (ttl_seconds BETWEEN 10 AND 90)
);

CREATE INDEX idx_signal_lease_active ON green_corridor_signal_leases (junction_id, granted_at DESC);
```

---

## 4. Firestore Real-Time Document Mirror Schema (`ADR-0003`)

To avoid exposing database credentials or PII while streaming live map movements and ER countdowns at `<30 ms`, `chakadola-ingestor` and `agent-orchestrator` project sanitized operational state into three Firestore collections:

```json
// Collection: live_incidents/{incident_id}
{
  "incident_id": "0193d9c4-7a12-7b40-9e11-44a8b12c9001",
  "status": "AMBULANCE_EN_ROUTE",
  "chainage_nh": "NH-16 Km 364+200 LHS (Tangi)",
  "lat": 20.0481,
  "lon": 85.4712,
  "predicted_iss_tier": "CRITICAL_25_PLUS",
  "trigger_quorum_count": 3,
  "routing": {
    "euclidean_nearest_hfr": "IN0410000182",
    "selected_optimal_hfr": "IN0410000009",
    "stabilize_pitstop_hfr": "IN0410000214",
    "survival_prob_euclidean": 0.31,
    "survival_prob_chakadola": 0.74,
    "soft_lock_expires_at": "2026-12-18T15:35:00Z"
  },
  "pm_rahat": {
    "case_id": "0193d9c4-9901-7c10-a002-91f20e114420",
    "case_status": "POLICE_VERIFIED_ACTIVE",
    "edar_victim_id": "EDAR-OD-2026-88412-V1",
    "deadline_24h_48h_utc": "2026-12-20T15:05:00Z",
    "cap_inr": 150000
  },
  "merkle_root_hash": "8f3c4e91a02d77b618c4590ef12a98b7701d4c3e669a2f08d112b3a9c4e5f701",
  "updated_at_ms": 1797606420118
}
```

- **Other Collections:**
  - `live_hospitals/{hfr_id}`: Mirrors `E-05` + `E-06` (`ct_functional`, `neurosurgeon_on_call`, `icu_ventilators_free`, `o_neg_prbc_units`, `last_heartbeat_at`).
  - `live_ambulances/{unit_id}`: Mirrors `E-07` + `E-14` (`lat`, `lon`, `bearing`, `eta_seconds`, `active_junction_lease`).

---

## 5. Field-by-Field DPDP Act 2023 PII Classification & Retention Schedule

Every field across `E-01..E-14` is tagged with one of four statutory privacy tiers aligned with India's **Digital Personal Data Protection (DPDP) Act, 2023** (`Section 7(f)` Medical Emergency Vital-Interest Basis) and **CERT-In 180-Day Telemetry Directive**:

| Classification Tier | Encryption & Access Control | Entities & Exact Fields Covered | Statutory Retention & Auto-Purge TTL |
| :--- | :--- | :--- | :--- |
| **`PUBLIC`** | TLS 1.3 in transit; AES-256 at rest; visible on operational dashboards & `Sanjaya` GeoJSON. | `E-01` (`chainage_nh`, `geom_point` rounded to `10m` post-close, `predicted_iss_tier`, `status`), `E-05` (all hospital `TPL` capabilities), `E-06` (blood stock counts), `E-08` (routing probabilities & bypass reasons), `E-14` (ATCS signal leases). | Retained indefinitely as anonymized highway safety analytics (`F-15`). |
| **`PSEUDONYMOUS_HASH`** | Unlinkable `SHA-256` / `Ed25519` public digests; zero reverse-lookup table exists! | `E-01` (`merkle_root_hash`), `E-02` (`sha256_digest`), `E-03` (`raw_frame_hash`), `E-10` (`ephemeral_pubkey_hash`, `emt_ed25519_sig`, `handover_geohash7`), `E-12` (all RFC 6962 Merkle hashes & node signatures). | **7 Years** statutory evidentiary retention for `MACT` Motor Accident Claims Tribunals & `PM-RAHAT` NAFU audits (`BSA 2023 Sec 63`). |
| **`VITAL_MEDICAL_SEC7F`** | Processed strictly under `DPDP Act Sec 7(f)` (saving life in medical emergency); scoped RBAC to assigned `108` EMT (`P-02`) and receiving CMO (`P-03`). | `E-04` (`airway_status`, `hemorrhage_severe`, `gcs_proxy_unconscious`, `shock_index_est`, `transcript_redacted`), `E-11` (`tms_patient_reg_id`, `edar_victim_id`), `E-13` (`abdm_consent_artefact_id`). | **30 Days** in CHAKADOLA operational DB (`auto_purge_scheduled_at = invoked_at + INTERVAL '30 days'`), after which clinical records live solely inside hospital `ABDM` EHR & NHA `TMS 2.0`. |
| **`RESTRICTED_ENCRYPTED`** | Envelope-encrypted via `AES-256-GCM` (`Cloud KMS` key `asia-south1`) + faces/bystander plates blurred in RAM prior to GCS WORM write (`F-14`). | `E-02` (`offending_vrn_anpr`, `redacted_clip_gcs_uri`), `E-03` (`imei`, `vrn`, `cell_id`, `lac`), `E-09` (`contact_cipher_aes256`). | Unmatched `E-03` `AIS-140` heartbeat rows auto-dropped after **180 Days** (CERT-In window) via `DROP TABLE ais140_packet_logs_YYYY_MM`; crash-linked evidence retained in GCS WORM per `eDAR` sub-judice lock. |

---

## 6. Database Migration & Seed Strategy (`sqlx` + `uv` Seed Runner)

1. **Single Source of Schema Truth (`crates/chakadola-ingestor/migrations/`):**
   - All DDL changes live in sequential, reversible SQL files (`0001_chakadola_core.up.sql` / `.down.sql`) managed by **`sqlx-cli 0.8.2`**.
   - Rust crates run **`cargo sqlx prepare --workspace`** in CI (`Rustyard 0.18.0`), verifying every SQL query against PostgreSQL `16` + PostGIS types at **compile time** (`0` runtime SQL syntax or column-type crashes).
   - Python `services/agent-orchestrator` reads shared tables via generated `SQLAlchemy 2.0` / `Pydantic 2.10` models validated against the exact same migration snapshot in CI (`just verify-schema`), eliminating dual-migration drift between `sqlx` and `Alembic` (with `LangGraph` state checkpoints isolated in dedicated `langgraph_checkpoints` schema).
2. **Zero-PII Realistic Odisha NH-16 Seed Data (`scripts/seed_nh16_odisha.sql`):**
   - Executed automatically on `just demo` / `docker compose up`, seeding **18 real `ABDM HFR`-aligned facilities along NH-16 Bhubaneswar–Khordha–Tangi–Cuttack** (AIIMS Bhubaneswar, SCB Medical College Cuttack, Capital Hospital, Khordha DHH, Tangi CHC, Balugaon CHC, KIMS, Apollo, AMRI, SUM Ultimate, Ashwini Cuttack, etc.), synthetic `Rakshak` locations, `108` ALS units, and `e-RaktKosh` blood stock snapshots - containing **zero real citizen PII**.
