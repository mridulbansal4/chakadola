//! Minimal geohash (base32) encoder/decoder.

const BASE32: &[u8; 32] = b"0123456789bcdefghjkmnpqrstuvwxyz";

/// Encode lat/lon to a geohash of `precision` characters (clamped 1..=12; finite clamped coords).
#[must_use]
pub fn encode(lat: f64, lon: f64, precision: usize) -> String {
    let lat = if lat.is_finite() {
        lat.clamp(-90.0, 90.0)
    } else {
        0.0
    };
    let lon = if lon.is_finite() {
        lon.clamp(-180.0, 180.0)
    } else {
        0.0
    };
    let precision = precision.clamp(1, 12);
    let (mut lat_lo, mut lat_hi) = (-90.0f64, 90.0f64);
    let (mut lon_lo, mut lon_hi) = (-180.0f64, 180.0f64);
    let mut out = String::with_capacity(precision);
    let (mut bit, mut ch, mut even) = (0u8, 0usize, true);
    while out.len() < precision {
        if even {
            let mid = (lon_lo + lon_hi) / 2.0;
            if lon >= mid {
                ch = (ch << 1) | 1;
                lon_lo = mid;
            } else {
                ch <<= 1;
                lon_hi = mid;
            }
        } else {
            let mid = (lat_lo + lat_hi) / 2.0;
            if lat >= mid {
                ch = (ch << 1) | 1;
                lat_lo = mid;
            } else {
                ch <<= 1;
                lat_hi = mid;
            }
        }
        even = !even;
        bit += 1;
        if bit == 5 {
            out.push(BASE32[ch] as char);
            bit = 0;
            ch = 0;
        }
    }
    out
}

/// Checked geohash encoder returning `None` if `lat`/`lon` are non-finite or out of WGS84 bounds.
#[must_use]
pub fn try_encode(lat: f64, lon: f64, precision: usize) -> Option<String> {
    if !lat.is_finite()
        || !lon.is_finite()
        || !(-90.0..=90.0).contains(&lat)
        || !(-180.0..=180.0).contains(&lon)
    {
        return None;
    }
    Some(encode(lat, lon, precision))
}

/// Decode a geohash to its cell centre `(lat, lon)`; `None` on empty, >12 chars, or invalid chars.
#[must_use]
pub fn decode(hash: &str) -> Option<(f64, f64)> {
    if hash.is_empty() || hash.len() > 12 {
        return None;
    }
    let (mut lat_lo, mut lat_hi) = (-90.0f64, 90.0f64);
    let (mut lon_lo, mut lon_hi) = (-180.0f64, 180.0f64);
    let mut even = true;
    for c in hash.bytes() {
        let idx = BASE32.iter().position(|&b| b == c.to_ascii_lowercase())?;
        for shift in (0..5).rev() {
            let bit = (idx >> shift) & 1 == 1;
            let (lo, hi) = if even {
                (&mut lon_lo, &mut lon_hi)
            } else {
                (&mut lat_lo, &mut lat_hi)
            };
            let mid = (*lo + *hi) / 2.0;
            if bit {
                *lo = mid;
            } else {
                *hi = mid;
            }
            even = !even;
        }
    }
    Some(((lat_lo + lat_hi) / 2.0, (lon_lo + lon_hi) / 2.0))
}

/// True when `s` is a syntactically valid geohash of exactly `len` chars.
#[must_use]
pub fn is_valid(s: &str, len: usize) -> bool {
    s.len() == len && s.bytes().all(|c| BASE32.contains(&c))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn known_vector() {
        // Classic reference vector (Wikipedia): 57.64911, 10.40744 -> u4pruydqqvj
        assert_eq!(encode(57.64911, 10.40744, 11), "u4pruydqqvj");
    }

    #[test]
    fn round_trip_odisha() {
        let g = encode(20.048112, 85.471204, 7);
        assert!(is_valid(&g, 7));
        let (lat, lon) = decode(&g).unwrap();
        assert!((lat - 20.048112).abs() < 0.001 && (lon - 85.471204).abs() < 0.001);
        assert!(decode("ail").is_none());
        assert!(decode("").is_none());
        assert!(try_encode(f64::NAN, 85.0, 7).is_none());
        assert!(try_encode(95.0, 85.0, 7).is_none());
    }
}
