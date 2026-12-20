//! Zero-copy AIS-140 `$EPB` / `$PVT` ASCII frame parser.
//!
//! Field layout (comma separated, a leading empty field after `$` is tolerated, i.e. both
//! `$,EPB,...` and `$EPB,...` parse):
//!
//! | # | field | example |
//! |---|-------|---------|
//! | 0 | packet type `EPB`/`PVT`/`ALT`/`HBT` | `EPB` |
//! | 1 | vendor id | `ODSTA140` |
//! | 2 | firmware | `1.0` |
//! | 3 | packet status (`EMR`, `NR`, `L`, `H`) | `EMR` |
//! | 4 | IMEI (15 digits) | `864209051128491` |
//! | 5 | vehicle registration (VRN) | `OD05AW7721` |
//! | 6 | GPS fix (`1`/`0`/`A`/`V`) | `1` |
//! | 7 | date `DDMMYYYY` | `18122026` |
//! | 8 | time `HHMMSS` UTC | `145812` |
//! | 9,10 | latitude, `N`/`S` | `20.048112,N` |
//! | 11,12 | longitude, `E`/`W` | `85.471204,E` |
//! | 13 | speed km/h | `78.4` |
//! | 14 | alert id | `19` |
//! | 15..18 | MCC, MNC, LAC, cell id (optional) | `404,73,4182,29110` |
//!
//! Everything borrows from the input — no allocation on the hot path.

use super::checksum::xor_checksum;

#[derive(Debug, Clone, PartialEq)]
pub struct Ais140Frame<'a> {
    pub packet_type: &'a str,
    pub vendor_id: &'a str,
    pub firmware: &'a str,
    pub packet_status: &'a str,
    pub imei: &'a str,
    pub vrn: &'a str,
    pub gps_fix: bool,
    pub date_ddmmyyyy: &'a str,
    pub time_hhmmss: &'a str,
    pub lat: f64,
    pub lon: f64,
    pub speed_kmh: f64,
    pub alert_id: u16,
    pub mcc: Option<u16>,
    pub mnc: Option<u16>,
    pub lac: Option<u32>,
    pub cell_id: Option<u32>,
    pub checksum_declared: u8,
    pub checksum_computed: u8,
}

impl Ais140Frame<'_> {
    #[must_use]
    pub fn checksum_valid(&self) -> bool {
        self.checksum_declared == self.checksum_computed
    }
}

#[derive(Debug, Clone, PartialEq, Eq, thiserror::Error)]
pub enum ParseError {
    #[error("frame must start with '$'")]
    MissingDollar,
    #[error("frame must end with '*HH' checksum")]
    MissingChecksum,
    #[error("checksum is not two hex digits")]
    BadChecksumHex,
    #[error("unsupported packet type '{0}' (expected EPB, PVT, ALT or HBT)")]
    UnsupportedType(String),
    #[error("frame has {0} fields; at least 15 required")]
    TooFewFields(usize),
    #[error("invalid field {field}: '{value}'")]
    BadField { field: &'static str, value: String },
}

/// Alert-id label per AIS-140 / Odisha STA VLTD profile.
#[must_use]
pub fn alert_label(alert_id: u16) -> &'static str {
    match alert_id {
        1 => "LOCATION_UPDATE",
        3 => "MAIN_BATTERY_DISCONNECT",
        10 => "EMERGENCY_SOS_BUTTON",
        13 => "HARSH_BRAKING",
        19 => "COLLISION_TILT_ROLLOVER",
        _ => "OTHER_ALERT",
    }
}

/// Crash-class alerts that create/fuse incidents.
#[must_use]
pub fn is_crash_alert(alert_id: u16) -> bool {
    matches!(alert_id, 10 | 19)
}

fn bad(field: &'static str, value: &str) -> ParseError {
    ParseError::BadField {
        field,
        value: value.chars().take(32).collect(),
    }
}

fn coord(
    value: &str,
    hemi: &str,
    pos: char,
    neg: char,
    max: f64,
    name: &'static str,
) -> Result<f64, ParseError> {
    let v: f64 = value.parse().map_err(|_| bad(name, value))?;
    let signed = match hemi.chars().next() {
        Some(c) if c == pos && hemi.len() == 1 => v,
        Some(c) if c == neg && hemi.len() == 1 => -v,
        _ => return Err(bad(name, hemi)),
    };
    if !v.is_finite() || !(0.0..=max).contains(&v) {
        return Err(bad(name, value));
    }
    Ok(signed)
}

/// Parse a raw ASCII frame (surrounding whitespace / CRLF ignored).
pub fn parse(raw: &str) -> Result<Ais140Frame<'_>, ParseError> {
    let frame = raw.trim();
    let rest = frame.strip_prefix('$').ok_or(ParseError::MissingDollar)?;
    let star = rest.rfind('*').ok_or(ParseError::MissingChecksum)?;
    let (body, tail) = (&rest[..star], &rest[star + 1..]);
    if tail.len() != 2 {
        return Err(ParseError::MissingChecksum);
    }
    let declared = u8::from_str_radix(tail, 16).map_err(|_| ParseError::BadChecksumHex)?;
    let computed = xor_checksum(body.as_bytes());

    let mut f: [&str; 20] = [""; 20];
    let mut n = 0usize;
    let fields = body.strip_prefix(',').unwrap_or(body);
    for part in fields.split(',') {
        if n < f.len() {
            f[n] = part.trim();
        }
        n += 1;
    }
    let packet_type = f[0];
    if !matches!(packet_type, "EPB" | "PVT" | "ALT" | "HBT") {
        return Err(ParseError::UnsupportedType(
            packet_type.chars().take(8).collect(),
        ));
    }
    if n < 15 {
        return Err(ParseError::TooFewFields(n));
    }
    let imei = f[4];
    if imei.len() != 15 || !imei.bytes().all(|b| b.is_ascii_digit()) {
        return Err(bad("imei", imei));
    }
    let vrn = f[5];
    if vrn.is_empty() || vrn.len() > 16 || !vrn.bytes().all(|b| b.is_ascii_alphanumeric()) {
        return Err(bad("vrn", vrn));
    }
    let gps_raw = f[6];
    if !matches!(gps_raw, "0" | "1" | "A" | "V") {
        return Err(bad("gps_fix", gps_raw));
    }
    let date_raw = f[7];
    if date_raw.len() != 8 || !date_raw.bytes().all(|b| b.is_ascii_digit()) {
        return Err(bad("date_ddmmyyyy", date_raw));
    }
    let dd: u16 = date_raw[..2]
        .parse()
        .map_err(|_| bad("date_ddmmyyyy", date_raw))?;
    let mm: u16 = date_raw[2..4]
        .parse()
        .map_err(|_| bad("date_ddmmyyyy", date_raw))?;
    let yyyy: u16 = date_raw[4..8]
        .parse()
        .map_err(|_| bad("date_ddmmyyyy", date_raw))?;
    if !(1..=31).contains(&dd) || !(1..=12).contains(&mm) || !(2000..=2100).contains(&yyyy) {
        return Err(bad("date_ddmmyyyy", date_raw));
    }
    let time_raw = f[8];
    if time_raw.len() != 6 || !time_raw.bytes().all(|b| b.is_ascii_digit()) {
        return Err(bad("time_hhmmss", time_raw));
    }
    let hh: u16 = time_raw[..2]
        .parse()
        .map_err(|_| bad("time_hhmmss", time_raw))?;
    let min: u16 = time_raw[2..4]
        .parse()
        .map_err(|_| bad("time_hhmmss", time_raw))?;
    let ss: u16 = time_raw[4..6]
        .parse()
        .map_err(|_| bad("time_hhmmss", time_raw))?;
    if hh > 23 || min > 59 || ss > 59 {
        return Err(bad("time_hhmmss", time_raw));
    }
    let speed_kmh: f64 = f[13].parse().map_err(|_| bad("speed", f[13]))?;
    if !speed_kmh.is_finite() || !(0.0..=400.0).contains(&speed_kmh) {
        return Err(bad("speed", f[13]));
    }
    let opt = |i: usize| {
        if i < n.min(20) && !f[i].is_empty() {
            Some(f[i])
        } else {
            None
        }
    };
    let parse_u32_dec_or_hex = |s: &str| -> Option<u32> {
        s.parse::<u32>().ok().or_else(|| {
            let hex_part = s
                .strip_prefix("0x")
                .or_else(|| s.strip_prefix("0X"))
                .unwrap_or(s);
            u32::from_str_radix(hex_part, 16).ok()
        })
    };
    let mcc = match opt(15) {
        Some(v) => {
            let parsed: u16 = v.parse().map_err(|_| bad("mcc", v))?;
            if !(1..=999).contains(&parsed) {
                return Err(bad("mcc", v));
            }
            Some(parsed)
        }
        None => None,
    };
    let mnc = match opt(16) {
        Some(v) => {
            let parsed: u16 = v.parse().map_err(|_| bad("mnc", v))?;
            if parsed > 999 {
                return Err(bad("mnc", v));
            }
            Some(parsed)
        }
        None => None,
    };
    let lac = match opt(17) {
        Some(v) => Some(parse_u32_dec_or_hex(v).ok_or_else(|| bad("lac", v))?),
        None => None,
    };
    let cell_id = match opt(18) {
        Some(v) => Some(parse_u32_dec_or_hex(v).ok_or_else(|| bad("cell_id", v))?),
        None => None,
    };
    Ok(Ais140Frame {
        packet_type,
        vendor_id: f[1],
        firmware: f[2],
        packet_status: f[3],
        imei,
        vrn,
        gps_fix: matches!(gps_raw, "1" | "A"),
        date_ddmmyyyy: date_raw,
        time_hhmmss: time_raw,
        lat: coord(f[9], f[10], 'N', 'S', 90.0, "lat")?,
        lon: coord(f[11], f[12], 'E', 'W', 180.0, "lon")?,
        speed_kmh,
        alert_id: f[14].parse().map_err(|_| bad("alert_id", f[14]))?,
        mcc,
        mnc,
        lac,
        cell_id,
        checksum_declared: declared,
        checksum_computed: computed,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::ais140::checksum::{build_epb_frame, seal_frame};

    const BODY: &str = ",EPB,ODSTA140,1.0,EMR,864209051128491,OD05AW7721,1,18122026,145812,20.048112,N,85.471204,E,78.4,19,404,73,4182,29110,1";

    #[test]
    fn parses_openapi_layout() {
        let frame = seal_frame(BODY);
        let p = parse(&frame).unwrap();
        assert_eq!(p.packet_type, "EPB");
        assert_eq!(p.imei, "864209051128491");
        assert_eq!(p.vrn, "OD05AW7721");
        assert!((p.lat - 20.048112).abs() < 1e-9 && (p.lon - 85.471204).abs() < 1e-9);
        assert_eq!(p.alert_id, 19);
        assert_eq!(
            (p.mcc, p.mnc, p.lac, p.cell_id),
            (Some(404), Some(73), Some(4182), Some(29110))
        );
        assert!(p.checksum_valid());
        assert!(is_crash_alert(p.alert_id));
    }

    #[test]
    fn openapi_example_checksum_5a_is_detected_as_wrong() {
        let raw = format!("${BODY}*5A");
        let p = parse(&raw).unwrap();
        assert!(!p.checksum_valid());
        assert_eq!(p.checksum_computed, 0x67);
    }

    #[test]
    fn southern_western_and_no_leading_comma() {
        let f = seal_frame(
            "PVT,V,2.1,NR,864209051128491,KA01AB1234,1,01012027,000000,12.5,S,77.25,W,0,1",
        );
        let p = parse(&f).unwrap();
        assert!(p.lat < 0.0 && p.lon < 0.0);
        assert_eq!(p.cell_id, None);
        assert_eq!(alert_label(p.alert_id), "LOCATION_UPDATE");
    }

    #[test]
    fn rejects_garbage() {
        assert_eq!(parse("EPB,1*00"), Err(ParseError::MissingDollar));
        assert_eq!(parse("$EPB,1"), Err(ParseError::MissingChecksum));
        assert_eq!(parse("$EPB,1*ZZ"), Err(ParseError::BadChecksumHex));
        assert!(matches!(
            parse(&seal_frame("XYZ,1,2")),
            Err(ParseError::UnsupportedType(_))
        ));
        assert!(matches!(
            parse(&seal_frame("EPB,1,2")),
            Err(ParseError::TooFewFields(3))
        ));
        let bad_lat = build_epb_frame(
            "864209051128491",
            "OD05AW7721",
            95.0,
            85.0,
            10.0,
            19,
            "18122026",
            "145812",
        );
        assert!(matches!(
            parse(&bad_lat),
            Err(ParseError::BadField { field: "lat", .. })
        ));
        let bad_imei = seal_frame(&BODY.replace("864209051128491", "12AB"));
        assert!(matches!(
            parse(&bad_imei),
            Err(ParseError::BadField { field: "imei", .. })
        ));
        let bad_date = seal_frame(&BODY.replace("18122026", "BADDATE!"));
        assert!(matches!(
            parse(&bad_date),
            Err(ParseError::BadField {
                field: "date_ddmmyyyy",
                ..
            })
        ));
        let bad_time = seal_frame(&BODY.replace("145812", "999999"));
        assert!(matches!(
            parse(&bad_time),
            Err(ParseError::BadField {
                field: "time_hhmmss",
                ..
            })
        ));
        let bad_lac = seal_frame(&BODY.replace("4182", "ZZZZ"));
        assert!(matches!(
            parse(&bad_lac),
            Err(ParseError::BadField { field: "lac", .. })
        ));
    }

    #[test]
    fn builder_round_trips() {
        let f = build_epb_frame(
            "864209051128491",
            "OD02X9",
            19.85,
            85.33,
            61.0,
            10,
            "18122026",
            "101010",
        );
        let p = parse(&f).unwrap();
        assert!(p.checksum_valid());
        assert_eq!(p.alert_id, 10);
        assert_eq!(alert_label(13), "HARSH_BRAKING");
        assert_eq!(alert_label(3), "MAIN_BATTERY_DISCONNECT");
        assert!(!is_crash_alert(13) && !is_crash_alert(3));

        // Hex LAC / Cell-ID tokens (common in Indian VLTD firmware) parse cleanly.
        let hex_cell = seal_frame(
            ",EPB,ODSTA140,1.0,EMR,864209051128491,OD05AW7721,A,18122026,145812,20.048112,N,85.471204,E,78.4,19,404,73,1A2B,0x71B6,1",
        );
        let ph = parse(&hex_cell).unwrap();
        assert!(ph.gps_fix);
        assert_eq!(ph.lac, Some(0x1A2B));
        assert_eq!(ph.cell_id, Some(0x71B6));
    }
}
