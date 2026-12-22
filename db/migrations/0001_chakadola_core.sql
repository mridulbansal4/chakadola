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
CREATE TABLE IF NOT EXISTS ais140_packet_logs_default PARTITION OF ais140_packet_logs DEFAULT;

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
    kind                  VARCHAR(32) NOT NULL DEFAULT 'GOVT',
    ct_functional         BOOLEAN NOT NULL DEFAULT FALSE,
    neurosurgeon_on_call  BOOLEAN NOT NULL DEFAULT FALSE,
    ortho_on_call         BOOLEAN NOT NULL DEFAULT FALSE,
    icu_ventilators_free  SMALLINT NOT NULL DEFAULT 0 CHECK (icu_ventilators_free >= 0),
    ot_available          BOOLEAN NOT NULL DEFAULT FALSE,
    airway_bay_ready      BOOLEAN NOT NULL DEFAULT TRUE,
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
    emt_unit_id            VARCHAR(64) NOT NULL,
    handover_geohash7      VARCHAR(7) NOT NULL,
    handover_timestamp_utc TIMESTAMPTZ,
    emt_ed25519_sig        VARCHAR(128) NOT NULL, -- Hex-encoded 64-byte Ed25519 signature
    node_ed25519_sig       VARCHAR(128),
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
    receiving_hfr_id       VARCHAR(32) REFERENCES hospital_facilities_tpl(hfr_id),
    tms_patient_reg_id     VARCHAR(48) NOT NULL UNIQUE,
    edar_victim_id         VARCHAR(48) UNIQUE, -- Populated on Police SHO 1-tap sign-off
    sho_officer_id         VARCHAR(64),
    jurisdiction_ps_code   VARCHAR(32) NOT NULL,
    mvaf_account_bucket    VARCHAR(20) NOT NULL CHECK (mvaf_account_bucket IN ('INSURED', 'HIT_AND_RUN', 'UNINSURED')),
    vahan_insurer_code     VARCHAR(32),
    deadline_24h_48h_utc   TIMESTAMPTZ NOT NULL,
    police_verified_at     TIMESTAMPTZ,
    cap_inr                INTEGER NOT NULL DEFAULT 150000 CHECK (cap_inr = 150000),
    case_status            VARCHAR(28) NOT NULL DEFAULT 'PROVISIONAL_STABILIZATION'
                           CHECK (case_status IN (
                               'PROVISIONAL_STABILIZATION',
                               'POLICE_VERIFIED_ACTIVE',
                               'DC_ESCALATED_T18H',
                               'EXPIRED_UNVERIFIED',
                               'DISCHARGED_SETTLED'
                           ))
);

CREATE INDEX idx_pm_rahat_pending_deadline ON pm_rahat_preauth_cases (deadline_24h_48h_utc)
    WHERE police_verified_at IS NULL;

-- ----------------------------------------------------------------------------
-- E-12: MerkleAuditLeaf - Append-Only RFC 6962 Ledger & BSA 2023 Sec 63 Chain
-- (incident_id covers crash_incidents.incident_id and deterministic facility diversion UUIDv5 streams)
-- ----------------------------------------------------------------------------
CREATE TABLE merkle_audit_leaves (
    leaf_index         BIGINT GENERATED BY DEFAULT AS IDENTITY NOT NULL CHECK (leaf_index >= 0),
    incident_id        UUID NOT NULL,
    event_type         VARCHAR(40) NOT NULL CHECK (event_type IN (
                           'T0_CRASH_DETECTED', 'T1_RAKSHAK_ARRIVED', 'T2_108_DISPATCHED',
                           'T2B_POA_HANDSHAKE_MINTED', 'T3_ER_SOFTLOCK_ADMITTED', 'T4_EDAR_POLICE_VERIFIED',
                           'HOSPITAL_DIVERSION_LOGGED'
                       )),
    payload_sha256     CHAR(64) NOT NULL,
    prev_root_hash     CHAR(64) NOT NULL,
    new_root_hash      CHAR(64) NOT NULL UNIQUE,
    ed25519_node_sig   VARCHAR(128) NOT NULL,
    bsa_sec63_cert_uri TEXT,
    created_at_utc     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (incident_id, leaf_index)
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

CREATE TRIGGER trg_immutable_merkle_leaves_truncate
    BEFORE TRUNCATE ON merkle_audit_leaves
    FOR EACH STATEMENT EXECUTE FUNCTION forbid_merkle_mutation();

-- ----------------------------------------------------------------------------
-- E-13: DPDPEmergencyLog - DPDP Act 2023 Section 7(f) Statutory Invocation Log
-- ----------------------------------------------------------------------------
CREATE TABLE dpdp_emergency_logs (
    log_id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    incident_id                UUID NOT NULL UNIQUE REFERENCES crash_incidents(incident_id) ON DELETE RESTRICT,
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
    incident_id      UUID,
    ambulance_id     VARCHAR(64) NOT NULL,
    junction_id      VARCHAR(32) NOT NULL,
    phase_requested  VARCHAR(24) NOT NULL, -- e.g. 'NB_THROUGH_GREEN_EXT'
    granted_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ttl_seconds      SMALLINT NOT NULL DEFAULT 45 CHECK (ttl_seconds BETWEEN 10 AND 90)
);

CREATE INDEX idx_signal_lease_active ON green_corridor_signal_leases (junction_id, granted_at DESC);
