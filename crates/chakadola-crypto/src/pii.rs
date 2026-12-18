//! Zero-PII guard for Rah-Veer endpoints (DPDP 2023 data minimisation, MoRTH Rah-Veer Cl. 7.1).
//! Any request carrying a bystander name/phone/address-like key is rejected outright.

use serde_json::Value;

/// Keys that must never reach the Rah-Veer pipeline (compared case-insensitively,
/// after stripping `_`/`-`).
const FORBIDDEN: &[&str] = &[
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
    "email",
    "aadhaar",
    "aadhar",
    "pan",
    "dob",
    "dateofbirth",
    "fathername",
    "voterid",
];

/// Returns the offending JSON pointer if any forbidden key is present (recursively).
#[must_use]
pub fn find_pii(value: &Value) -> Option<String> {
    fn walk(v: &Value, path: &str) -> Option<String> {
        match v {
            Value::Object(map) => map.iter().find_map(|(k, child)| {
                let norm: String = k
                    .chars()
                    .filter(|c| *c != '_' && *c != '-')
                    .collect::<String>()
                    .to_lowercase();
                let here = format!("{path}/{k}");
                if FORBIDDEN.contains(&norm.as_str()) {
                    Some(here)
                } else {
                    walk(child, &here)
                }
            }),
            Value::Array(items) => items
                .iter()
                .enumerate()
                .find_map(|(i, child)| walk(child, &format!("{path}/{i}"))),
            _ => None,
        }
    }
    walk(value, "")
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn detects_nested_pii() {
        assert_eq!(
            find_pii(&json!({"a": {"Phone_Number": "9"}})),
            Some("/a/Phone_Number".into())
        );
        assert_eq!(
            find_pii(&json!({"x": [{"full-name": "y"}]})),
            Some("/x/0/full-name".into())
        );
        assert!(find_pii(&json!({"emt_unit_id": "OD-108", "incident_id": "u"})).is_none());
    }
}
