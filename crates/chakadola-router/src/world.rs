//! Live hospital TPL + blood state with 30-minute soft-locks (virtual capacity).

use crate::seed::{Ambulance, BloodStock, Hospital, LatLon, Seed};
use chrono::{DateTime, Duration, Utc};
use serde::Serialize;
use std::collections::{HashMap, HashSet};
use uuid::Uuid;

pub const SOFT_LOCK_MINUTES: i64 = 30;

#[derive(Debug, Clone, Serialize)]
pub struct SoftLock {
    pub soft_lock_id: String,
    pub hfr_id: String,
    pub incident_id: Uuid,
    pub role: String,
    pub o_neg_units: u32,
    pub ventilator: bool,
    pub created_at: DateTime<Utc>,
    pub expires_at: DateTime<Utc>,
}

#[derive(Debug, Clone)]
pub struct HospitalState {
    pub h: Hospital,
    pub blood: BloodStock,
    pub last_heartbeat_at: DateTime<Utc>,
    pub blood_synced_at: DateTime<Utc>,
}

#[derive(Debug, Clone)]
pub struct World {
    pub hospitals: Vec<HospitalState>,
    pub soft_locks: Vec<SoftLock>,
    pub ambulances: Vec<Ambulance>,
    pub ambulance_assignments: HashMap<String, Uuid>,
    pub nh16: Vec<LatLon>,
}

impl World {
    #[must_use]
    pub fn from_seed(seed: &Seed, now: DateTime<Utc>) -> Self {
        let hospitals = seed
            .hospitals
            .iter()
            .map(|h| HospitalState {
                blood: seed
                    .blood_stock
                    .iter()
                    .find(|b| b.facility_id == h.hfr_id)
                    .cloned()
                    .unwrap_or_else(|| BloodStock {
                        facility_id: h.hfr_id.clone(),
                        ..BloodStock::default()
                    }),
                h: h.clone(),
                last_heartbeat_at: now,
                blood_synced_at: now,
            })
            .collect();
        Self {
            hospitals,
            soft_locks: Vec::new(),
            ambulances: seed.ambulances.clone(),
            ambulance_assignments: HashMap::new(),
            nh16: seed.nh16_polyline.clone(),
        }
    }

    pub fn prune_expired(&mut self, now: DateTime<Utc>) {
        self.soft_locks.retain(|l| l.expires_at > now);
        let active_incidents: HashSet<Uuid> =
            self.soft_locks.iter().map(|l| l.incident_id).collect();
        let stale_units: Vec<String> = self
            .ambulance_assignments
            .iter()
            .filter(|(_, inc)| !active_incidents.contains(inc))
            .map(|(u, _)| u.clone())
            .collect();
        for u in stale_units {
            self.ambulance_assignments.remove(&u);
            if let Some(a) = self.ambulances.iter_mut().find(|a| a.unit_id == u) {
                a.status = "AVAILABLE".into();
            }
        }
    }

    #[must_use]
    pub fn is_unit_available_for(&self, a: &Ambulance, incident_id: Uuid) -> bool {
        a.status == "AVAILABLE" || self.ambulance_assignments.get(&a.unit_id) == Some(&incident_id)
    }

    pub fn assign_ambulance(&mut self, unit_id: &str, incident_id: Uuid) {
        if let Some(a) = self.ambulances.iter_mut().find(|a| a.unit_id == unit_id) {
            a.status = "DISPATCHED".into();
            self.ambulance_assignments
                .insert(unit_id.to_string(), incident_id);
        }
    }

    #[must_use]
    pub fn hospital(&self, hfr_id: &str) -> Option<&HospitalState> {
        self.hospitals.iter().find(|h| h.h.hfr_id == hfr_id)
    }

    pub fn hospital_mut(&mut self, hfr_id: &str) -> Option<&mut HospitalState> {
        self.hospitals.iter_mut().find(|h| h.h.hfr_id == hfr_id)
    }

    /// Units/ventilators held by active locks, optionally excluding one incident's locks.
    #[must_use]
    pub fn reserved(&self, hfr_id: &str, now: DateTime<Utc>, exclude: Option<Uuid>) -> (u32, u32) {
        self.soft_locks
            .iter()
            .filter(|l| l.hfr_id == hfr_id && l.expires_at > now && Some(l.incident_id) != exclude)
            .fold((0, 0), |(o, v), l| {
                (o + l.o_neg_units, v + u32::from(l.ventilator))
            })
    }

    /// `(o_neg_available, ventilators_available)` after soft-locks.
    #[must_use]
    pub fn available(
        &self,
        hs: &HospitalState,
        now: DateTime<Utc>,
        exclude: Option<Uuid>,
    ) -> (u32, u32) {
        let (o, v) = self.reserved(&hs.h.hfr_id, now, exclude);
        (
            hs.blood.o_neg_prbc_units.saturating_sub(o),
            hs.h.icu_ventilators_free.saturating_sub(v),
        )
    }

    /// Insert or replace the lock for `(incident, hfr)`; returns the stored lock.
    pub fn upsert_lock(&mut self, mut lock: SoftLock) -> SoftLock {
        if let Some(existing) = self
            .soft_locks
            .iter_mut()
            .find(|l| l.incident_id == lock.incident_id && l.hfr_id == lock.hfr_id)
        {
            lock.soft_lock_id = existing.soft_lock_id.clone();
            *existing = lock.clone();
            return lock;
        }
        self.soft_locks.push(lock.clone());
        lock
    }

    pub fn release_incident(&mut self, incident_id: Uuid) -> usize {
        self.soft_locks.retain(|l| l.incident_id != incident_id);
        let released_units: Vec<String> = self
            .ambulance_assignments
            .iter()
            .filter(|(_, inc)| **inc == incident_id)
            .map(|(u, _)| u.clone())
            .collect();
        for u in &released_units {
            self.ambulance_assignments.remove(u);
            if let Some(a) = self.ambulances.iter_mut().find(|a| a.unit_id == *u) {
                a.status = "AVAILABLE".into();
            }
        }
        released_units.len()
    }
}

#[must_use]
pub fn new_lock(
    hfr_id: &str,
    incident_id: Uuid,
    role: &str,
    o_neg: u32,
    vent: bool,
    now: DateTime<Utc>,
) -> SoftLock {
    SoftLock {
        soft_lock_id: format!(
            "SL-{}",
            Uuid::new_v4().simple().to_string()[..12].to_uppercase()
        ),
        hfr_id: hfr_id.to_string(),
        incident_id,
        role: role.to_string(),
        o_neg_units: o_neg,
        ventilator: vent,
        created_at: now,
        expires_at: now + Duration::minutes(SOFT_LOCK_MINUTES),
    }
}
