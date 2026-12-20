//! `CHK1` compact SMS body codec for 2G GSM fallback (API-03, ≤160 chars).
//!
//! ```text
//! CHK1|<lat>|<lon>|<peak_g>|<tcn_pct>|<flags>|<unix_ts>|<crc16>
//! CHK1|19.85123|85.33012|9.4|87|03|1797606000|B29E
//! ```
//! * `lat`/`lon`: decimal degrees, 5 dp (~1.1 m), signed.
//! * `peak_g`: peak acceleration in g, 1 dp.
//! * `tcn_pct`: 1D-TCN crash confidence 0..=100 (integer percent).
//! * `flags` (2 hex digits, `0x00..=0x3F`): bit0 = 15 s cancel window elapsed, bit1 = acoustic
//!   crash probability >= 0.5, bit2 = rollover suspected, bit3 = bystander report, bit4 = offline
//!   queued, bit5 = manual SOS; bits 6..7 reserved (must be 0).
//! * `unix_ts`: seconds since epoch (UTC) at trigger time.
//! * `crc16`: CRC-16/CCITT-FALSE (poly 0x1021, init 0xFFFF), 4 upper-case hex digits,
//!   computed over every byte preceding the final `|`.
//!
//! Worst-case length is ~60 chars, well inside one 160-char GSM-7 SMS.

pub const FLAG_CANCEL_WINDOW_ELAPSED: u8 = 0b001;
pub const FLAG_ACOUSTIC_CRASH: u8 = 0b010;
pub const FLAG_ROLLOVER: u8 = 0b100;
pub const FLAG_BYSTANDER: u8 = 0x08;
pub const FLAG_OFFLINE_QUEUED: u8 = 0x10;
pub const FLAG_MANUAL_SOS: u8 = 0x20;
pub const MAX_FLAGS: u8 = 0x3F;

#[derive(Debug, Clone, Copy, PartialEq)]
pub struct SmsSos {
    pub lat: f64,
    pub lon: f64,
    pub peak_g: f64,
    pub tcn_pct: u8,
    pub flags: u8,
    pub unix_ts: i64,
}

#[derive(Debug, Clone, PartialEq, Eq, thiserror::Error)]
pub enum SmsError {
    #[error("body exceeds 160 chars")]
    TooLong,
    #[error("body must start with 'CHK1|' and have 8 '|'-separated fields")]
    BadShape,
    #[error("CRC-16 mismatch (declared {declared:04X}, computed {computed:04X})")]
    Crc { declared: u16, computed: u16 },
    #[error("invalid field '{0}'")]
    BadField(&'static str),
}

/// CRC-16/CCITT-FALSE. Check value for `"123456789"` is `0x29B1`.
#[must_use]
pub fn crc16_ccitt_false(data: &[u8]) -> u16 {
    let mut crc: u16 = 0xFFFF;
    for &b in data {
        crc ^= u16::from(b) << 8;
        for _ in 0..8 {
            crc = if crc & 0x8000 != 0 {
                (crc << 1) ^ 0x1021
            } else {
                crc << 1
            };
        }
    }
    crc
}

#[must_use]
pub fn encode(m: &SmsSos) -> String {
    let body = format!(
        "CHK1|{:.5}|{:.5}|{:.1}|{}|{:02X}|{}",
        m.lat,
        m.lon,
        m.peak_g,
        m.tcn_pct.min(100),
        m.flags & MAX_FLAGS,
        m.unix_ts
    );
    let crc = crc16_ccitt_false(body.as_bytes());
    format!("{body}|{crc:04X}")
}

pub fn decode(s: &str) -> Result<SmsSos, SmsError> {
    let s = s.trim();
    if s.len() > 160 {
        return Err(SmsError::TooLong);
    }
    let cut = s.rfind('|').ok_or(SmsError::BadShape)?;
    let (body, crc_hex) = (&s[..cut], &s[cut + 1..]);
    let f: Vec<&str> = body.split('|').collect();
    if f.len() != 7 || f[0] != "CHK1" || crc_hex.len() != 4 {
        return Err(SmsError::BadShape);
    }
    let declared = u16::from_str_radix(crc_hex, 16).map_err(|_| SmsError::BadField("crc16"))?;
    let computed = crc16_ccitt_false(body.as_bytes());
    if declared != computed {
        return Err(SmsError::Crc { declared, computed });
    }
    let lat: f64 = f[1].parse().map_err(|_| SmsError::BadField("lat"))?;
    let lon: f64 = f[2].parse().map_err(|_| SmsError::BadField("lon"))?;
    if !lat.is_finite()
        || !lon.is_finite()
        || !(-90.0..=90.0).contains(&lat)
        || !(-180.0..=180.0).contains(&lon)
    {
        return Err(SmsError::BadField("lat/lon"));
    }
    let peak_g: f64 = f[3].parse().map_err(|_| SmsError::BadField("peak_g"))?;
    let tcn_pct: u8 = f[4].parse().map_err(|_| SmsError::BadField("tcn_pct"))?;
    let flags = u8::from_str_radix(f[5], 16).map_err(|_| SmsError::BadField("flags"))?;
    if !peak_g.is_finite() || tcn_pct > 100 || !(0.0..=200.0).contains(&peak_g) || flags > MAX_FLAGS
    {
        return Err(SmsError::BadField("range"));
    }
    let unix_ts: i64 = f[6].parse().map_err(|_| SmsError::BadField("unix_ts"))?;
    Ok(SmsSos {
        lat,
        lon,
        peak_g,
        tcn_pct,
        flags,
        unix_ts,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn crc_check_value() {
        assert_eq!(crc16_ccitt_false(b"123456789"), 0x29B1);
    }

    #[test]
    fn round_trip_and_tamper() {
        let m = SmsSos {
            lat: 19.85123,
            lon: 85.33012,
            peak_g: 9.4,
            tcn_pct: 87,
            flags: 0b011,
            unix_ts: 1_797_606_000,
        };
        let s = encode(&m);
        assert!(s.len() <= 160 && s.starts_with("CHK1|"));
        assert_eq!(decode(&s).unwrap(), m);
        let tampered = s.replacen("|87|", "|88|", 1);
        assert!(matches!(decode(&tampered), Err(SmsError::Crc { .. })));
        assert_eq!(decode("hello"), Err(SmsError::BadShape));
        assert_eq!(decode(&"x".repeat(161)), Err(SmsError::TooLong));

        // Extended PWA flags up to 0x3F round-trip cleanly (SEC-06).
        let pwa_sos = SmsSos { flags: 0x3F, ..m };
        let encoded = encode(&pwa_sos);
        assert_eq!(decode(&encoded).unwrap(), pwa_sos);
        assert!(decode("CHK1|19.85123|85.33012|9.4|87|40|1797606000|DF1B").is_err());
    }
}
