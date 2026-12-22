//! Ledger event types - mirrors the `merkle_audit_leaves.event_type` CHECK list in
//! `db/migrations/0001_chakadola_core.sql`.

use serde::{Deserialize, Serialize};
use std::fmt;
use std::str::FromStr;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum LedgerEventType {
    #[serde(rename = "T0_CRASH_DETECTED")]
    T0CrashDetected,
    #[serde(rename = "T1_RAKSHAK_ARRIVED")]
    T1RakshakArrived,
    #[serde(rename = "T2_108_DISPATCHED")]
    T2AmbulanceDispatched,
    #[serde(rename = "T2B_POA_HANDSHAKE_MINTED")]
    T2bPoaHandshakeMinted,
    #[serde(rename = "T3_ER_SOFTLOCK_ADMITTED")]
    T3ErSoftlockAdmitted,
    #[serde(rename = "T4_EDAR_POLICE_VERIFIED")]
    T4EdarPoliceVerified,
    #[serde(rename = "HOSPITAL_DIVERSION_LOGGED")]
    HospitalDiversionLogged,
}

impl LedgerEventType {
    pub const ALL: [Self; 7] = [
        Self::T0CrashDetected,
        Self::T1RakshakArrived,
        Self::T2AmbulanceDispatched,
        Self::T2bPoaHandshakeMinted,
        Self::T3ErSoftlockAdmitted,
        Self::T4EdarPoliceVerified,
        Self::HospitalDiversionLogged,
    ];

    #[must_use]
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::T0CrashDetected => "T0_CRASH_DETECTED",
            Self::T1RakshakArrived => "T1_RAKSHAK_ARRIVED",
            Self::T2AmbulanceDispatched => "T2_108_DISPATCHED",
            Self::T2bPoaHandshakeMinted => "T2B_POA_HANDSHAKE_MINTED",
            Self::T3ErSoftlockAdmitted => "T3_ER_SOFTLOCK_ADMITTED",
            Self::T4EdarPoliceVerified => "T4_EDAR_POLICE_VERIFIED",
            Self::HospitalDiversionLogged => "HOSPITAL_DIVERSION_LOGGED",
        }
    }
}

impl fmt::Display for LedgerEventType {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(self.as_str())
    }
}

impl FromStr for LedgerEventType {
    type Err = String;
    fn from_str(s: &str) -> Result<Self, Self::Err> {
        Self::ALL
            .into_iter()
            .find(|e| e.as_str() == s)
            .ok_or_else(|| format!("unknown event_type '{s}'"))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn round_trips_all_variants() {
        for e in LedgerEventType::ALL {
            assert_eq!(e.as_str().parse::<LedgerEventType>().unwrap(), e);
            let json = serde_json::to_string(&e).unwrap();
            assert_eq!(json, format!("\"{}\"", e.as_str()));
        }
        assert!("T9_NOPE".parse::<LedgerEventType>().is_err());
    }
}
