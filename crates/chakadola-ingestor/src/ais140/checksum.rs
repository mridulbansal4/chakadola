//! AIS-140 frame checksum: XOR of every byte strictly between `$` and `*`,
//! rendered as two upper-case hex digits after `*`.

/// XOR checksum over `body` (the bytes between `$` and `*`).
#[must_use]
pub fn xor_checksum(body: &[u8]) -> u8 {
    body.iter().fold(0u8, |acc, b| acc ^ b)
}

/// Wrap a frame body (without `$`/`*`) into a complete, valid frame `$<body>*HH`.
#[must_use]
pub fn seal_frame(body: &str) -> String {
    format!("${body}*{:02X}", xor_checksum(body.as_bytes()))
}

/// Build a valid `$EPB` frame in the CHAKADOLA/Odisha STA field layout (demo + tests).
#[allow(clippy::too_many_arguments)]
#[must_use]
pub fn build_epb_frame(
    imei: &str,
    vrn: &str,
    lat: f64,
    lon: f64,
    speed_kmh: f64,
    alert_id: u16,
    ddmmyyyy: &str,
    hhmmss: &str,
) -> String {
    let (ns, ew) = (
        if lat >= 0.0 { 'N' } else { 'S' },
        if lon >= 0.0 { 'E' } else { 'W' },
    );
    seal_frame(&format!(
        ",EPB,ODSTA140,1.0,EMR,{imei},{vrn},1,{ddmmyyyy},{hhmmss},{:.6},{ns},{:.6},{ew},{speed_kmh:.1},{alert_id},404,73,4182,29110,1",
        lat.abs(),
        lon.abs()
    ))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn openapi_example_body_xor_is_0x67() {
        let body = ",EPB,ODSTA140,1.0,EMR,864209051128491,OD05AW7721,1,18122026,145812,20.048112,N,85.471204,E,78.4,19,404,73,4182,29110,1";
        assert_eq!(xor_checksum(body.as_bytes()), 0x67);
        assert!(seal_frame(body).ends_with("*67"));
    }

    #[test]
    fn xor_identity_properties() {
        assert_eq!(xor_checksum(b""), 0);
        assert_eq!(xor_checksum(b"AA"), 0);
        assert_eq!(xor_checksum(b"A"), b'A');
    }
}
