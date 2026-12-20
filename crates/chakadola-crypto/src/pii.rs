//! Zero-PII guard for Rah-Veer endpoints (DPDP 2023 data minimisation, MoRTH Rah-Veer Cl. 7.1).
//! Any request carrying a bystander name/phone/address/Aadhaar-like key or embedded PII value
//! is rejected outright before parsing or storage.

use serde_json::Value;

/// Normalized full keys that must never reach the Rah-Veer pipeline.
const FORBIDDEN_KEYS: &[&str] = &[
    "name",
    "fullname",
    "firstname",
    "lastname",
    "bystandername",
    "phone",
    "phonenumber",
    "mobile",
    "mobilenumber",
    "msisdn",
    "contact",
    "address",
    "homeaddress",
    "residentialaddress",
    "email",
    "aadhaar",
    "aadhar",
    "pan",
    "pancard",
    "dob",
    "dateofbirth",
    "fathername",
    "mothername",
    "voterid",
    "bankaccount",
    "ifsc",
    "upi",
];

/// Individual camelCase / snake_case key tokens that indicate personal identity or contact details.
const FORBIDDEN_TOKENS: &[&str] = &[
    "name",
    "surname",
    "phone",
    "mobile",
    "msisdn",
    "whatsapp",
    "telegram",
    "contact",
    "address",
    "street",
    "pincode",
    "zipcode",
    "postal",
    "email",
    "gmail",
    "aadhaar",
    "aadhar",
    "uidai",
    "pancard",
    "voterid",
    "voter",
    "passport",
    "bank",
    "dob",
    "birthdate",
    "ifsc",
    "upi",
];

fn split_identifier_tokens(key: &str) -> Vec<String> {
    let mut tokens = Vec::new();
    let mut cur = String::new();
    let mut prev_lower = false;
    for ch in key.chars() {
        if !ch.is_ascii_alphanumeric() {
            if !cur.is_empty() {
                tokens.push(std::mem::take(&mut cur));
            }
            prev_lower = false;
            continue;
        }
        if ch.is_ascii_uppercase() && prev_lower && !cur.is_empty() {
            tokens.push(std::mem::take(&mut cur));
        }
        prev_lower = ch.is_ascii_lowercase();
        cur.push(ch.to_ascii_lowercase());
    }
    if !cur.is_empty() {
        tokens.push(cur);
    }
    tokens
}

fn key_is_exempt_crypto_or_id(norm_key: &str) -> bool {
    norm_key.ends_with("hex")
        || norm_key.ends_with("sig")
        || norm_key.ends_with("hash")
        || norm_key.contains("geohash")
        || norm_key.contains("timestamp")
}

fn is_indian_mobile_10(digits: &str) -> bool {
    digits.len() == 10
        && digits.bytes().all(|b| b.is_ascii_digit())
        && matches!(digits.as_bytes()[0], b'6'..=b'9')
}

fn is_pan_token(tok: &str) -> bool {
    let b = tok.as_bytes();
    b.len() == 10
        && b[..5].iter().all(u8::is_ascii_alphabetic)
        && b[5..9].iter().all(u8::is_ascii_digit)
        && b[9].is_ascii_alphabetic()
}

fn string_contains_embedded_pii(raw: &str) -> bool {
    let s = raw.trim();
    if s.len() < 6 {
        return false;
    }
    // Canonical UUIDs and ABDM HFR facility IDs (`^IN\d{10}$`) are non-PII system identifiers.
    if uuid::Uuid::parse_str(s).is_ok() {
        return false;
    }
    if s.len() == 12 && s.starts_with("IN") && s[2..].bytes().all(|b| b.is_ascii_digit()) {
        return false;
    }
    // Email pattern: local@domain.tld
    if let Some(at) = s.find('@') {
        let (lhs, rhs) = (&s[..at], &s[at + 1..]);
        if !lhs.is_empty()
            && !lhs.contains(' ')
            && rhs.contains('.')
            && !rhs.starts_with('.')
            && !rhs.ends_with('.')
        {
            return true;
        }
    }
    // Income-tax PAN token (`ABCDE1234F`).
    for word in s.split(|c: char| !c.is_ascii_alphanumeric()) {
        if is_pan_token(word) {
            return true;
        }
    }
    // Check whitespace/punctuation-delimited runs of digits for Indian mobile (10d starting 6..9,
    // 0-prefixed 11d, +91/91-prefixed 12d, or 5+5 grouped) or Aadhaar (12d contiguous or 4-4-4).
    let cleaned: String = s
        .chars()
        .map(|c| {
            if c.is_ascii_digit() || c == '+' {
                c
            } else {
                ' '
            }
        })
        .collect();
    let runs: Vec<&str> = cleaned.split_whitespace().collect();
    for run in &runs {
        let digits = run.strip_prefix("+91").unwrap_or(run);
        let digits = digits.strip_prefix('+').unwrap_or(digits);
        if digits.bytes().all(|b| b.is_ascii_digit()) {
            if is_indian_mobile_10(digits) {
                return true;
            }
            if digits.len() == 11
                && digits.as_bytes()[0] == b'0'
                && is_indian_mobile_10(&digits[1..])
            {
                return true;
            }
            if digits.len() == 12 && !matches!(digits.as_bytes()[0], b'0' | b'1') {
                return true;
            }
        }
    }
    // 5+5 grouped Indian mobile (`98765 43210`, `98765-43210`, `+91 98765 43210`, `0 98765 43210`).
    for win in runs.windows(2) {
        let g0 = win[0]
            .strip_prefix("+91")
            .or_else(|| win[0].strip_prefix('0'))
            .unwrap_or(win[0]);
        let g1 = win[1];
        if g0.len() == 5
            && g1.len() == 5
            && g0.bytes().all(|b| b.is_ascii_digit())
            && g1.bytes().all(|b| b.is_ascii_digit())
            && matches!(g0.as_bytes()[0], b'6'..=b'9')
        {
            return true;
        }
        // `+91` or `0` separated from a 10-digit mobile (`+91 9876543210`).
        if matches!(win[0], "+91" | "91" | "0") && is_indian_mobile_10(g1) {
            return true;
        }
    }
    for win in runs.windows(3) {
        if win
            .iter()
            .all(|g| g.len() == 4 && g.bytes().all(|b| b.is_ascii_digit()))
            && !matches!(win[0].as_bytes()[0], b'0' | b'1')
        {
            return true;
        }
    }
    false
}

/// Returns the offending JSON pointer if any forbidden PII key or embedded PII value is present.
#[must_use]
pub fn find_pii(value: &Value) -> Option<String> {
    fn walk(v: &Value, path: &str, key_norm: &str) -> Option<String> {
        match v {
            Value::Object(map) => map.iter().find_map(|(k, child)| {
                let norm: String = k
                    .chars()
                    .filter(|c| c.is_ascii_alphanumeric())
                    .collect::<String>()
                    .to_lowercase();
                let tokens = split_identifier_tokens(k);
                let here = format!("{path}/{k}");
                if FORBIDDEN_KEYS.contains(&norm.as_str())
                    || tokens
                        .iter()
                        .any(|t| FORBIDDEN_TOKENS.contains(&t.as_str()))
                {
                    Some(here)
                } else {
                    walk(child, &here, &norm)
                }
            }),
            Value::Array(items) => items
                .iter()
                .enumerate()
                .find_map(|(i, child)| walk(child, &format!("{path}/{i}"), key_norm)),
            Value::String(s) => {
                if !key_is_exempt_crypto_or_id(key_norm) && string_contains_embedded_pii(s) {
                    Some(path.to_string())
                } else {
                    None
                }
            }
            _ => None,
        }
    }
    walk(value, "", "")
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn detects_nested_compound_and_embedded_pii() {
        assert_eq!(
            find_pii(&json!({"a": {"Phone_Number": "9"}})),
            Some("/a/Phone_Number".into())
        );
        assert_eq!(
            find_pii(&json!({"x": [{"full-name": "y"}]})),
            Some("/x/0/full-name".into())
        );
        assert_eq!(
            find_pii(&json!({"bystander_phone": "9876543210"})),
            Some("/bystander_phone".into())
        );
        assert_eq!(
            find_pii(&json!({"aadhaarNumber": "234567890123"})),
            Some("/aadhaarNumber".into())
        );
        assert_eq!(
            find_pii(&json!({"note": "reach me at 9876543210"})),
            Some("/note".into())
        );
        assert_eq!(
            find_pii(&json!({"note": "helper@example.in"})),
            Some("/note".into())
        );
        assert_eq!(
            find_pii(&json!({"bystander_nonce": "call-9876543210-now"})),
            Some("/bystander_nonce".into())
        );
        assert_eq!(
            find_pii(&json!({"note": "diary 09437012345"})),
            Some("/note".into())
        );
        assert_eq!(
            find_pii(&json!({"note": "+91 98765 43210"})),
            Some("/note".into())
        );
        assert_eq!(
            find_pii(&json!({"note": "98765-43210"})),
            Some("/note".into())
        );
        assert!(
            find_pii(&json!({
                "emt_unit_id": "OD-108-ALS-042",
                "hfr_id": "IN0410000009",
                "incident_id": "550e8400-e29b-41d4-9716-946655440000",
                "bystander_ephemeral_pubkey_hex": "9876543210987654321098765432109876543210987654321098765432109876",
                "handover_geohash7": "tcfs9xk",
                "handover_timestamp_utc": "2026-12-18T14:58:12Z",
                "pfms_challenge_nonce": "PFMS-CHALLENGE-8842-AB9F"
            }))
            .is_none()
        );
    }
}
