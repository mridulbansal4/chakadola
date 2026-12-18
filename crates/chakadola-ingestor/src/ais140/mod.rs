//! AIS-140 (MoRTH/ARAI VLTD) ASCII frame support.

pub mod checksum;
pub mod parser;

pub use checksum::{build_epb_frame, seal_frame, xor_checksum};
pub use parser::{Ais140Frame, ParseError, alert_label, is_crash_alert, parse};
