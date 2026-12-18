#![allow(clippy::unwrap_used, clippy::expect_used)]
//! Property tests: parser never panics; built frames always round-trip; CHK1 codec round-trips.

use chakadola_ingestor::ais140::{build_epb_frame, parse};
use chakadola_ingestor::sms_codec::{SmsSos, decode, encode};
use proptest::prelude::*;

proptest! {
    #![proptest_config(ProptestConfig { failure_persistence: None, ..ProptestConfig::with_cases(256) })]

    #[test]
    fn parse_never_panics(s in "\\PC{0,200}") {
        let _ = parse(&s);
        let _ = parse(&format!("${s}*00"));
    }

    #[test]
    fn built_frames_round_trip(lat in -89.9f64..89.9, lon in -179.9f64..179.9, speed in 0.0f64..250.0, alert in 0u16..40) {
        let f = build_epb_frame("864209051128491", "OD05AW7721", lat, lon, speed, alert, "18122026", "145812");
        let p = parse(&f).unwrap();
        prop_assert!(p.checksum_valid());
        prop_assert!((p.lat - lat).abs() < 1e-5 && (p.lon - lon).abs() < 1e-5);
        prop_assert_eq!(p.alert_id, alert);
    }

    #[test]
    fn chk1_round_trips(lat in -89.0f64..89.0, lon in -179.0f64..179.0, g in 0.0f64..150.0, tcn in 0u8..=100, flags in 0u8..8, ts in 0i64..4_000_000_000) {
        let m = SmsSos { lat: (lat * 1e5).round() / 1e5, lon: (lon * 1e5).round() / 1e5, peak_g: (g * 10.0).round() / 10.0, tcn_pct: tcn, flags, unix_ts: ts };
        let s = encode(&m);
        prop_assert!(s.len() <= 160);
        let d = decode(&s).unwrap();
        prop_assert!((d.lat - m.lat).abs() < 1e-9 && (d.lon - m.lon).abs() < 1e-9 && (d.peak_g - m.peak_g).abs() < 1e-9);
        prop_assert_eq!((d.tcn_pct, d.flags, d.unix_ts), (m.tcn_pct, m.flags, m.unix_ts));
    }
}
