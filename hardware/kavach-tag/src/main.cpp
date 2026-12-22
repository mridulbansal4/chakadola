/**
 * SPDX-License-Identifier: CERN-OHL-P-2.0
 * CHAKADOLA (ଚକାଡୋଳା) - F-16 Kavach-Tag Embedded Crash Beacon Firmware (C++17)
 *
 * Target MCU: Espressif ESP32-C3-MINI-1-N4 (160 MHz RISC-V, DIO Flash Mode)
 * Sensors:    STMicroelectronics LSM6DS3TR-C (50 Hz 6-axis IMU) + TDK INMP441 (I2S MEMS Mic)
 * Radios:     SIMCom A7670C-LASS + L76K (4G Cat-1 API-03 + 2G AT+CMGS="112" + NavIC/GPS NMEA)
 *             Semtech SX1262 (WPC G.S.R. 564(E) 865.0-867.0 MHz India ISM LoRa SF10/BW125)
 *
 * Wire parity: Matches `crates/chakadola-ingestor/src/sms_codec.rs` byte-for-byte:
 *   CHK1|<lat>|<lon>|<peak_g>|<tcn_pct>|<flags>|<unix_ts>|<crc16>
 */

#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>

#if defined(ARDUINO) && !defined(KAVACH_HOST_SELFTEST)
#include <Arduino.h>
#include <SPI.h>
#include <Wire.h>
#include <driver/i2s.h>
#endif

namespace kavach {

// ---------------------------------------------------------------------------
// 1. Hardware Pinout & Register Map (matches HARDWARE.md §5.1 & kicad_pinout_netlist.json)
// ---------------------------------------------------------------------------
namespace pins {
constexpr uint8_t kI2sLrclk      = 0;   // INMP441 WS
constexpr uint8_t kI2sDin        = 1;   // INMP441 SD (24-bit PCM)
constexpr uint8_t kImuInt1Wake   = 2;   // LSM6DS3TR-C INT1 (RTC GPIO deep-sleep wake)
constexpr uint8_t kLoraDio1      = 3;   // SX1262 DIO1 IRQ (TX_DONE / TIMEOUT)
constexpr uint8_t kSpiSck        = 4;   // SX1262 SCK
constexpr uint8_t kSpiMiso       = 5;   // SX1262 MISO
constexpr uint8_t kSpiMosi       = 6;   // SX1262 MOSI
constexpr uint8_t kLoraNss       = 7;   // SX1262 NSS (active-low)
constexpr uint8_t kI2cSda        = 8;   // LSM6DS3TR-C SDA (400 kHz)
constexpr uint8_t kI2cScl        = 9;   // LSM6DS3TR-C SCL (400 kHz)
constexpr uint8_t kI2sBclk       = 10;  // INMP441 SCK
constexpr uint8_t kSirenStrobe   = 12;  // 105 dB 4 kHz piezo + 3W vermilion strobe MOSFET
constexpr uint8_t kLoraBusy      = 13;  // SX1262 BUSY input
constexpr uint8_t kCancelBtnN    = 18;  // Active-low R-08 15s rider cancel button
constexpr uint8_t kModemPwrkey   = 19;  // A7670C PWRKEY pulse
constexpr uint8_t kModemUartRx   = 20;  // ESP32-C3 RX <- A7670C TXD (115200 8N1)
constexpr uint8_t kModemUartTx   = 21;  // ESP32-C3 TX -> A7670C RXD (115200 8N1)
}  // namespace pins

namespace lsm6ds3 {
constexpr uint8_t kI2cAddr       = 0x6A;
constexpr uint8_t kRegWhoAmI     = 0x0F;
constexpr uint8_t kWhoAmIVal     = 0x6A;
constexpr uint8_t kRegCtrl1Xl    = 0x10;  // 0x34 => 52 Hz ODR, +-16g full-scale
constexpr uint8_t kRegCtrl2G     = 0x11;  // 0x3C => 52 Hz ODR, +-2000 dps full-scale
constexpr uint8_t kRegCtrl3C     = 0x12;  // 0x44 => BDU=1, IF_INC=1
constexpr uint8_t kRegTapCfg     = 0x58;  // Enable slope/wake-up interrupt
constexpr uint8_t kRegWakeUpThs  = 0x5B;  // Wake threshold (>0.3g ride wake)
constexpr uint8_t kRegMd1Cfg     = 0x5E;  // Route WU event to INT1 (GPIO2)
constexpr uint8_t kRegOutXLG     = 0x22;  // 12-byte burst: Gx,Gy,Gz,Ax,Ay,Az
}  // namespace lsm6ds3

// ---------------------------------------------------------------------------
// 2. Canonical 8-Field CHK1 SMS & LoRa Wire Codec (sms_codec.rs byte parity)
// ---------------------------------------------------------------------------
constexpr size_t  kChk1MaxChars             = 160;
constexpr uint8_t kFlagCancelWindowElapsed  = 0x01;  // bit0: 15s R-08 cancel window elapsed
constexpr uint8_t kFlagAcousticCrash        = 0x02;  // bit1: INMP441 acoustic crash >= 0.5
constexpr uint8_t kFlagRollover             = 0x04;  // bit2: rollover / >58 deg sustained tilt
constexpr uint8_t kFlagBystander            = 0x08;  // bit3: Rakshak-Box / bystander trigger
constexpr uint8_t kFlagOfflineQueued        = 0x10;  // bit4: dead-zone store-carry-forward
constexpr uint8_t kFlagManualSos            = 0x20;  // bit5: manual SOS button
constexpr uint8_t kMaxFlags                 = 0x3F;  // bits 6..7 reserved (must be 0)

struct Chk1SosPayload {
  double   lat;       // [-90.0, 90.0], formatted to 5 decimal places (~1.1 m)
  double   lon;       // [-180.0, 180.0], formatted to 5 decimal places
  double   peak_g;    // [0.0, 200.0], formatted to 1 decimal place
  uint8_t  tcn_pct;   // 0..100 integer percent crash gate confidence
  uint8_t  flags;     // 0x00..0x3F bitfield
  int64_t  unix_ts;   // UTC epoch seconds at crash trigger
};

/**
 * CRC-16/CCITT-FALSE (poly 0x1021, init 0xFFFF, refin=false, refout=false, xorout=0x0000).
 * Check value for ASCII "123456789" is 0x29B1.
 */
constexpr uint16_t crc16_ccitt_false(const uint8_t* data, size_t len) noexcept {
  uint16_t crc = 0xFFFFU;
  for (size_t i = 0; i < len; ++i) {
    crc ^= static_cast<uint16_t>(data[i]) << 8U;
    for (uint8_t bit = 0; bit < 8U; ++bit) {
      if ((crc & 0x8000U) != 0U) {
        crc = static_cast<uint16_t>((crc << 1U) ^ 0x1021U);
      } else {
        crc = static_cast<uint16_t>(crc << 1U);
      }
    }
  }
  return crc;
}

inline uint16_t crc16_ccitt_false_str(const char* ascii) noexcept {
  return crc16_ccitt_false(reinterpret_cast<const uint8_t*>(ascii), std::strlen(ascii));
}

namespace detail {

inline double clamp_f64(double v, double lo, double hi) noexcept {
  return v < lo ? lo : (v > hi ? hi : v);
}

/**
 * Locale-independent, zero-heap fixed-point formatter avoiding newlib-nano printf_float bloat
 * while matching Rust `format!("{:.5}")` / `format!("{:.1}")` across signed values (incl. -0.00012).
 */
inline size_t append_fixed(char* out, size_t cap, double val, uint8_t decimals) noexcept {
  if (cap == 0U) {
    return 0U;
  }
  int64_t scale = 1;
  for (uint8_t d = 0; d < decimals; ++d) {
    scale *= 10;
  }
  const int64_t scaled = static_cast<int64_t>(std::rint(val * static_cast<double>(scale)));
  const bool neg = (scaled < 0);
  const uint64_t mag = neg ? static_cast<uint64_t>(-scaled) : static_cast<uint64_t>(scaled);
  const uint64_t whole = mag / static_cast<uint64_t>(scale);
  const uint64_t frac  = mag % static_cast<uint64_t>(scale);

  int written = 0;
  if (decimals == 5U) {
    written = std::snprintf(
        out, cap, "%s%llu.%05llu",
        neg ? "-" : "",
        static_cast<unsigned long long>(whole),
        static_cast<unsigned long long>(frac));
  } else {
    written = std::snprintf(
        out, cap, "%s%llu.%01llu",
        neg ? "-" : "",
        static_cast<unsigned long long>(whole),
        static_cast<unsigned long long>(frac));
  }
  return (written > 0 && static_cast<size_t>(written) < cap) ? static_cast<size_t>(written) : 0U;
}

/** Proleptic Gregorian civil date to days since 1970-01-01 UTC (Howard Hinnant algorithm). */
constexpr int64_t days_from_civil(int y, unsigned m, unsigned d) noexcept {
  y -= (m <= 2U) ? 1 : 0;
  const int era = (y >= 0 ? y : y - 399) / 400;
  const unsigned yoe = static_cast<unsigned>(y - era * 400);
  const unsigned doy = (153U * (m + (m > 2U ? static_cast<unsigned>(-3) : 9U)) + 2U) / 5U + d - 1U;
  const unsigned doe = yoe * 365U + yoe / 4U - yoe / 100U + doy;
  return static_cast<int64_t>(era) * 146097LL + static_cast<int64_t>(doe) - 719468LL;
}

inline int hex_nibble(char c) noexcept {
  if (c >= '0' && c <= '9') return c - '0';
  if (c >= 'A' && c <= 'F') return c - 'A' + 10;
  if (c >= 'a' && c <= 'f') return c - 'a' + 10;
  return -1;
}

inline bool parse_2digits(const char* s, unsigned& out) noexcept {
  if (s[0] < '0' || s[0] > '9' || s[1] < '0' || s[1] > '9') {
    return false;
  }
  out = static_cast<unsigned>((s[0] - '0') * 10 + (s[1] - '0'));
  return true;
}

}  // namespace detail

/**
 * Encodes a canonical 8-field CHK1 ASCII payload into `out_buf` (must be >= 80 bytes).
 * Returns exact byte length (excluding NUL), or 0 on invalid/non-finite inputs.
 *
 * Format: CHK1|<lat:.5>|<lon:.5>|<peak_g:.1>|<tcn_pct>|<flags:02X>|<unix_ts>|<crc16:04X>
 */
inline size_t encode_chk1_frame(
    const Chk1SosPayload& p,
    char* out_buf,
    size_t out_cap) noexcept {
  if (out_buf == nullptr || out_cap < 80U ||
      !std::isfinite(p.lat) || !std::isfinite(p.lon) || !std::isfinite(p.peak_g)) {
    return 0U;
  }

  char lat_s[24]{};
  char lon_s[24]{};
  char g_s[16]{};

  const double lat_c = detail::clamp_f64(p.lat, -90.0, 90.0);
  const double lon_c = detail::clamp_f64(p.lon, -180.0, 180.0);
  const double g_c   = detail::clamp_f64(p.peak_g, 0.0, 200.0);
  const unsigned int tcn_c   = static_cast<unsigned int>(p.tcn_pct > 100U ? 100U : p.tcn_pct);
  const unsigned int flags_c = static_cast<unsigned int>(p.flags & kMaxFlags);

  if (detail::append_fixed(lat_s, sizeof(lat_s), lat_c, 5U) == 0U ||
      detail::append_fixed(lon_s, sizeof(lon_s), lon_c, 5U) == 0U ||
      detail::append_fixed(g_s, sizeof(g_s), g_c, 1U) == 0U) {
    return 0U;
  }

  char head[144]{};
  const int head_len = std::snprintf(
      head, sizeof(head),
      "CHK1|%s|%s|%s|%u|%02X|%lld",
      lat_s, lon_s, g_s, tcn_c, flags_c,
      static_cast<long long>(p.unix_ts));
  if (head_len <= 0 || static_cast<size_t>(head_len) >= sizeof(head)) {
    return 0U;
  }

  const uint16_t crc = crc16_ccitt_false(
      reinterpret_cast<const uint8_t*>(head), static_cast<size_t>(head_len));
  const int full_len = std::snprintf(out_buf, out_cap, "%s|%04X", head, static_cast<unsigned int>(crc));
  if (full_len <= 0 || static_cast<size_t>(full_len) >= out_cap ||
      static_cast<size_t>(full_len) > kChk1MaxChars) {
    return 0U;
  }
  return static_cast<size_t>(full_len);
}

/**
 * Verifies an encoded CHK1 frame's 8-field structure and trailing 4-hex-digit CRC-16/CCITT-FALSE.
 */
inline bool verify_chk1_frame(const char* frame) noexcept {
  if (frame == nullptr) {
    return false;
  }
  const size_t len = std::strlen(frame);
  if (len < 24U || len > kChk1MaxChars || std::strncmp(frame, "CHK1|", 5U) != 0) {
    return false;
  }
  size_t pipe_count = 0U;
  size_t last_pipe  = 0U;
  for (size_t i = 0; i < len; ++i) {
    if (frame[i] == '|') {
      ++pipe_count;
      last_pipe = i;
    }
  }
  if (pipe_count != 7U || (len - last_pipe - 1U) != 4U) {
    return false;
  }
  char* endptr = nullptr;
  const unsigned long declared = std::strtoul(frame + last_pipe + 1U, &endptr, 16);
  if (endptr != frame + len || declared > 0xFFFFUL) {
    return false;
  }
  const uint16_t computed = crc16_ccitt_false(reinterpret_cast<const uint8_t*>(frame), last_pipe);
  return static_cast<uint16_t>(declared) == computed;
}

// ---------------------------------------------------------------------------
// 3. L76K NavIC/GPS NMEA ($G?RMC) Streaming Parser & INMP441 I2S Acoustic Gate
// ---------------------------------------------------------------------------

/**
 * Zero-heap streaming NMEA 0183 parser for Quectel L76K (`$GNRMC`, `$GIRMC` NavIC, `$GPRMC`).
 * Validates `*XX` XOR checksum, converts `ddmm.mmmm` / `dddmm.mmmm` to signed decimal degrees,
 * rejects Null-Island `(0,0)`, converts knots -> km/h, and computes UTC Unix epoch seconds.
 */
class L76kNmeaParser {
 public:
  void reset() noexcept {
    len_        = 0U;
    in_frame_   = false;
    fix_valid_  = false;
    lat_        = 0.0;
    lon_        = 0.0;
    speed_kmh_  = 0.0f;
    unix_ts_    = 0;
  }

  bool fix_valid() const noexcept { return fix_valid_; }
  double lat() const noexcept { return lat_; }
  double lon() const noexcept { return lon_; }
  float speed_kmh() const noexcept { return speed_kmh_; }
  int64_t unix_ts() const noexcept { return unix_ts_; }

  bool feed_char(char c) noexcept {
    if (c == '$') {
      line_[0]  = '$';
      len_      = 1U;
      in_frame_ = true;
      return false;
    }
    if (!in_frame_) {
      return false;
    }
    if (c == '\r' || c == '\n') {
      line_[len_] = '\0';
      in_frame_   = false;
      const size_t n = len_;
      len_ = 0U;
      return parse_rmc_sentence(line_, n);
    }
    if (len_ + 1U >= sizeof(line_)) {
      in_frame_ = false;
      len_      = 0U;
      return false;
    }
    line_[len_++] = c;
    return false;
  }

  bool feed_sentence(const char* sentence) noexcept {
    if (sentence == nullptr) {
      return false;
    }
    bool updated = false;
    for (const char* p = sentence; *p != '\0'; ++p) {
      updated = feed_char(*p) || updated;
    }
    updated = feed_char('\n') || updated;
    return updated;
  }

 private:
  static bool parse_nmea_coord(const char* field, char hemi, bool is_lon, double& out_deg) noexcept {
    if (field == nullptr || field[0] == '\0') {
      return false;
    }
    char* endptr = nullptr;
    const double raw = std::strtod(field, &endptr);
    if (endptr == field || !std::isfinite(raw) || raw < 0.0) {
      return false;
    }
    const int deg_int = static_cast<int>(raw / 100.0);
    const double minutes = raw - static_cast<double>(deg_int) * 100.0;
    if (minutes < 0.0 || minutes >= 60.0) {
      return false;
    }
    double deg = static_cast<double>(deg_int) + (minutes / 60.0);
    if (is_lon) {
      if (hemi == 'W') deg = -deg;
      else if (hemi != 'E') return false;
      if (deg < -180.0 || deg > 180.0) return false;
    } else {
      if (hemi == 'S') deg = -deg;
      else if (hemi != 'N') return false;
      if (deg < -90.0 || deg > 90.0) return false;
    }
    out_deg = deg;
    return true;
  }

  bool parse_rmc_sentence(char* buf, size_t len) noexcept {
    // Require "$GxRMC," minimum + "*XX" checksum
    if (len < 18U || buf[0] != '$' || buf[1] != 'G' || std::strncmp(buf + 3, "RMC,", 4U) != 0) {
      return false;
    }
    char* star = std::strchr(buf, '*');
    if (star == nullptr || static_cast<size_t>((buf + len) - star) != 3U) {
      return false;
    }
    const int hi = detail::hex_nibble(star[1]);
    const int lo = detail::hex_nibble(star[2]);
    if (hi < 0 || lo < 0) {
      return false;
    }
    uint8_t xor_sum = 0U;
    for (const char* p = buf + 1; p < star; ++p) {
      xor_sum ^= static_cast<uint8_t>(*p);
    }
    if (xor_sum != static_cast<uint8_t>((hi << 4) | lo)) {
      return false;
    }
    *star = '\0';  // Strip checksum before comma splitting

    // Split in-place preserving empty fields: 0=$GxRMC, 1=time, 2=status, 3=lat, 4=N/S,
    // 5=lon, 6=E/W, 7=knots, 8=cog, 9=date(ddmmyy)
    std::array<const char*, 14> f{};
    size_t nf = 0U;
    f[nf++] = buf;
    for (char* p = buf; *p != '\0' && nf < f.size(); ++p) {
      if (*p == ',') {
        *p = '\0';
        f[nf++] = p + 1;
      }
    }
    if (nf < 10U) {
      return false;
    }

    // Parse UTC timestamp from hhmmss(.ss) and ddmmyy whenever present
    if (std::strlen(f[1]) >= 6U && std::strlen(f[9]) == 6U) {
      unsigned hh = 0U, mm = 0U, ss = 0U, day = 0U, mon = 0U, yr2 = 0U;
      if (detail::parse_2digits(f[1], hh) &&
          detail::parse_2digits(f[1] + 2, mm) &&
          detail::parse_2digits(f[1] + 4, ss) &&
          detail::parse_2digits(f[9], day) &&
          detail::parse_2digits(f[9] + 2, mon) &&
          detail::parse_2digits(f[9] + 4, yr2) &&
          hh < 24U && mm < 60U && ss <= 60U &&
          mon >= 1U && mon <= 12U && day >= 1U && day <= 31U) {
        const int64_t days = detail::days_from_civil(2000 + static_cast<int>(yr2), mon, day);
        unix_ts_ = days * 86400LL + static_cast<int64_t>(hh) * 3600LL +
                   static_cast<int64_t>(mm) * 60LL + static_cast<int64_t>(ss);
      }
    }

    if (f[2][0] != 'A') {
      fix_valid_ = false;
      return false;
    }

    double parsed_lat = 0.0;
    double parsed_lon = 0.0;
    if (!parse_nmea_coord(f[3], f[4][0], false, parsed_lat) ||
        !parse_nmea_coord(f[5], f[6][0], true, parsed_lon)) {
      fix_valid_ = false;
      return false;
    }
    // Reject Null-Island (0.00000, 0.00000) cold-start placeholder fixes
    if (std::fabs(parsed_lat) < 1e-6 && std::fabs(parsed_lon) < 1e-6) {
      fix_valid_ = false;
      return false;
    }

    float knots = 0.0f;
    if (f[7][0] != '\0') {
      char* endptr = nullptr;
      const float v = std::strtof(f[7], &endptr);
      if (endptr != f[7] && std::isfinite(v) && v >= 0.0f && v <= 300.0f) {
        knots = v;
      }
    }

    lat_       = parsed_lat;
    lon_       = parsed_lon;
    speed_kmh_ = knots * 1.852f;
    fix_valid_ = true;
    return true;
  }

  char    line_[128]{};
  size_t  len_       = 0U;
  bool    in_frame_  = false;
  bool    fix_valid_ = false;
  double  lat_       = 0.0;
  double  lon_       = 0.0;
  float   speed_kmh_ = 0.0f;
  int64_t unix_ts_   = 0;
};

/**
 * Computes INMP441 16 kHz I2S acoustic crash probability in [0.0, 1.0] from 32-bit left-aligned
 * I2S slots (24-bit two's-complement signed PCM, 120 dB SPL AOP full-scale = 8,388,607).
 * Combines broad SPL RMS energy with 1st-difference high-frequency ratio (1.5-6.5 kHz metallic
 * crunch / glass shatter / skid) so steady low-frequency engine/wind hum does not self-trigger.
 */
inline float compute_inmp441_acoustic_prob(const int32_t* i2s_slots_32b, size_t count) noexcept {
  if (i2s_slots_32b == nullptr || count < 4U) {
    return 0.0f;
  }
  constexpr double kFullScale24 = 8388607.0;
  double sum_sq    = 0.0;
  double diff_sq   = 0.0;
  double prev_norm = static_cast<double>(i2s_slots_32b[0] >> 8) / kFullScale24;

  for (size_t i = 0; i < count; ++i) {
    const int32_t pcm24 = (i2s_slots_32b[i] >> 8);
    const double x      = static_cast<double>(pcm24) / kFullScale24;
    sum_sq += x * x;
    if (i > 0U) {
      const double dx = x - prev_norm;
      diff_sq += dx * dx;
      prev_norm = x;
    }
  }

  const float rms = static_cast<float>(std::sqrt(sum_sq / static_cast<double>(count)));
  if (rms < 0.015f) {  // < ~84 dB SPL ambient highway floor
    return 0.0f;
  }
  const float hf_rms = static_cast<float>(std::sqrt(diff_sq / static_cast<double>(count - 1U)));
  // High-frequency spectral ratio distinguishes metallic impact/shatter from <300 Hz wind rumble
  const float hf_ratio = std::min(1.5f, hf_rms / std::max(1e-5f, rms));
  // SPL gate saturating near ~112 dB SPL (rms ~= 0.35 of 120 dB AOP)
  const float spl_norm = std::min(1.0f, std::max(0.0f, (rms - 0.025f) / 0.30f));
  const float hf_norm  = std::min(1.0f, std::max(0.0f, (hf_ratio - 0.25f) / 0.75f));
  return std::min(1.0f, spl_norm * (0.45f + 0.55f * hf_norm));
}

// ---------------------------------------------------------------------------
// 4. Deterministic 50 Hz IMU Shock + Immobility + R-08 15s Cancel State Machine
// ---------------------------------------------------------------------------
constexpr uint32_t kSampleRateHz          = 50U;
constexpr uint32_t kTickPeriodMs          = 1000U / kSampleRateHz;  // 20 ms
constexpr uint32_t kParkIdleTicks         = 180U * kSampleRateHz;   // 180 s -> deep sleep
constexpr uint32_t kImmobilityWindowTicks = 125U;                   // 2.5 s post-impact check
constexpr uint32_t kCancelWindowTicks     = 750U;                   // 15.0 s (15,000 ms) R-08
constexpr uint32_t kDitchChirpPeriodTicks = 200U;                   // 4.0 s locator beacon
constexpr uint32_t kDitchChirpOnTicks     = 6U;                     // 120 ms siren+strobe pulse
constexpr uint8_t  kCancelDebounceTicks   = 3U;                     // 60 ms tactile switch debounce
constexpr uint8_t  kTcnTriggerPct         = 82U;                    // P(crash) >= 0.82 gate
constexpr float    kGToKmhPerTick         = 9.80665f * 3.6f / static_cast<float>(kSampleRateHz);

enum class State : uint8_t {
  DeepSleepParked = 0,
  RideGuardActive,
  TcnInference,
  CancelWindow15s,
  DualRfSosBurst,
  DitchBeaconLoop,
};

struct ImuSample50Hz {
  float    ax_g;                 // Longitudinal acceleration (g)
  float    ay_g;                 // Lateral acceleration (g)
  float    az_g;                 // Vertical acceleration (g)
  float    gx_dps;               // Roll angular rate (deg/s)
  float    gy_dps;               // Pitch angular rate (deg/s)
  float    gz_dps;               // Yaw angular rate (deg/s)
  float    acoustic_crash_prob;  // INMP441 1.5-6.5 kHz metallic transient probability [0..1]
  float    gnss_speed_kmh;       // L76K NavIC/GPS ground speed (km/h)
  double   lat;                  // Decimal degrees
  double   lon;                  // Decimal degrees
  int64_t  unix_ts;              // UTC epoch seconds
  bool     cancel_btn_pressed;   // Active-low GPIO18 inverted to logical true when pressed
  bool     gnss_fix_valid;       // L76K valid 3D/2D fix
};

struct StepOutput {
  State    state;
  bool     siren_105db_on;
  bool     strobe_3w_on;
  bool     emit_rf_sos_now;
  uint8_t  tcn_pct;
  uint8_t  chk1_flags;
  float    captured_peak_g;
};

/**
 * Deterministic 5-term kinematic + acoustic crash gate (MCU lightweight M-03 equivalent).
 * Combines peak resultant shock, rotational tumble impulse, velocity collapse (from L76K GNSS
 * OR integrated IMU longitudinal/planar deceleration impulse when GNSS-denied under ghat canopy),
 * post-impact stillness/tilt, and INMP441 metallic acoustic transient while rejecting
 * South-Asian potholes (where forward speed >12 km/h & upright ride harmonics resume).
 */
inline uint8_t compute_tcn_confidence_pct(
    float peak_g,
    float peak_gyro_dps,
    float pre_impact_speed_kmh,
    float post_impact_speed_kmh,
    float post_tilt_deg,
    float post_motion_rms_g,
    float acoustic_prob,
    float ride_harmonic_ratio,
    float imu_horiz_dv_kmh = 0.0f,
    bool gnss_fix_valid = true) noexcept {
  // Hard R-08 pothole / speed-breaker rejection: motorcycle kept rolling upright > 12 km/h.
  if (post_impact_speed_kmh > 12.0f && post_tilt_deg < 42.0f) {
    return 8U;
  }
  // Stationary bump without pre-impact speed, longitudinal dv, severe g, or rollover tilt.
  if (pre_impact_speed_kmh < 8.0f && imu_horiz_dv_kmh < 12.0f &&
      peak_g < 6.5f && post_tilt_deg < 58.0f) {
    return 14U;
  }

  float score = 0.0f;
  // 1. Peak resultant shock contribution (saturates near 11.3g)
  const float g_norm = std::min(1.0f, std::max(0.0f, (peak_g - 2.8f) / 8.5f));
  score += 0.42f * g_norm;

  // 2. Rotational tumble / low-side slide gyro impulse (saturates near 420 dps)
  const float w_norm = std::min(1.0f, std::max(0.0f, (peak_gyro_dps - 90.0f) / 330.0f));
  score += 0.16f * w_norm;

  // 3. Velocity collapse: GNSS speed drop OR GNSS-denied IMU longitudinal/planar dv impulse
  const bool gnss_velocity_collapsed =
      (pre_impact_speed_kmh >= 18.0f && post_impact_speed_kmh <= 5.0f);
  const bool imu_velocity_collapsed =
      !gnss_fix_valid &&
      post_impact_speed_kmh <= 5.0f &&
      post_motion_rms_g < 0.22f &&
      (imu_horiz_dv_kmh >= 12.0f ||
       (imu_horiz_dv_kmh >= 5.5f && post_tilt_deg >= 58.0f));
  const bool velocity_collapsed = gnss_velocity_collapsed || imu_velocity_collapsed;
  const bool laid_down_still    = (post_tilt_deg >= 58.0f && post_motion_rms_g < 0.22f);
  const bool motionless_rider   = (post_motion_rms_g < 0.15f && post_impact_speed_kmh <= 3.0f);
  if (velocity_collapsed) {
    score += 0.20f;
  }
  if (laid_down_still || motionless_rider) {
    score += 0.18f;
  }

  // 4. INMP441 metallic crunch / glass / skid acoustic confirmation
  score += 0.14f * std::min(1.0f, std::max(0.0f, acoustic_prob));

  // 5. Penalize periodic vertical suspension bounce typical of corrugated NH potholes
  score -= 0.24f * std::min(1.0f, std::max(0.0f, ride_harmonic_ratio));

  const int pct = static_cast<int>(std::lround(std::min(0.99f, std::max(0.0f, score)) * 100.0f));
  return static_cast<uint8_t>(pct);
}

class KavachStateMachine {
 public:
  void reset() noexcept {
    state_                = State::RideGuardActive;
    state_ticks_          = 0U;
    park_quiet_ticks_     = 0U;
    cancel_debounce_cnt_  = 0U;
    reset_hold_ticks_     = 0U;
    peak_g_               = 0.0f;
    peak_gyro_dps_        = 0.0f;
    peak_acoustic_        = 0.0f;
    pre_impact_speed_kmh_ = 0.0f;
    rolling_speed_kmh_    = 0.0f;
    horiz_dv_kmh_         = 0.0f;
    stillness_energy_sum_ = 0.0f;
    vertical_osc_sum_     = 0.0f;
    gnss_fix_at_trigger_  = false;
    last_tcn_pct_         = 0U;
    last_flags_           = 0U;
    last_valid_lat_       = 19.85123;
    last_valid_lon_       = 85.33012;
    trigger_unix_ts_      = 0;
  }

  State state() const noexcept { return state_; }
  uint8_t last_tcn_pct() const noexcept { return last_tcn_pct_; }
  uint8_t last_flags() const noexcept { return last_flags_; }

  Chk1SosPayload build_sos_payload(bool offline_lora_queued = false) const noexcept {
    uint8_t flags = last_flags_;
    if (offline_lora_queued) {
      flags = static_cast<uint8_t>((flags | kFlagOfflineQueued) & kMaxFlags);
    }
    return Chk1SosPayload{
        last_valid_lat_,
        last_valid_lon_,
        static_cast<double>(peak_g_),
        last_tcn_pct_,
        flags,
        trigger_unix_ts_};
  }

  StepOutput step_50hz(const ImuSample50Hz& s) noexcept {
    if (s.gnss_fix_valid && std::isfinite(s.lat) && std::isfinite(s.lon) &&
        !(std::fabs(s.lat) < 1e-6 && std::fabs(s.lon) < 1e-6)) {
      last_valid_lat_ = s.lat;
      last_valid_lon_ = s.lon;
    }

    const float mag_g    = std::sqrt(s.ax_g * s.ax_g + s.ay_g * s.ay_g + s.az_g * s.az_g);
    const float horiz_g  = std::sqrt(s.ax_g * s.ax_g + s.ay_g * s.ay_g);
    const float dyn_g    = std::fabs(mag_g - 1.0f);
    const float gyro_mag = std::sqrt(s.gx_dps * s.gx_dps + s.gy_dps * s.gy_dps + s.gz_dps * s.gz_dps);
    // Excess horizontal deceleration above 1.15g static gravity (immune to 1.0g static side-tilt)
    const float excess_horiz_dv =
        (mag_g > 1.15f && horiz_g >= 0.50f * mag_g) ? ((mag_g - 1.15f) * kGToKmhPerTick) : 0.0f;

    // Tilt angle relative to upright motorcycle Z-axis (1g along +Z when upright)
    const float cos_tilt = static_cast<float>(detail::clamp_f64(
        static_cast<double>(s.az_g) / std::max(0.25, static_cast<double>(mag_g)), -1.0, 1.0));
    const float tilt_deg = static_cast<float>(
        std::acos(static_cast<double>(cos_tilt)) * (180.0 / 3.14159265358979323846));

    // Debounce active-low IP67 cancel button (3 ticks = 60 ms)
    if (s.cancel_btn_pressed) {
      if (cancel_debounce_cnt_ < 255U) {
        ++cancel_debounce_cnt_;
      }
    } else {
      cancel_debounce_cnt_ = 0U;
    }
    const bool cancel_confirmed = (cancel_debounce_cnt_ >= kCancelDebounceTicks);

    StepOutput out{state_, false, false, false, last_tcn_pct_, last_flags_, peak_g_};

    switch (state_) {
      case State::DeepSleepParked: {
        if (dyn_g > 0.30f || s.gnss_speed_kmh > 5.0f) {
          state_            = State::RideGuardActive;
          state_ticks_      = 0U;
          park_quiet_ticks_ = 0U;
        }
        break;
      }

      case State::RideGuardActive: {
        if (s.gnss_fix_valid) {
          rolling_speed_kmh_ = 0.92f * rolling_speed_kmh_ + 0.08f * s.gnss_speed_kmh;
        }

        if (dyn_g < 0.08f && s.gnss_speed_kmh < 1.5f) {
          if (++park_quiet_ticks_ >= kParkIdleTicks) {
            state_       = State::DeepSleepParked;
            state_ticks_ = 0U;
            break;
          }
        } else {
          park_quiet_ticks_ = 0U;
        }

        // Hardware FIFO shock (>3.2g + bike tilt >58 deg OR >4.2g impact shock)
        if (mag_g >= 4.2f || (mag_g >= 3.2f && tilt_deg >= 58.0f)) {
          state_                = State::TcnInference;
          state_ticks_          = 0U;
          peak_g_               = mag_g;
          peak_gyro_dps_        = gyro_mag;
          peak_acoustic_        = s.acoustic_crash_prob;
          pre_impact_speed_kmh_ = s.gnss_fix_valid ? std::max(rolling_speed_kmh_, s.gnss_speed_kmh) : 0.0f;
          horiz_dv_kmh_         = excess_horiz_dv;
          gnss_fix_at_trigger_  = s.gnss_fix_valid;
          stillness_energy_sum_ = 0.0f;
          vertical_osc_sum_     = 0.0f;
          trigger_unix_ts_      = s.unix_ts;
        }
        break;
      }

      case State::TcnInference: {
        ++state_ticks_;
        peak_g_        = std::max(peak_g_, mag_g);
        peak_gyro_dps_ = std::max(peak_gyro_dps_, gyro_mag);
        peak_acoustic_ = std::max(peak_acoustic_, s.acoustic_crash_prob);

        if (state_ticks_ <= 50U) {
          // Integrate horizontal impact deceleration over the first 1.0 s crash pulse
          horiz_dv_kmh_ += excess_horiz_dv;
        } else {
          // Measure post-impact stillness during the final 1.5 s (ticks 51..125) after initial slide
          stillness_energy_sum_ += dyn_g * dyn_g;
          if (tilt_deg < 35.0f && dyn_g > 0.18f && dyn_g < 1.6f) {
            vertical_osc_sum_ += 1.0f;
          }
        }

        if (state_ticks_ >= kImmobilityWindowTicks) {
          const float tail_samples   = static_cast<float>(kImmobilityWindowTicks - 50U);
          const float post_rms_g     = std::sqrt(stillness_energy_sum_ / tail_samples);
          const float harmonic_ratio = vertical_osc_sum_ / tail_samples;
          const bool  has_gnss_speed = gnss_fix_at_trigger_ || s.gnss_fix_valid;
          const uint8_t tcn_pct = compute_tcn_confidence_pct(
              peak_g_,
              peak_gyro_dps_,
              pre_impact_speed_kmh_,
              s.gnss_fix_valid ? s.gnss_speed_kmh : 0.0f,
              tilt_deg,
              post_rms_g,
              peak_acoustic_,
              harmonic_ratio,
              horiz_dv_kmh_,
              has_gnss_speed);
          last_tcn_pct_ = tcn_pct;

          if (tcn_pct >= kTcnTriggerPct) {
            uint8_t flags = 0U;
            if (peak_acoustic_ >= 0.50f) {
              flags |= kFlagAcousticCrash;
            }
            if (tilt_deg >= 58.0f || peak_gyro_dps_ >= 320.0f) {
              flags |= kFlagRollover;
            }
            last_flags_  = flags;
            state_       = State::CancelWindow15s;
            state_ticks_ = 0U;
          } else {
            // Pothole / stationary bump rejected cleanly
            state_       = State::RideGuardActive;
            state_ticks_ = 0U;
          }
        }
        break;
      }

      case State::CancelWindow15s: {
        // R-08: 15-second (750 ticks @ 50Hz) 105 dB siren + 3W vermilion strobe cancel window
        if (cancel_confirmed) {
          state_       = State::RideGuardActive;
          state_ticks_ = 0U;
          last_flags_  = 0U;
          break;
        }
        ++state_ticks_;
        const bool pulse_on = ((state_ticks_ % 25U) < 13U);
        out.siren_105db_on  = pulse_on;
        out.strobe_3w_on    = pulse_on;

        if (state_ticks_ >= kCancelWindowTicks) {
          last_flags_  = static_cast<uint8_t>((last_flags_ | kFlagCancelWindowElapsed) & kMaxFlags);
          state_       = State::DualRfSosBurst;
          state_ticks_ = 0U;
        }
        break;
      }

      case State::DualRfSosBurst: {
        out.siren_105db_on  = true;
        out.strobe_3w_on    = true;
        out.emit_rf_sos_now = true;
        state_              = State::DitchBeaconLoop;
        state_ticks_        = 0U;
        reset_hold_ticks_   = 0U;
        break;
      }

      case State::DitchBeaconLoop: {
        ++state_ticks_;
        const uint32_t phase = state_ticks_ % kDitchChirpPeriodTicks;
        out.siren_105db_on   = (phase < kDitchChirpOnTicks);
        out.strobe_3w_on     = (phase < kDitchChirpOnTicks);

        // EMT / rescuer 3-second (150 ticks) button hold resets beacon after victim extraction
        if (s.cancel_btn_pressed) {
          if (++reset_hold_ticks_ >= 150U) {
            reset();
          }
        } else {
          reset_hold_ticks_ = 0U;
        }
        break;
      }
    }

    out.state           = state_;
    out.tcn_pct         = last_tcn_pct_;
    out.chk1_flags      = last_flags_;
    out.captured_peak_g = peak_g_;
    return out;
  }

 private:
  State    state_                = State::RideGuardActive;
  uint32_t state_ticks_          = 0U;
  uint32_t park_quiet_ticks_     = 0U;
  uint8_t  cancel_debounce_cnt_  = 0U;
  uint16_t reset_hold_ticks_     = 0U;
  float    peak_g_               = 0.0f;
  float    peak_gyro_dps_        = 0.0f;
  float    peak_acoustic_        = 0.0f;
  float    pre_impact_speed_kmh_ = 0.0f;
  float    rolling_speed_kmh_    = 0.0f;
  float    horiz_dv_kmh_         = 0.0f;
  float    stillness_energy_sum_ = 0.0f;
  float    vertical_osc_sum_     = 0.0f;
  bool     gnss_fix_at_trigger_  = false;
  uint8_t  last_tcn_pct_         = 0U;
  uint8_t  last_flags_           = 0U;
  double   last_valid_lat_       = 19.85123;
  double   last_valid_lon_       = 85.33012;
  int64_t  trigger_unix_ts_      = 0;
};

// ---------------------------------------------------------------------------
// 5. SIMCom A7670C-LASS Cellular Driver (4G HTTPS API-03 -> 2G AT+CMGS="112")
// ---------------------------------------------------------------------------
constexpr const char* kEmergencyShortCode = "112";

/**
 * Formats the exact GSM-7 text-mode AT command sequence for 2G fallback SMS to 112:
 *   AT+CMGF=1\r\n
 *   AT+CSCS="GSM"\r\n
 *   AT+CMGS="112"\r<chk1_frame>\x1A
 */
inline size_t format_at_cmgs_112(
    const char* chk1_frame,
    char* out_cmd_buf,
    size_t out_cap) noexcept {
  if (chk1_frame == nullptr || out_cmd_buf == nullptr || !verify_chk1_frame(chk1_frame)) {
    return 0U;
  }
  const int n = std::snprintf(
      out_cmd_buf,
      out_cap,
      "AT+CMGF=1\r\nAT+CSCS=\"GSM\"\r\nAT+CMGS=\"%s\"\r%s\x1A",
      kEmergencyShortCode,
      chk1_frame);
  return (n > 0 && static_cast<size_t>(n) < out_cap) ? static_cast<size_t>(n) : 0U;
}

/**
 * Formats the API-03 (`POST /api/v1/ingest/mobile-sos`) JSON body for A7670C 4G Cat-1 primary TX.
 */
inline size_t format_api03_json_body(
    const char* chk1_frame,
    const char* transport_channel,
    char* out_json_buf,
    size_t out_cap) noexcept {
  if (chk1_frame == nullptr || transport_channel == nullptr || out_json_buf == nullptr ||
      !verify_chk1_frame(chk1_frame)) {
    return 0U;
  }
  const int n = std::snprintf(
      out_json_buf,
      out_cap,
      "{\"transport_channel\":\"%s\",\"sms_body\":\"%s\"}",
      transport_channel,
      chk1_frame);
  return (n > 0 && static_cast<size_t>(n) < out_cap) ? static_cast<size_t>(n) : 0U;
}

// ---------------------------------------------------------------------------
// 6. Semtech SX1262 865-867 MHz WPC India ISM LoRa Fallback Driver
// ---------------------------------------------------------------------------
namespace sx1262 {
constexpr std::array<uint32_t, 3> kWpcIndiaChannelsHz = {
    865062500UL,  // Ch 0: 865.0625 MHz
    865402500UL,  // Ch 1: 865.4025 MHz (Primary Kalinga Ghat Ditch SOS Channel)
    865985000UL   // Ch 2: 865.9850 MHz
};

constexpr int8_t   kTxPowerDbm         = 20;        // 100 mW (+20 dBm, <= +30 dBm WPC ERP cap)
constexpr uint8_t  kSpreadingFactor    = 10U;       // SF10 (-132 dBm sensitivity @ BW125)
constexpr uint8_t  kBandwidthReg125kHz = 0x04U;     // SX1262 LORA_BW_125
constexpr uint8_t  kCodingRate4_5      = 0x01U;     // SX1262 LORA_CR_4_5
constexpr uint16_t kPreambleSymbols    = 12U;
constexpr uint32_t kEstimatedToaMs     = 494U;      // ~493.6 ms for 58-byte CHK1 @ SF10/BW125
constexpr uint32_t kMinDutyCycleGapMs  = 125000U;   // 494 ms / 125,000 ms = 0.395% <= 0.4% WPC lock

constexpr uint8_t kOpSetStandby          = 0x80U;
constexpr uint8_t kOpSetPacketType       = 0x8AU;
constexpr uint8_t kOpSetRfFrequency      = 0x86U;
constexpr uint8_t kOpSetPaConfig         = 0x95U;
constexpr uint8_t kOpSetTxParams         = 0x8EU;
constexpr uint8_t kOpSetBufferBaseAddr   = 0x8FU;
constexpr uint8_t kOpSetModulationParams = 0x8BU;
constexpr uint8_t kOpSetPacketParams     = 0x8CU;
constexpr uint8_t kOpWriteBuffer         = 0x0EU;
constexpr uint8_t kOpSetDioIrqParams     = 0x08U;
constexpr uint8_t kOpSetTx               = 0x83U;

/**
 * Converts RF frequency in Hz to SX1262 32-bit PLL step word: FRF = round(freq_hz * 2^25 / 32e6).
 * Enforces WPC India 865.0-867.0 MHz statutory boundary; returns 0 if out of band.
 */
constexpr uint32_t compute_pll_frf(uint32_t freq_hz) noexcept {
  if (freq_hz < 865000000UL || freq_hz > 867000000UL) {
    return 0UL;
  }
  const uint64_t num = (static_cast<uint64_t>(freq_hz) << 25U) + 16000000ULL;
  return static_cast<uint32_t>(num / 32000000ULL);
}

class DutyCycleGuard {
 public:
  bool can_transmit(uint32_t now_ms) const noexcept {
    return !has_transmitted_ || (now_ms - last_tx_ms_) >= kMinDutyCycleGapMs;
  }

  void record_tx(uint32_t now_ms) noexcept {
    has_transmitted_ = true;
    last_tx_ms_      = now_ms;
    channel_idx_     = static_cast<uint8_t>((channel_idx_ + 1U) % kWpcIndiaChannelsHz.size());
  }

  uint32_t next_channel_hz() const noexcept {
    return kWpcIndiaChannelsHz[channel_idx_];
  }

 private:
  bool     has_transmitted_ = false;
  uint32_t last_tx_ms_      = 0U;
  uint8_t  channel_idx_     = 1U;  // Start on primary 865.4025 MHz ditch channel
};

}  // namespace sx1262

// ---------------------------------------------------------------------------
// 7. ESP32-C3 Hardware Peripherals (compiled on MCU target)
// ---------------------------------------------------------------------------
#if defined(ARDUINO) && !defined(KAVACH_HOST_SELFTEST)

namespace hw {

inline void lsm6ds3_write_reg(uint8_t reg, uint8_t val) {
  Wire.beginTransmission(lsm6ds3::kI2cAddr);
  Wire.write(reg);
  Wire.write(val);
  Wire.endTransmission();
}

inline bool lsm6ds3_init() {
  Wire.begin(pins::kI2cSda, pins::kI2cScl, 400000UL);
  Wire.beginTransmission(lsm6ds3::kI2cAddr);
  Wire.write(lsm6ds3::kRegWhoAmI);
  if (Wire.endTransmission(false) != 0 ||
      Wire.requestFrom(lsm6ds3::kI2cAddr, static_cast<uint8_t>(1)) != 1) {
    return false;
  }
  if (Wire.read() != lsm6ds3::kWhoAmIVal) {
    return false;
  }
  lsm6ds3_write_reg(lsm6ds3::kRegCtrl3C, 0x44U);     // BDU + auto-increment
  lsm6ds3_write_reg(lsm6ds3::kRegCtrl1Xl, 0x34U);    // 52 Hz, +-16g
  lsm6ds3_write_reg(lsm6ds3::kRegCtrl2G, 0x3CU);     // 52 Hz, +-2000 dps
  lsm6ds3_write_reg(lsm6ds3::kRegTapCfg, 0x90U);     // Slope filter + interrupts enabled
  lsm6ds3_write_reg(lsm6ds3::kRegWakeUpThs, 0x02U);  // ~0.31g wake-on-motion threshold
  lsm6ds3_write_reg(lsm6ds3::kRegMd1Cfg, 0x20U);     // Route wake-up to INT1 (GPIO2)
  return true;
}

inline bool lsm6ds3_read_sample(ImuSample50Hz& out) {
  Wire.beginTransmission(lsm6ds3::kI2cAddr);
  Wire.write(lsm6ds3::kRegOutXLG);
  if (Wire.endTransmission(false) != 0 ||
      Wire.requestFrom(lsm6ds3::kI2cAddr, static_cast<uint8_t>(12)) != 12) {
    return false;
  }
  auto read_i16 = []() -> int16_t {
    const uint8_t lo = static_cast<uint8_t>(Wire.read());
    const uint8_t hi = static_cast<uint8_t>(Wire.read());
    return static_cast<int16_t>((static_cast<uint16_t>(hi) << 8U) | lo);
  };
  const int16_t gx = read_i16();
  const int16_t gy = read_i16();
  const int16_t gz = read_i16();
  const int16_t ax = read_i16();
  const int16_t ay = read_i16();
  const int16_t az = read_i16();

  out.gx_dps = static_cast<float>(gx) * 0.070f;
  out.gy_dps = static_cast<float>(gy) * 0.070f;
  out.gz_dps = static_cast<float>(gz) * 0.070f;
  out.ax_g   = static_cast<float>(ax) * 0.000488f;
  out.ay_g   = static_cast<float>(ay) * 0.000488f;
  out.az_g   = static_cast<float>(az) * 0.000488f;
  return true;
}

inline bool inmp441_init() {
  i2s_config_t cfg{};
  cfg.mode                 = static_cast<i2s_mode_t>(I2S_MODE_MASTER | I2S_MODE_RX);
  cfg.sample_rate          = 16000;
  cfg.bits_per_sample      = I2S_BITS_PER_SAMPLE_32BIT;
  cfg.channel_format       = I2S_CHANNEL_FMT_ONLY_LEFT;
  cfg.communication_format = I2S_COMM_FORMAT_STAND_I2S;
  cfg.intr_alloc_flags     = 0;
  cfg.dma_buf_count        = 4;
  cfg.dma_buf_len          = 64;
  cfg.use_apll             = false;

  if (i2s_driver_install(I2S_NUM_0, &cfg, 0, nullptr) != ESP_OK) {
    return false;
  }
  i2s_pin_config_t pin_cfg{};
  pin_cfg.bck_io_num   = pins::kI2sBclk;
  pin_cfg.ws_io_num    = pins::kI2sLrclk;
  pin_cfg.data_out_num = I2S_PIN_NO_CHANGE;
  pin_cfg.data_in_num  = pins::kI2sDin;
  return i2s_set_pin(I2S_NUM_0, &pin_cfg) == ESP_OK;
}

inline float inmp441_read_acoustic_prob() {
  std::array<int32_t, 64> i2s_buf{};
  size_t bytes_read = 0U;
  if (i2s_read(I2S_NUM_0, i2s_buf.data(), sizeof(i2s_buf), &bytes_read, 0) != ESP_OK) {
    return 0.0f;
  }
  const size_t samples = bytes_read / sizeof(int32_t);
  return compute_inmp441_acoustic_prob(i2s_buf.data(), samples);
}

inline void a7670c_enable_l76k_nmea(HardwareSerial& modem) {
  // Power on integrated/companion L76K NavIC+GPS receiver and stream $GNRMC/$GIRMC to UART
  modem.print("AT+CGNSSPWR=1\r\n");
  delay(50);
  modem.print("AT+CGNSSTST=1\r\n");
}

inline void sx1262_wait_not_busy() {
  const uint32_t t0 = millis();
  while (digitalRead(pins::kLoraBusy) == HIGH && (millis() - t0) < 50U) {
    delayMicroseconds(100);
  }
}

inline void sx1262_write_cmd(uint8_t opcode, const uint8_t* params, size_t len) {
  sx1262_wait_not_busy();
  digitalWrite(pins::kLoraNss, LOW);
  SPI.transfer(opcode);
  for (size_t i = 0; i < len; ++i) {
    SPI.transfer(params[i]);
  }
  digitalWrite(pins::kLoraNss, HIGH);
}

inline bool sx1262_transmit_chk1(
    const char* chk1_frame,
    size_t frame_len,
    sx1262::DutyCycleGuard& guard,
    uint32_t now_ms) {
  if (!guard.can_transmit(now_ms) || frame_len == 0U || frame_len > kChk1MaxChars) {
    return false;
  }
  const uint32_t freq_hz = guard.next_channel_hz();
  const uint32_t frf     = sx1262::compute_pll_frf(freq_hz);
  if (frf == 0UL) {
    return false;
  }

  const uint8_t standby_rc[1] = {0x00U};
  const uint8_t pkt_lora[1]   = {0x01U};
  const uint8_t rf_freq[4]    = {
      static_cast<uint8_t>((frf >> 24U) & 0xFFU),
      static_cast<uint8_t>((frf >> 16U) & 0xFFU),
      static_cast<uint8_t>((frf >> 8U) & 0xFFU),
      static_cast<uint8_t>(frf & 0xFFU)};
  const uint8_t pa_cfg[4]     = {0x04U, 0x07U, 0x00U, 0x01U};
  const uint8_t tx_params[2]  = {static_cast<uint8_t>(sx1262::kTxPowerDbm), 0x04U};
  const uint8_t buf_base[2]   = {0x00U, 0x00U};
  const uint8_t mod_params[4] = {
      sx1262::kSpreadingFactor, sx1262::kBandwidthReg125kHz, sx1262::kCodingRate4_5, 0x00U};
  const uint8_t pkt_params[6] = {
      0x00U,
      static_cast<uint8_t>(sx1262::kPreambleSymbols),
      0x00U,
      static_cast<uint8_t>(frame_len),
      0x01U,
      0x00U};
  const uint8_t dio_irq[8] = {0x02U, 0x01U, 0x02U, 0x01U, 0x00U, 0x00U, 0x00U, 0x00U};

  sx1262_write_cmd(sx1262::kOpSetStandby, standby_rc, sizeof(standby_rc));
  sx1262_write_cmd(sx1262::kOpSetPacketType, pkt_lora, sizeof(pkt_lora));
  sx1262_write_cmd(sx1262::kOpSetRfFrequency, rf_freq, sizeof(rf_freq));
  sx1262_write_cmd(sx1262::kOpSetPaConfig, pa_cfg, sizeof(pa_cfg));
  sx1262_write_cmd(sx1262::kOpSetTxParams, tx_params, sizeof(tx_params));
  sx1262_write_cmd(sx1262::kOpSetBufferBaseAddr, buf_base, sizeof(buf_base));
  sx1262_write_cmd(sx1262::kOpSetModulationParams, mod_params, sizeof(mod_params));
  sx1262_write_cmd(sx1262::kOpSetPacketParams, pkt_params, sizeof(pkt_params));

  sx1262_wait_not_busy();
  digitalWrite(pins::kLoraNss, LOW);
  SPI.transfer(sx1262::kOpWriteBuffer);
  SPI.transfer(0x00U);
  for (size_t i = 0; i < frame_len; ++i) {
    SPI.transfer(static_cast<uint8_t>(chk1_frame[i]));
  }
  digitalWrite(pins::kLoraNss, HIGH);

  sx1262_write_cmd(sx1262::kOpSetDioIrqParams, dio_irq, sizeof(dio_irq));
  const uint8_t tx_timeout[3] = {0x01U, 0xF4U, 0x00U};
  sx1262_write_cmd(sx1262::kOpSetTx, tx_timeout, sizeof(tx_timeout));
  guard.record_tx(now_ms);
  return true;
}

inline void a7670c_send_2g_sms_112(HardwareSerial& modem, const char* chk1_frame) {
  modem.print("AT+CMNSSTST=0\r\n");  // Pause NMEA passthrough briefly during AT+CMGS
  modem.print("AT+CGNSSTST=0\r\n");
  delay(60);
  modem.print("AT+CMGF=1\r\n");
  delay(80);
  modem.print("AT+CSCS=\"GSM\"\r\n");
  delay(80);
  modem.print("AT+CMGS=\"112\"\r");
  const uint32_t t0 = millis();
  while ((millis() - t0) < 1500U) {
    if (modem.available() > 0 && modem.read() == '>') {
      break;
    }
  }
  modem.print(chk1_frame);
  modem.write(0x1AU);  // Ctrl-Z commits GSM-7 SMS PDU
}

}  // namespace hw

#endif  // defined(ARDUINO) && !defined(KAVACH_HOST_SELFTEST)

}  // namespace kavach

// ---------------------------------------------------------------------------
// 8. Target Entrypoints (`setup`/`loop` on ESP32-C3, Self-Test `main` on Host)
// ---------------------------------------------------------------------------
#if defined(ARDUINO) && !defined(KAVACH_HOST_SELFTEST)

namespace {
kavach::KavachStateMachine g_fsm;
kavach::L76kNmeaParser g_nmea;
kavach::sx1262::DutyCycleGuard g_lora_guard;
uint32_t g_last_tick_ms = 0U;
bool g_i2s_ready = false;
}  // namespace

void setup() {
  pinMode(kavach::pins::kCancelBtnN, INPUT_PULLUP);
  pinMode(kavach::pins::kImuInt1Wake, INPUT);
  pinMode(kavach::pins::kLoraNss, OUTPUT);
  digitalWrite(kavach::pins::kLoraNss, HIGH);
  pinMode(kavach::pins::kLoraBusy, INPUT);
  pinMode(kavach::pins::kLoraDio1, INPUT);
  pinMode(kavach::pins::kSirenStrobe, OUTPUT);
  digitalWrite(kavach::pins::kSirenStrobe, LOW);
  pinMode(kavach::pins::kModemPwrkey, OUTPUT);
  digitalWrite(kavach::pins::kModemPwrkey, HIGH);
  delay(600);
  digitalWrite(kavach::pins::kModemPwrkey, LOW);

  SPI.begin(
      kavach::pins::kSpiSck,
      kavach::pins::kSpiMiso,
      kavach::pins::kSpiMosi,
      kavach::pins::kLoraNss);
  Serial1.begin(115200, SERIAL_8N1, kavach::pins::kModemUartRx, kavach::pins::kModemUartTx);

  kavach::hw::lsm6ds3_init();
  g_i2s_ready = kavach::hw::inmp441_init();
  kavach::hw::a7670c_enable_l76k_nmea(Serial1);
  g_nmea.reset();
  g_fsm.reset();
  g_last_tick_ms = millis();
}

void loop() {
  // Continuously drain L76K NavIC/GPS NMEA stream from A7670C UART between 20 ms IMU ticks
  while (Serial1.available() > 0) {
    g_nmea.feed_char(static_cast<char>(Serial1.read()));
  }

  const uint32_t now_ms = millis();
  if ((now_ms - g_last_tick_ms) < kavach::kTickPeriodMs) {
    return;
  }
  g_last_tick_ms += kavach::kTickPeriodMs;

  kavach::ImuSample50Hz sample{};
  if (!kavach::hw::lsm6ds3_read_sample(sample)) {
    sample.az_g = 1.0f;
  }
  sample.acoustic_crash_prob = g_i2s_ready ? kavach::hw::inmp441_read_acoustic_prob() : 0.0f;
  sample.cancel_btn_pressed  = (digitalRead(kavach::pins::kCancelBtnN) == LOW);
  sample.gnss_fix_valid      = g_nmea.fix_valid();
  if (sample.gnss_fix_valid) {
    sample.lat            = g_nmea.lat();
    sample.lon            = g_nmea.lon();
    sample.gnss_speed_kmh = g_nmea.speed_kmh();
  }
  sample.unix_ts = (g_nmea.unix_ts() > 0)
                       ? g_nmea.unix_ts()
                       : static_cast<int64_t>(1797606000LL + (now_ms / 1000UL));

  const kavach::StepOutput step = g_fsm.step_50hz(sample);
  digitalWrite(kavach::pins::kSirenStrobe, (step.siren_105db_on || step.strobe_3w_on) ? HIGH : LOW);

  if (step.emit_rf_sos_now) {
    char chk1_buf[164]{};
    const kavach::Chk1SosPayload sos = g_fsm.build_sos_payload(true);
    const size_t len = kavach::encode_chk1_frame(sos, chk1_buf, sizeof(chk1_buf));
    if (len > 0U) {
      // Parallel dead-zone broadcast: 865.4 MHz LoRa to Rakshak-Box + 2G GSM AT+CMGS="112"
      kavach::hw::sx1262_transmit_chk1(chk1_buf, len, g_lora_guard, now_ms);
      kavach::hw::a7670c_send_2g_sms_112(Serial1, chk1_buf);
    }
  }
}

#else  // KAVACH_HOST_SELFTEST

int main() {
  using namespace kavach;

  // 1. CRC-16/CCITT-FALSE standard check vector ("123456789" -> 0x29B1)
  const uint16_t check_crc = crc16_ccitt_false_str("123456789");
  if (check_crc != 0x29B1U) {
    std::fprintf(stderr, "FAIL: CRC check=0x%04X expected 0x29B1\n", check_crc);
    return 1;
  }

  // 2. Canonical sms_codec.rs vector: lat=19.85123, lon=85.33012, peak_g=9.4, tcn_pct=87, flags=0x03, ts=1797606000
  char frame[164]{};
  const Chk1SosPayload ref_sos{19.85123, 85.33012, 9.4, 87U, 0x03U, 1797606000LL};
  const size_t ref_len = encode_chk1_frame(ref_sos, frame, sizeof(frame));
  if (ref_len == 0U || !verify_chk1_frame(frame)) {
    std::fprintf(stderr, "FAIL: encode/verify failed on canonical CHK1 vector\n");
    return 1;
  }

  const uint16_t expected_head_crc =
      crc16_ccitt_false_str("CHK1|19.85123|85.33012|9.4|87|03|1797606000");
  char expected_frame[96]{};
  std::snprintf(
      expected_frame, sizeof(expected_frame),
      "CHK1|19.85123|85.33012|9.4|87|03|1797606000|%04X",
      static_cast<unsigned int>(expected_head_crc));
  if (std::strcmp(frame, expected_frame) != 0) {
    std::fprintf(stderr, "FAIL: frame='%s' expected='%s'\n", frame, expected_frame);
    return 1;
  }

  // Tamper check (87 -> 88 must fail CRC verification)
  char tampered[164]{};
  std::snprintf(
      tampered, sizeof(tampered),
      "CHK1|19.85123|85.33012|9.4|88|03|1797606000|%04X",
      static_cast<unsigned int>(expected_head_crc));
  if (verify_chk1_frame(tampered)) {
    std::fprintf(stderr, "FAIL: tampered frame passed CRC\n");
    return 1;
  }

  // Signed sub-unit coordinate check (-0.00012, -85.05004, max flags 0x3F)
  char neg_frame[164]{};
  const Chk1SosPayload neg_sos{-0.00012, -85.05004, 14.2, 96U, 0xFFU, 1797606099LL};
  if (encode_chk1_frame(neg_sos, neg_frame, sizeof(neg_frame)) == 0U ||
      !verify_chk1_frame(neg_frame) ||
      std::strncmp(neg_frame, "CHK1|-0.00012|-85.05004|14.2|96|3F|1797606099|", 46U) != 0) {
    std::fprintf(stderr, "FAIL: signed coordinate / flag mask encoding mismatch: %s\n", neg_frame);
    return 1;
  }

  // 3. Test L76K NMEA ($GNRMC / $GIRMC NavIC) parser + Null-Island rejection + INMP441 I2S RMS
  {
    auto build_nmea = [](const char* body, char* out, size_t cap) {
      uint8_t x = 0U;
      for (const char* p = body; *p != '\0'; ++p) {
        x ^= static_cast<uint8_t>(*p);
      }
      std::snprintf(out, cap, "$%s*%02X\r\n", body, static_cast<unsigned>(x));
    };

    char rmc_valid[128]{};
    // 19 deg 54.87000' N = 19.91450, 85 deg 27.72600' E = 85.46210, 22.68 kn = 42.00 km/h
    build_nmea("GIRMC,142530.00,A,1954.87000,N,08527.72600,E,22.68,184.2,201226,,,A", rmc_valid, sizeof(rmc_valid));
    L76kNmeaParser nmea;
    nmea.reset();
    if (!nmea.feed_sentence(rmc_valid) || !nmea.fix_valid() ||
        std::fabs(nmea.lat() - 19.91450) > 1e-5 ||
        std::fabs(nmea.lon() - 85.46210) > 1e-5 ||
        std::fabs(nmea.speed_kmh() - 42.00336f) > 0.05f ||
        nmea.unix_ts() != 1797776730LL) {
      std::fprintf(stderr, "FAIL: L76K $GIRMC NavIC sentence parse mismatch\n");
      return 1;
    }

    char rmc_null_island[128]{};
    build_nmea("GNRMC,142531.00,A,0000.00000,N,00000.00000,E,0.0,0.0,201226,,,N", rmc_null_island, sizeof(rmc_null_island));
    if (nmea.feed_sentence(rmc_null_island) || nmea.fix_valid()) {
      std::fprintf(stderr, "FAIL: L76K accepted Null-Island (0,0) fix\n");
      return 1;
    }

    // INMP441 I2S: quiet wind rumble vs loud high-frequency metallic impact transient
    std::array<int32_t, 64> quiet_slots{};
    std::array<int32_t, 64> crash_slots{};
    for (size_t i = 0; i < 64U; ++i) {
      quiet_slots[i] = static_cast<int32_t>(40000) << 8;  // Steady low-level DC/rumble
      const int32_t amp = (i % 2U == 0U) ? 4200000 : -4100000;  // ~114 dB SPL HF transient
      crash_slots[i] = amp << 8;
    }
    if (compute_inmp441_acoustic_prob(quiet_slots.data(), quiet_slots.size()) > 0.05f ||
        compute_inmp441_acoustic_prob(crash_slots.data(), crash_slots.size()) < 0.80f) {
      std::fprintf(stderr, "FAIL: INMP441 I2S acoustic crash probability gate failed\n");
      return 1;
    }
  }

  // 4. Test 50 Hz State Machine: South-Asian Pothole Rejection (6.5g vertical spike, bike keeps riding at 38 km/h)
  KavachStateMachine fsm;
  fsm.reset();
  ImuSample50Hz cruise{};
  cruise.az_g           = 1.0f;
  cruise.gnss_speed_kmh = 42.0f;
  cruise.lat            = 19.91450;
  cruise.lon            = 85.46210;
  cruise.gnss_fix_valid = true;
  cruise.unix_ts        = 1797606100LL;
  for (int i = 0; i < 40; ++i) {
    fsm.step_50hz(cruise);
  }
  ImuSample50Hz pothole = cruise;
  pothole.az_g = 6.5f;  // Harsh NH-16 culvert bump
  fsm.step_50hz(pothole);
  if (fsm.state() != State::TcnInference) {
    std::fprintf(stderr, "FAIL: pothole did not enter TcnInference evaluation\n");
    return 1;
  }
  for (uint32_t i = 0; i < kImmobilityWindowTicks; ++i) {
    ImuSample50Hz ride_on = cruise;
    ride_on.gnss_speed_kmh = 38.0f;
    ride_on.az_g = 1.0f + ((i % 4U == 0U) ? 0.35f : -0.25f);
    fsm.step_50hz(ride_on);
  }
  if (fsm.state() != State::RideGuardActive) {
    std::fprintf(stderr, "FAIL: pothole was not rejected back to RideGuardActive\n");
    return 1;
  }

  // 5. Test R-08 15-Second Cancel Window Abort (rider presses cancel button at t = 4.0s)
  for (int i = 0; i < 30; ++i) {
    fsm.step_50hz(cruise);
  }
  ImuSample50Hz crash = cruise;
  crash.ax_g                = -9.4f;
  crash.ay_g                = 2.1f;
  crash.az_g                = 0.2f;
  crash.gx_dps              = 380.0f;
  crash.acoustic_crash_prob = 0.88f;
  fsm.step_50hz(crash);

  ImuSample50Hz ditch_still = cruise;
  ditch_still.ax_g           = 0.92f;  // Bike lying on side (>68 deg tilt)
  ditch_still.ay_g           = 0.35f;
  ditch_still.az_g           = 0.15f;
  ditch_still.gnss_speed_kmh = 0.0f;
  for (uint32_t i = 0; i < kImmobilityWindowTicks; ++i) {
    fsm.step_50hz(ditch_still);
  }
  if (fsm.state() != State::CancelWindow15s) {
    std::fprintf(stderr, "FAIL: crash did not enter CancelWindow15s\n");
    return 1;
  }
  bool saw_siren = false;
  for (int i = 0; i < 200; ++i) {
    const StepOutput o = fsm.step_50hz(ditch_still);
    saw_siren = saw_siren || o.siren_105db_on;
  }
  if (!saw_siren) {
    std::fprintf(stderr, "FAIL: 105 dB siren did not pulse during CancelWindow15s\n");
    return 1;
  }
  ImuSample50Hz cancel_press = ditch_still;
  cancel_press.cancel_btn_pressed = true;
  for (int i = 0; i < 4; ++i) {
    fsm.step_50hz(cancel_press);
  }
  if (fsm.state() != State::RideGuardActive) {
    std::fprintf(stderr, "FAIL: R-08 button press did not cancel SOS\n");
    return 1;
  }

  // 6. Test Full Unconscious Ditch Crash -> 15.0s Expiry -> DualRfSosBurst -> AT+CMGS="112" + SX1262 865.4 MHz
  for (int i = 0; i < 30; ++i) {
    fsm.step_50hz(cruise);
  }
  fsm.step_50hz(crash);
  for (uint32_t i = 0; i < kImmobilityWindowTicks; ++i) {
    fsm.step_50hz(ditch_still);
  }
  StepOutput burst_out{};
  for (uint32_t i = 0; i < kCancelWindowTicks; ++i) {
    burst_out = fsm.step_50hz(ditch_still);
  }
  if (burst_out.state != State::DualRfSosBurst) {
    std::fprintf(stderr, "FAIL: 750 ticks (15.0s) did not transition to DualRfSosBurst\n");
    return 1;
  }
  burst_out = fsm.step_50hz(ditch_still);
  if (!burst_out.emit_rf_sos_now || burst_out.state != State::DitchBeaconLoop) {
    std::fprintf(stderr, "FAIL: DualRfSosBurst did not emit SOS and enter DitchBeaconLoop\n");
    return 1;
  }

  char live_chk1[164]{};
  const Chk1SosPayload ditch_sos = fsm.build_sos_payload(true);
  const size_t live_len = encode_chk1_frame(ditch_sos, live_chk1, sizeof(live_chk1));
  if (live_len == 0U || !verify_chk1_frame(live_chk1)) {
    std::fprintf(stderr, "FAIL: ditch CHK1 payload invalid\n");
    return 1;
  }

  // 7. Test GNSS-Denied + Mic-Silent Hardware Crash (`gnss_fix_valid=false`, `acoustic=0.0f`)
  //    Must trigger >= 82% via longitudinal/planar IMU dv impulse, while gentle garage tip-over rejects!
  {
    KavachStateMachine no_gnss_fsm;
    no_gnss_fsm.reset();
    ImuSample50Hz no_gnss_ride{};
    no_gnss_ride.az_g           = 1.0f;
    no_gnss_ride.gnss_fix_valid = false;
    no_gnss_ride.unix_ts        = 1797606200LL;
    for (int i = 0; i < 20; ++i) {
      no_gnss_fsm.step_50hz(no_gnss_ride);
    }

    // 7a. Gentle stationary tip-over (3.5g 1-tick bump, 120 dps, then lying on side) -> MUST REJECT (<82%)
    ImuSample50Hz tipover = no_gnss_ride;
    tipover.ax_g   = 3.4f;
    tipover.az_g   = 0.2f;
    tipover.gx_dps = 120.0f;
    no_gnss_fsm.step_50hz(tipover);
    ImuSample50Hz side_rest = no_gnss_ride;
    side_rest.ax_g = 0.92f;
    side_rest.ay_g = 0.35f;
    side_rest.az_g = 0.15f;
    for (uint32_t i = 0; i < kImmobilityWindowTicks; ++i) {
      no_gnss_fsm.step_50hz(side_rest);
    }
    if (no_gnss_fsm.state() != State::RideGuardActive || no_gnss_fsm.last_tcn_pct() >= kTcnTriggerPct) {
      std::fprintf(stderr, "FAIL: gentle stationary tip-over falsely triggered (%u%%)\n",
                   static_cast<unsigned>(no_gnss_fsm.last_tcn_pct()));
      return 1;
    }

    // 7b. Real GNSS-denied forest/culvert crash (9.4g longitudinal impact + 380 dps + ditch lay-down, 0 mic)
    ImuSample50Hz blind_crash = no_gnss_ride;
    blind_crash.ax_g                = -9.4f;
    blind_crash.ay_g                = 2.1f;
    blind_crash.az_g                = 0.2f;
    blind_crash.gx_dps              = 380.0f;
    blind_crash.acoustic_crash_prob = 0.0f;
    no_gnss_fsm.step_50hz(blind_crash);
    for (uint32_t i = 0; i < kImmobilityWindowTicks; ++i) {
      no_gnss_fsm.step_50hz(side_rest);
    }
    if (no_gnss_fsm.state() != State::CancelWindow15s || no_gnss_fsm.last_tcn_pct() < kTcnTriggerPct) {
      std::fprintf(stderr, "FAIL: GNSS-denied hardware crash failed to trigger >=82%% (got %u%%)\n",
                   static_cast<unsigned>(no_gnss_fsm.last_tcn_pct()));
      return 1;
    }
  }

  char at_buf[256]{};
  if (format_at_cmgs_112(live_chk1, at_buf, sizeof(at_buf)) == 0U ||
      std::strstr(at_buf, "AT+CMGS=\"112\"\rCHK1|") == nullptr) {
    std::fprintf(stderr, "FAIL: AT+CMGS=\"112\" framing invalid\n");
    return 1;
  }

  const uint32_t frf_8654 = sx1262::compute_pll_frf(865402500UL);
  const uint32_t frf_illegal_915 = sx1262::compute_pll_frf(915000000UL);
  if (frf_8654 == 0UL || frf_illegal_915 != 0UL) {
    std::fprintf(stderr, "FAIL: SX1262 WPC India 865-867 MHz frequency lock failed\n");
    return 1;
  }

  std::printf(
      "KAVACH_SELFTEST_OK crc_check=0x%04X ref_frame=%s ditch_frame=%s sx1262_865m4_frf=0x%08X\n",
      static_cast<unsigned int>(check_crc),
      frame,
      live_chk1,
      static_cast<unsigned int>(frf_8654));
  return 0;
}

#endif
