# `F-16` Open-Hardware Dead-Zone Pack - `Kavach-Tag` (`₹690`) & `Rakshak-Box` (`₹1,450`)

> **Project:** **CHAKADOLA (`ଚକାଡୋଳା`)** · **IIT Madras CoERS & RBG Labs Road Safety Hackathon 2027** (`Unstop #1849206`, Theme 03)
> **Hardware License:** [`CERN-OHL-P-2.0`](./LICENSE) (`SPDX-License-Identifier: CERN-OHL-P-2.0`)
> **Canonical Specs:** [`docs/03-engineering/HARDWARE.md`](../../docs/03-engineering/HARDWARE.md) · [`crates/chakadola-ingestor/src/sms_codec.rs`](../../crates/chakadola-ingestor/src/sms_codec.rs) · [`docs/00-overview/HACKATHON_PLAN.md`](../../docs/00-overview/HACKATHON_PLAN.md)

> [!NOTE]
> **Card 02 PoC Track Scope Declaration (Software-Track PoC):** CHAKADOLA's official **Card 02 Proof of Concept** submission is a **Software PoC** (`100%` runnable offline via `docker compose up --build -d` / `just demo` with zero custom hardware required). This `hardware/kavach-tag/` directory is included strictly as an optional Phase-2 (`F-16` *Could*) open-hardware companion reference design (`kicad_pinout_netlist.json`, ASCII circuit/wiring diagram, `bom_robu_inr690.csv`, and host-bench-tested C++17 `src/main.cpp` via `-DKAVACH_HOST_SELFTEST`); no physical PCB build is claimed for the Card 02 software submission, with physical enclosure fabrication scheduled for Phase-2 CSR ghat trials.

---

## 1. System Architecture & Field-Survival Engineering

**CHAKADOLA** requires zero custom hardware for its core corridor deployment, fusing existing roadside RTSP cameras (`F-01`), commercial `AIS-140` boxes (`F-02`), and zero-install smartphones (`F-03`). However, **`66.1%` of Odisha highway fatalities involve two-wheelers**, creating a fatal rural blind spot (`Persona P-05`):

- Motorcycles are exempt from `AIS-140` mandates.
- Unlit ghat culverts and forest stretches (`NH-59` Kalinga Ghat, `NH-55` Angul–Sambalpur, `NH-16` Tangi–Khordha cuttings) lack CCTV coverage and drop 4G LTE down inside `4 m` concrete/vegetated drainage ditches (`-124 dBm` RSRP - completely detached).
- Budget smartphones frequently shatter on tarmac impact or sit locked inside pockets while the rider lies unconscious (`GCS <= 8`).

This open-hardware pack closes that physical gap with two Indian-climate-hardened nodes that emit the **exact same 8-field `CHK1` ASCII wire frame** consumed by `crates/chakadola-ingestor` (`API-03`, `<1.8 ms` decode):

| Node | Verified Pilot BOM (incl. 18% GST) | Form Factor & Mounting | Core Silicon & Power | Role in Minutes `0–10` |
| :--- | ---: | :--- | :--- | :--- |
| **`Kavach-Tag` (`Rev-A`)** | **`₹690.00`** ([`bom_robu_inr690.csv`](./bom_robu_inr690.csv)) | Potted `IP67` ABS matchbox (`58 × 35 × 22 mm`), standalone 2-wire fused `12V` battery ring-lug | `ESP32-C3-MINI-1-N4` + genuine `LSM6DS3TR-C` + `INMP441` + `SIMCom A7670C-LASS` (`L76K` NavIC) + `SX1262` (`865 MHz`) + `3.2V 300 mAh LiFePO4` | 50 Hz IMU+Acoustic crash & immobility detector, `R-08` `15s` `105 dB` cancel window, `4G -> 2G SMS 112 -> 865 MHz LoRa` SOS + ditch siren/strobe |
| **`Rakshak-Box` (`Rev-A`)** | **`₹1,450.00`** ([`HARDWARE.md §4`](../../docs/03-engineering/HARDWARE.md)) | `IP65` pole/wall trauma station at NH dhabas, OMC pumps & blackspot guardhouses every `4–5 km` | `ESP32-S3-WROOM-1-N16R8` + `SX1262` (`866 MHz` dipole) + `A7670C` (`5 dBi` whip) + `MAX98357A` `3W` Odia/Hindi ATLS speaker + `32650 LiFePO4` (`6,000 mAh`) + `5W` solar `CN3058E` MPPT | Receives `Kavach-Tag` ditch LoRa chirps (`4–8 km`) and relays to `API-03`, plus 3 palm/elbow `30 mm` mushroom buttons (`CRASH` / `FIRE-VEERA` / `SPEAK-CANCEL`) |

### 1.1 Four Non-Negotiable Indian Hardware Decisions

1. **`SIMCom A7670C-LASS` (4G Cat-1 + 2G GSM Fallback) instead of `SIM800L`:** Reliance Jio (`~48%` of rural Odisha subscribers) runs an all-IP 4G/5G network with **zero 2G GSM spectrum** (`SIM800L` fails registration `100%` of the time on Jio). `A7670C-LASS` supports Indian 4G LTE bands (`B1/B3/B5/B8/B40/B41`) for `<200 ms` `API-03` HTTPS POSTs and drops automatically to `900/1800 MHz` 2G GSM `AT+CMGS="112"` on BSNL/Airtel/Vi in deep forest ghats, backed by a `2200 µF` low-ESR reservoir capacitor to absorb `1.8 A` `577 µs` GSM TDMA current spikes (`<180 mV` rail droop).
2. **Genuine `STMicroelectronics LSM6DS3TR-C` instead of Counterfeit `MPU-6050` Modules:** Remarked `GY-521` boards exhibit `>180 mg` thermal bias drift across `25°C–55°C` and draw `3.6 mA` parked. Genuine `LSM6DS3TR-C` (`WHO_AM_I = 0x6A`) holds automotive-grade stability (`-40°C` to `+85°C`) and wakes the `ESP32-C3` RTC (`GPIO2`) from `28 µA` deep sleep via `INT1` hardware wake-on-motion.
3. **`3.2V LiFePO4` Chemistry (`>270°C` Olivine Thermal Stability) instead of `18650` NMC Li-Ion:** Pre-monsoon Odisha tarmac and pole enclosures reach **`56°C–62°C`**, where `4.2V` NMC/LiCoO2 cells plate lithium and risk thermal runaway. Both `Kavach-Tag` (`IFR14500 300 mAh` for `45+ min` post-battery-shear beacon operation) and `Rakshak-Box` (`32650 6,000 mAh` for `7-day` cyclone autonomy) use BIS-compliant `3.2V LiFePO4` cells with `63°C` NTC cutoff.
4. **`ESP32-C3-MINI-1-N4` `DIO` Flash Mode Pin Release:** Setting `board_build.flash_mode = dio` in [`platformio.ini`](./platformio.ini) frees internal QSPI `SPIHD`/`SPIWP` lines (`GPIO12` and `GPIO13`) cleanly for `SIREN_STROBE_PWM` and `SX1262 LORA_BUSY` without colliding with `GPIO8`/`GPIO9` (`I2C` pull-ups simultaneously satisfy `ESP32-C3` normal SPI boot strapping).

### 1.2 Pinout & Deterministic 50 Hz State Machine

Full component pins and 21 PCB nets are exported in [`kicad_pinout_netlist.json`](./kicad_pinout_netlist.json):

```text
  [12V Bike Batt] -> [1A Fuse + SMBJ18A ISO 7637-2 TVS] -> [MP1584 3.60V] -+-> [3.2V 300mAh LiFePO4 + 2200uF Cap] -> [A7670C VBAT]
                                                                            +-> [HT7833 3.3V LDO] -> [ESP32-C3 + LSM6DS3 + INMP441 + SX1262]

  LSM6DS3TR-C (0x6A)  <-- I2C 400kHz (SDA=GPIO8, SCL=GPIO9, INT1=GPIO2) --> ESP32-C3-MINI-1-N4
  INMP441 IP67 Mic    <-- I2S 16kHz  (BCLK=GPIO10, WS=GPIO0, SD=GPIO1)  -->   |
  IP67 Cancel Switch  --> Active-Low (GPIO18, 60ms 3-tick debounce)     -->   +--> GPIO12 MOSFET -> 105 dB 4kHz Piezo + 3W Strobe
  SX1262 865MHz LoRa  <-- SPI 8MHz   (SCK=4, MISO=5, MOSI=6, NSS=7,     -->   |
                                      DIO1=GPIO3, BUSY=GPIO13)                +--> UART1 115200 (RX=GPIO20, TX=GPIO21, PWRKEY=GPIO19) -> A7670C
```

The `50 Hz` (`20 ms` deterministic tick) firmware in [`src/main.cpp`](./src/main.cpp) executes six bounded states:
1. `DeepSleepParked` (`28 µA` after `180 s` engine-off stillness; wakes on `INT1 > 0.3g`).
2. `RideGuardActive` (`50 Hz` cruising tracker; enters `TcnInference` on `>= 4.2g` shock or `>= 3.2g` with `>= 58°` lean/rollover).
3. `TcnInference` (`125` ticks = `2.5 s` post-shock immobility & ride-harmonic evaluation using live `L76K` `$GNRMC`/`$GIRMC` NavIC NMEA ground speed + `INMP441` 24-bit I2S metallic transient RMS, with **GNSS-denied IMU horizontal `dv` velocity-collapse fallback** so culvert/canopy crashes with `0` satellites still trigger `>= 82%`, while **rejecting South-Asian potholes (`R-08`)** and gentle stationary tip-overs).
4. `CancelWindow15s` (**`R-08` `15,000 ms` = `750` ticks**: pulses `105 dB` piezo + `3W` vermilion strobe at `2 Hz`; pressing `GPIO18` aborts cleanly with zero RF packets; `15s` expiry sets `FLAG_CANCEL_WINDOW_ELAPSED = 0x01`).
5. `DualRfSosBurst` (encodes 8-field `CHK1` frame; transmits `SX1262` `865.4025 MHz` LoRa frame + `A7670C` `API-03` HTTPS / `AT+CMGS="112"` GSM-7 SMS).
6. `DitchBeaconLoop` (`120 ms` `105 dB` siren + `3W` strobe chirp every `4.0 s` for `45+ mins` to guide `Rakshaks`/`108` EMTs to an unconscious rider in tall grass; `3.0 s` button hold resets after extraction).

---

## 2. Kalinga Ghat `865 MHz` WPC India LoRa & `900 MHz` 2G Link Budget

Under India's **WPC Sub-GHz License-Exempt Rules (`G.S.R. 564(E)`)**, sub-GHz telemetry is strictly restricted to **`865.0–867.0 MHz`** (`<= +30 dBm` ERP, `<= 1%` duty cycle; `433 MHz`, EU `868 MHz`, and US `915 MHz` are prohibited). `sx1262::compute_pll_frf()` hard-locks channels to **`865.0625`**, **`865.4025`**, and **`865.9850 MHz`** and rejects out-of-band frequencies at compile/runtime, while `sx1262::DutyCycleGuard` caps airtime below **`0.40%`** (`494 ms` ToA per `125 s` window).

### 2.1 Worst-Case Kalinga Ghat Ditch-to-Dhaba RF Budget (`4.5 km` NLOS)

Scenario: Motorcycle skids off a wet Kalinga Ghat (`NH-59` Kandhamal–Ganjam escarpment) hairpin into a **`4 m` deep concrete-and-sal-foliage drainage culvert** during monsoon rain; nearest solar `Rakshak-Box` sits **`4.5 km` down-corridor** on a `6 m` roadside dhaba mast.

| Parameter | Symbol / Mode | Value | Engineering Justification |
| :--- | :--- | ---: | :--- |
| **Center Frequency (India WPC ISM Ch-1)** | $f_c$ | `865.4025 MHz` | Legal WPC `865–867 MHz` allocation (`FRF = 0x361670A4`) |
| **LoRa Modulation (`SX1262`)** | `SF10 / BW125 / CR 4/5` | `58 B` `CHK1` | `12`-symbol preamble, explicit header + hardware CRC; Time-on-Air `~493.6 ms` |
| **Conducted TX Power (`Kavach-Tag`)** | $P_{\text{tx}}$ | `+20.0 dBm` | `100 mW` (`SX1262` HP PA `paDutyCycle=0x04, hpMax=0x07`) |
| **TX Antenna Gain (Under-Seat Potted Helical)** | $G_{\text{tx}}$ | `-2.5 dBi` | Includes chassis proximity detuning; net EIRP `+17.5 dBm` (`<< +30 dBm` WPC cap) |
| **RX Antenna Gain (`Rakshak-Box` `866 MHz` Dipole)** | $G_{\text{rx}}$ | `+2.5 dBi` | `+3.0 dBi` fiberglass omni minus `0.5 dB` `RG-316` pigtail insertion loss |
| **Free-Space Path Loss (`4.5 km` @ `865.4 MHz`)** | $\text{FSPL}$ | `-104.2 dB` | $32.44 + 20\log_{10}(865.4) + 20\log_{10}(4.5) = 104.24\text{ dB}$ |
| **`4 m` Ditch Lip Knife-Edge Diffraction** | $L_{\text{diff}}$ | `-16.4 dB` | Fresnel parameter $\nu \approx 1.45$ grazing concrete culvert wall |
| **Wet Sal/Teak Foliage & Hairpin Clutter** | $L_{\text{foliage}}$ | `-14.5 dB` | `ITU-R P.833` wet tropical canopy + wet chassis polarization loss |
| **Total NLOS Propagation Loss (`4.5 km`)** | $L_{\text{total}}$ | **`-135.1 dB`** | Combined path + culvert diffraction + monsoon foliage loss |
| **Received Signal Power at `Rakshak-Box`** | $P_{\text{rx}}$ | **`-115.1 dBm`** | $+20.0 - 2.5 + 2.5 - 135.1 = -115.1\text{ dBm}$ |
| **`SX1262` `SF10 / BW125` Demodulation Floor** | $S_{\text{rx}}$ | **`-132.0 dBm`** | $-174 + 10\log_{10}(125{,}000) + 6\text{ dB NF} - 15\text{ dB SNR}_{\text{SF10}}$ |
| **Net Ghat Ditch Link Margin (`4.5 km` NLOS)** | **$M_{\text{link}}$** | **`+16.9 dB`** | **`>99.2%` packet delivery (`4–7 km` dense NLOS; `8+ km` semi-LOS)** |

**Multi-Rail Dead-Zone Comparison Inside the Same `4 m` Ditch:**
- **`4G LTE B40 (2300 MHz)` / `B3 (1800 MHz)`:** `-124 dBm` (`< -118 dBm` attach floor - **fails**).
- **`2G GSM 900 MHz` (`A7670C` Class-4 `+33 dBm` / `2W` burst):** `-108 dBm` (`1 dB` above `-109 dBm` `SDCCH` `AT+CMGS="112"` SMS sensitivity where a rural BSNL/Airtel macro cell has ghat coverage).
- **`865.4 MHz` `SX1262` `SF10` LoRa:** `-115.1 dBm` against a **`-132.0 dBm`** spread-spectrum floor (**`+16.9 dB` margin**), bridging the final granite-shadowed stretches via roadside `Rakshak-Box` units or passing `108` ambulance LoRa gateways.

---

## 3. Canonical 8-Field `CHK1` Wire Protocol

`kavach::encode_chk1_frame()` implements exact byte-for-byte parity with [`crates/chakadola-ingestor/src/sms_codec.rs`](../../crates/chakadola-ingestor/src/sms_codec.rs):

```text
CHK1|<lat:.5>|<lon:.5>|<peak_g:.1>|<tcn_pct>|<flags:02X>|<unix_ts>|<crc16:04X>
CHK1|19.85123|85.33012|9.4|87|03|1797606000|B29E
```

- **CRC Algorithm:** `CRC-16/CCITT-FALSE` (`poly = 0x1021`, `init = 0xFFFF`, no reflection, `xorout = 0x0000`, `check("123456789") = 0x29B1`) computed over all ASCII bytes preceding the final `|`.
- **Flags (`0x00..0x3F`):** `0x01` = 15s `R-08` cancel elapsed · `0x02` = `INMP441` acoustic crash · `0x04` = rollover / `>58°` tilt · `0x08` = bystander/`Rakshak-Box` · `0x10` = dead-zone LoRa/SMS queued · `0x20` = manual SOS.

---

## 4. Bench Test & Hardware Verification Guide

### 4.1 Zero-Hardware Host C++17 Deterministic Self-Test

Compile and run [`src/main.cpp`](./src/main.cpp) directly on Linux, macOS, or Windows (`g++` / `clang++`) or via PlatformIO `native_bench`:

```bash
# Option A: Direct C++17 compiler (zero external dependencies)
g++ -std=c++17 -Wall -Wextra -Werror -pedantic -O2 -DKAVACH_HOST_SELFTEST \
  hardware/kavach-tag/src/main.cpp -o /tmp/kavach_bench && /tmp/kavach_bench

# Option B: PlatformIO native environment
pio run -d hardware/kavach-tag -e native_bench && .pio/build/native_bench/program
```

The self-test asserts:
1. `CRC-16/CCITT-FALSE("123456789") == 0x29B1`.
2. Byte-exact `CHK1` round-trip & tamper rejection matching `sms_codec.rs` (`lat=19.85123, lon=85.33012, peak_g=9.4, tcn_pct=87, flags=0x03, ts=1797606000`).
3. **50 Hz Pothole Rejection (`R-08`):** `6.5g` vertical NH-16 culvert strike while cruising at `38 km/h` returns cleanly to `RideGuardActive` with zero false alarms.
4. **`R-08` `15s` Cancel Abort:** `9.4g` side-slide enters `CancelWindow15s` (`105 dB` siren pulsing), and pressing `GPIO18` at `t = 4.0 s` aborts SOS cleanly.
5. **Unconscious Ditch Crash Full Loop:** `9.4g` impact + `>68°` ditch lay-down + `750` ticks (`15.0 s`) stillness emits `DualRfSosBurst`, formats valid `AT+CMGS="112"` GSM-7 PDU text, locks `SX1262` to `865.4025 MHz` (`0x361670A4`) while rejecting illegal `915 MHz`, and enters `DitchBeaconLoop`.
6. **Live `L76K` NavIC NMEA, `INMP441` I2S RMS & GNSS-Denied `dv` Fallback:** Verifies `$GIRMC` / `$GNRMC` checksum + Null-Island `(0,0)` rejection, 24-bit I2S high-frequency crash transient detection, gentle stationary tip-over rejection (`<82%`), and `>=82%` trigger on GNSS-denied + mic-silent culvert crashes.

### 4.2 Flash Physical `ESP32-C3-MINI-1` Hardware

```bash
pio run -d hardware/kavach-tag -e esp32c3_kavach_tag -t upload
pio device monitor -d hardware/kavach-tag -b 115200
```

### 4.3 Live Wire Injection into `chakadola-ingestor` (`API-03`)

With `just demo` running locally, inject the exact `CHK1` frame produced by `Kavach-Tag` into `chakadola-ingestor` (`:8081` or `:8080` gateway):

```bash
curl -sS -X POST http://localhost:8081/api/v1/ingest/mobile-sos \
  -H "Content-Type: application/json" \
  -d '{"transport_channel":"BLE_LORA_RELAY","sms_body":"CHK1|19.91450|85.46210|9.6|98|17|1797606100|F8BF"}'
```
