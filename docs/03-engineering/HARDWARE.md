# EMBEDDED HARDWARE POC & DEAD-ZONE EXPANSION (`F-16`) - CHAKADOLA (`ଚକାଡୋଳା`)
> Project: **CHAKADOLA** · Owner: Principal Embedded IoT, RF Telemetry & Rugged Hardware Architect · Status: Locked v1.0 (`Could` Expansion `F-16`) · Last updated: 2026-12-18
> Related: [PROJECT_BRIEF](../00-overview/PROJECT_BRIEF.md) · [MOBILE](./MOBILE.md) · [BACKEND](./BACKEND.md) · [PERFORMANCE](./PERFORMANCE.md) · [COMPLIANCE](../06-security-compliance/COMPLIANCE.md)

---

## 1. Why Optional Hardware? Solving the `2:00 AM` Ghat Ditch & Smartphone-Less Gap (`F-16`)

**CHAKADOLA's** core MVP requires **zero custom hardware** - fusing existing roadside RTSP cameras (`F-01`), mandated commercial `AIS-140` boxes (`F-02`), and zero-install smartphones (`F-03`). However, **`66.1%` of Odisha highway fatalities involve two-wheelers**, and one deadly edge case remains (`Persona P-05`):

> *A rural commuter on a ₹55,000 100cc motorcycle skids off an unlit culvert on NH-16 / NH-55 at `2:00 AM` into a `4-meter` vegetated drainage ditch. There is no CCTV camera, motorcycles are exempt from `AIS-140`, his budget phone shattered on the tarmac, and 4G LTE down inside the concrete ditch is `-124 dBm` (dead).*

To close this final physical gap for CSR / State Transport Authority (`STA`) / insurer expansion pilots, **`F-16`** specifies two ultra-low-cost, Indian-climate-hardened open-hardware nodes (reference firmware, BOM & KiCad pinout netlist shipped in [`hardware/kavach-tag/`](../../hardware/kavach-tag/)) that speak the **exact same 8-field `|`-delimited `CHK1|<lat>|<lon>|<peak_g>|<tcn_pct>|<flags>|<unix_ts>|<crc16>` 160-byte `API-03` protocol** into `crates/chakadola-ingestor`:

1. **`Kavach-Tag` (`₹690` BOM incl. 18% GST):** Matchbox-sized under-seat / handlebar two-wheeler crash & ditch-locator beacon (`ESP32-C3` + genuine `STMicro LSM6DS3TR-C` + `INMP441` IP67 mic + `SIMCom A7670C` 4G-Cat1/2G + `SX1262` `865–867 MHz` LoRa + `105 dB` strobe).
2. **`Rakshak-Box` (`₹1,450` BOM incl. 18% GST):** Solar-powered roadside dhaba / fuel-pump / blackspot emergency trauma pillar (`32650 LiFePO4` `60°C`-safe battery + **3 giant bloody-hand mushroom buttons** + `865–867 MHz` LoRa-to-4G gateway + `3W` loud Odia/Hindi Opus ATLS voice speaker).

| Scope | Hardware Deliverables |
| :--- | :--- |
| **MVP (Hackathon Repo)** | Complete verified Dec 2026 Indian BOMs (`Robu.in` / `Probots.co.in` in [`hardware/kavach-tag/bom_robu_inr690.csv`](../../hardware/kavach-tag/bom_robu_inr690.csv)), pin-level netlist ([`kicad_pinout_netlist.json`](../../hardware/kavach-tag/kicad_pinout_netlist.json)), CERN-OHL-P-2.0 [`LICENSE`](../../hardware/kavach-tag/LICENSE), and host-selftested `ESP-IDF` / PlatformIO firmware ([`src/main.cpp`](../../hardware/kavach-tag/src/main.cpp)) running a zero-heap deterministic 5-term physics+kinematic crash gate (calibrated to `M-03`'s `>=0.82` trigger threshold with live `L76K` NavIC NMEA + `INMP441` I2S acoustic RMS + GNSS-denied IMU horizontal `Δv` fallback) & 8-field `CHK1|` CRC-16 packet encoder into `chakadola-ingestor`. |
| **v1 (Field Pilot - 250 NH-16 Blackspot Bikes & 25 Dhabas)** | `2-layer FR4` JLCPCB/LionCircuits PCBs in IP67 conformal-coated enclosures, WPC ETA-certified RF modules, and Odisha STA `Rakshak` dhaba wall-mounts every `4 km` along the Tangi–Cuttack corridor. |

---

## 2. Three Critical Indian Field-Failure Engineering Choices (Why Hobbyist Designs Fail!)

Before listing the BOMs, three non-negotiable component choices separate a highway-survivable Indian trauma device from a hobby breadboard that fails 100% in Odisha's field conditions:

### 2.1 Why `SIMCom A7670C` (4G LTE Cat-1 + 2G Fallback) - and Why `SIM800L` Fails 100% on Jio!
- **The `SIM800L` Trap:** `90%` of Indian student/hackathon crash projects wire a `₹280` `SIM800L` (`2G GSM-only` quad-band modem). **Reliance Jio (`~48%` of Odisha rural subscribers) operates a pure all-IP 4G/5G LTE network with ZERO 2G GSM spectrum anywhere in India** - a Jio SIM in a `SIM800L` gets `0%` registration (`AT+CREG? -> 0,0`) 100% of the time! Furthermore, Airtel and Vi are actively refarming `900/1800 MHz` 2G carriers into 4G LTE along NH corridors.
- **Our Fix (`SIMCom A7670C-LASS`):** Native **4G LTE Cat-1 across all Indian bands (`B1 / B3 / B5 / B8 / B40 / B41` - Jio, Airtel, Vi, BSNL 4G)** for `<200 ms` `API-03` HTTPS SOS, **PLUS automatic `2G GSM/GPRS` fallback (`900/1800 MHz` BSNL/Airtel)** for `<=160-byte` `CHK1|...|<crc16>` SMS in deep forest ghats!

### 2.2 Why Genuine `STMicro LSM6DS3TR-C` - and Why Cheap `MPU-6050` Clones Cause False-Alarm Hell!
- **The `MPU-6050` Clone Trap:** InvenSense discontinued the `MPU-6050` years ago; virtually every `₹75–₹110` `GY-521` board sold online today uses remarked counterfeit/reject dies exhibiting `> 180 mg` zero-g bias drift between `25°C` and `55°C`, missing hardware FIFO tap/free-fall state machines, and `3.6 mA` active current drain that kills parked motorcycle batteries.
- **Our Fix (Genuine `STMicroelectronics LSM6DS3TR-C`):** Tape-and-reel industrial MEMS (`±16g` XL, `±2000 dps` gyro, `8 KB` smart hardware FIFO, `< 0.45 mA` high-performance / `24 µA` wake-on-motion interrupt, `-40°C to +85°C` automotive-grade thermal stability).

### 2.3 Why `32650 LiFePO4` in `Rakshak-Box` - NEVER Explosive `18650` Li-Ion in `58°C` Odisha Sun!
- **The `18650` Roadside Fire Hazard:** In May/June (`Kalbaishakhi` pre-monsoon peak), ambient air in Khordha/Bhubaneswar/Titlagarh reaches **`45°C–48°C`**, driving a pole-mounted solar enclosure's internal temperature to **`56°C–62°C`**. Charging standard `4.2V 18650` NMC/LiCoO2 lithium-ion cells above `45°C–50°C` plates metallic lithium, decomposes the SEI layer, and risks **explosive `>600°C` thermal runaway**.
- **Our Fix (`3.2V 6000mAh 32650 LiFePO4`):** Lithium Iron Phosphate's covalent `P–O` olivine bond has a thermal-runaway onset above **`270°C`** (virtually non-combustible even under nail puncture), safely charges/discharges up to **`60°C–65°C`**, and delivers **`2,000+` deep cycles (`6–8 years` maintenance-free dhaba life)** vs. `350` cycles for `18650` NMC.

---

## 3. Verified Dec 2026 Indian BOM #1: `Kavach-Tag` (`₹690` Two-Wheeler Ditch Beacon)

*Prices verified at 100-unit pilot kit / Indian street pricing (`Robu.in`, `Probots.co.in`, `Evelta India`), **inclusive of 18% GST**:*

| Subsystem | Exact Part Number | Key Specification & Purpose | Verified Unit Cost (₹ incl. 18% GST) |
| :--- | :--- | :--- | ---: |
| **RISC-V + BLE 5.0 MCU** | Espressif `ESP32-C3-MINI-1-N4` | `160 MHz` 32-bit RISC-V, `400 KB` SRAM (`1D-TCN` INT8 inference), `4 MB` Flash, BLE 5.0 Coded PHY | `₹115` |
| **Industrial 6-Axis IMU** | STMicroelectronics `LSM6DS3TR-C` | Genuine LGA-14 (`±16g` / `±2000 dps`), hardware wake-up interrupt (`INT1`) & `8 KB` crash FIFO | `₹82` |
| **IP67 Digital Crash Mic** | TDK/InvenSense `INMP441` + `ePTFE` Vent | `24-bit` I2S MEMS (`120 dB SPL` overload) behind hydrophobic IP67 `ePTFE` membrane (monsoon-wash proof) | `₹68` |
| **4G Cat-1 + 2G Modem + GNSS** | SIMCom `A7670C-LASS` + `L76K` Multi-GNSS | All-India 4G LTE (`Jio/Airtel/Vi/BSNL`) + 2G GSM SMS fallback + `NavIC/GPS` (`1.5m` fix) + u.FL FPC antenna | `₹235` |
| **WPC-Legal India LoRa Radio** | Semtech `SX1262` (`865–867 MHz` Module) | `+22 dBm` sub-GHz LoRa locked to `865.0–867.0 MHz` India ISM (`4–7 km` NLOS ditch-to-dhaba range) | `₹95` |
| **Ditch-Locator Siren & Strobe** | `105 dB` `4 kHz` Piezo + `3W` Vermilion LED | Guides `Rakshaks`/`108` EMTs to unconscious rider thrown into dark tall grass + `15s` false-alarm cancel alert | `₹28` |
| **Power, Backup & IP67 Case** | `ISO 7637-2` TVS `12V->4V` Buck + `3.2V` Supercap/LiFePO4 (`300mAh`) + Potted ABS + Cancel Button | Survives `12V` motorcycle battery shear-off during crash for `45+ mins` of strobe + LoRa/4G bursts | `₹67` |
| **TOTAL `KAVACH-TAG` BOM** | - | **Complete 4G + 2G + `865 MHz` LoRa + NavIC + IMU/Audio Two-Wheeler Ditch Beacon** | **`₹690`** |

---

## 4. Verified Dec 2026 Indian BOM #2: `Rakshak-Box` (`₹1,450` Solar Dhaba Station)

Mounted on highway dhabas, OMC petrol pumps, and NH-16 blackspot guardhouses:

| Subsystem | Exact Part Number | Key Specification & Purpose | Verified Unit Cost (₹ incl. 18% GST) |
| :--- | :--- | :--- | ---: |
| **MCU + Audio Engine** | Espressif `ESP32-S3-WROOM-1-N16R8` | `16 MB` Flash storing **offline Odia + Hindi Opus ATLS voice prompts** + vector DSP | `₹225` |
| **4G Cat-1 / 2G Backhaul** | SIMCom `A7670C` Breakout + High-Gain `5 dBi` Whip | Relays button presses AND incoming ditch `Kavach-Tag` LoRa packets to `chakadola-ingestor` | `₹245` |
| **India ISM LoRa Receiver** | Semtech `SX1262` (`865–867 MHz`) + `866 MHz` Dipole | Always-listening `SF10 / BW125` ditch-beacon gateway covering `5 km` highway radius | `₹135` |
| **`60°C`-Safe Battery** | **`32650 LiFePO4` (`3.2V`, `6,000 mAh` / `19.2 Wh`)** + `1S` LiFePO4 BMS | **Zero explosion risk in `58°C` roadside sun**; `7 days` autonomy with zero sunlight (monsoon cyclone) | `₹240` |
| **Solar Panel & MPPT** | `6V 5W` Tempered-Glass Poly Solar + `CN3058E` IC | Dedicated `3.60V` float `LiFePO4` solar MPPT charger + reverse-polarity protection | `₹235` |
| **3 Bloody-Hand Buttons** | `3 × 30mm` IP65 Industrial Mushroom Pushbuttons | **RED (`CRASH/BLEED`)** · **AMBER (`FIRE/TRAPPED`)** · **GREEN (`SPEAK/CANCEL`)** - operable with elbow/palm | `₹135` |
| **Loud Highway Voice Out** | `MAX98357A` `3W` I2S Amp + `50mm` IP65 Mylar Speaker | Projects crystal-clear `92 dB` Odia/Hindi ATLS instructions over highway truck traffic | `₹110` |
| **Enclosure & Mounting** | UV-Stabilized IP65 Polycarbonate Box + Pole Clamp | High-visibility `#FCFCFC` face with `#D9381E` *Chakadola* reflective retro-reflective ring | `₹125` |
| **TOTAL `RAKSHAK-BOX` BOM** | - | **Complete Solar `LiFePO4` LoRa-to-4G Dhaba Trauma Station** | **`₹1,450`** |

---

## 5. ASCII Pinout & Hardware Block Wiring Diagrams

### 5.1 `Kavach-Tag` (`ESP32-C3-MINI-1`) Pinout & Power-Integrity Architecture

```text
  [Bike 12V Ignition/Batt] ---> [SMBJ18A TVS + Reverse-Diode] ---> [MP1584 Buck: 3.60V Rail]
                                                                          |
                                       +----------------------------------+---> [3.2V LiFePO4 Backup + 2200uF Low-ESR Cap]
                                       |                                        (Absorbs 1.8A GSM 2G TX current spikes!)
                                       v
                         +---------------------------+
  [LSM6DS3TR-C 6-Axis]   |     ESP32-C3-MINI-1       |   [SX1262 865-867 MHz LoRa]
   SDA  <--------------->| GPIO 8 (I2C_SDA, 400kHz)  |   GPIO 4 (SPI_SCK)  |--------------> SCK
   SCL  <--------------->| GPIO 9 (I2C_SCL)          |   GPIO 6 (SPI_MOSI) |--------------> MOSI
   INT1 ---------------->| GPIO 2 (RTC Wake-on-6g!)  |   GPIO 5 (SPI_MISO) |<-------------- MISO
                         |                           |   GPIO 7 (LORA_NSS) |--------------> NSS
  [INMP441 IP67 Mic]     |                           |   GPIO 3 (LORA_DIO1)|<-------------- DIO1 (TX/RX IRQ)
   SCK  <----------------| GPIO 10 (I2S_BCLK)        |
   WS   <----------------| GPIO 0  (I2S_LRCLK)       |   [SIMCom A7670C 4G-Cat1/2G + L76K NavIC]
   SD   ---------------->| GPIO 1  (I2S_DIN)         |   GPIO 21 (UART0_TX)|--------------> RXD (115200 8N1)
                         |                           |   GPIO 20 (UART0_RX)|<-------------- TXD
  [IP67 Cancel Button]-->| GPIO 18 (Active-Low Pull) |   GPIO 19 (PWRKEY)  |--------------> PWRKEY
                         |         GPIO 12 (PWM/FET) |------------------------------------> [105 dB Piezo + 3W Strobe]
                         +---------------------------+
```

### 5.2 `Rakshak-Box` (`ESP32-S3-WROOM-1`) Pinout Summary

```text
  [6V 5W Solar] --> [CN3058E MPPT (3.60V Float)] --> [32650 LiFePO4 6000mAh + BMS] --> [LDO 3.3V Logic + Direct VBAT Modem]
                                                               |
                     +-----------------------------------------+-----------------------------------------+
                     |                              ESP32-S3-WROOM-1-N16R8                               |
                     +-----------------------------------------------------------------------------------+
  30mm Buttons:      | GPIO 4 <- [RED: CRASH/108]    | GPIO 5 <- [AMBER: FIRE/VEERA] | GPIO 6 <- [GREEN: SPEAK/CANCEL]
  SX1262 (866 MHz):  | GPIO 12 (SCK), GPIO 11 (MOSI), GPIO 13 (MISO), GPIO 10 (NSS), GPIO 14 (DIO1), GPIO 9 (RST)
  A7670C 4G/2G:      | GPIO 17 (UART1_TX -> RXD), GPIO 18 (UART1_RX <- TXD), GPIO 8 (PWRKEY)
  MAX98357A 3W Amp:  | GPIO 15 (I2S_BCLK), GPIO 16 (I2S_LRC), GPIO 7 (I2S_DOUT) ---> [50mm IP65 Weatherproof Speaker]
  INMP441 Dhaba Mic: | GPIO 41 (I2S1_SCK), GPIO 42 (I2S1_WS), GPIO 2 (I2S1_SD)  ---> Hands-Free Odia/Hindi Triage Slot
```

---

## 6. Deterministic Firmware State Machine (`ESP-IDF` / PlatformIO)

```mermaid
stateDiagram-v2
    [*] --> DEEP_SLEEP_PARKED: Engine Off > 180s (28 µA)
    DEEP_SLEEP_PARKED --> RIDE_GUARD_ACTIVE: LSM6DS3TR-C INT1 Vibration (>0.3g)

    RIDE_GUARD_ACTIVE --> TCN_INFERENCE: FIFO Shock (>3.2g) OR Bike Tilt >58°
    TCN_INFERENCE --> RIDE_GUARD_ACTIVE: P(crash) < 0.82 OR Speed Resumes >12 km/h (Pothole!)
    TCN_INFERENCE --> CANCEL_WINDOW_15S: P(crash) >= 0.82 + Post-Impact Stillness

    CANCEL_WINDOW_15S --> RIDE_GUARD_ACTIVE: Rider Presses Cancel Button within 15s
    CANCEL_WINDOW_15S --> DUAL_RF_SOS_BURST: 15s Timeout Expired (Rider Unconscious!)

    DUAL_RF_SOS_BURST --> DITCH_BEACON_LOOP: Parallel TX:\n1. SX1262 865.4 MHz LoRa CHK1| Broadcast\n2. A7670C 4G HTTPS API-03 -> 2G SMS 112 Fallback\n3. BLE 5.0 Coded PHY Rah-Veer Beacon
    DITCH_BEACON_LOOP --> [*]: 105 dB Siren Chirp + 3W Strobe every 4s until EMT Reset
```

- **Zero-Allocation TinyML & Kinematic Gate:** In MVP (`hardware/kavach-tag/src/main.cpp`), `compute_tcn_confidence_pct()` executes a zero-heap deterministic 5-term physics+kinematic crash scorer (`peak_g` impulse, `INMP441` I2S acoustic RMS, `L76K` GNSS/IMU horizontal `Δv` velocity collapse, post-impact stillness, and `>58°` bike tilt) calibrated to `M-03`'s `>=0.82` (`82%`) trigger gate; in v1 field production, the exact `22.6 KB` (`22,604 B`) INT8 `1D-TCN` weights (`M-03`) compile directly into flash (`rodata`) via `TFLite Micro` / `esp-nn` (`<15 ms` on `160 MHz` `ESP32-C3` using `38 KB` static tensor arena RAM).
- **Store-Carry-Forward Mesh Resilience (`R-07`):** Even if **both** 4G and 2G are `0` bars inside a deep concrete ditch, the `SX1262` `865.4 MHz` LoRa chirp (`SF10`, `146 dB` link budget) reaches either the nearest `4 km` dhaba `Rakshak-Box` OR any passing `108` ambulance / `AIS-140` commercial truck gateway, which immediately forwards the `CHK1|` packet to `crates/chakadola-ingestor`!

---

## 7. Indian Regulatory, RF & Safety Compliance (`WPC`, `BIS`, `TEC`, `AIS`)

| Regulatory Body & Standard | Requirement | CHAKADOLA `F-16` Hardware Compliance Design |
| :--- | :--- | :--- |
| **WPC (DoT) Sub-GHz ISM Rules** (`G.S.R. 564(E)`) | License-exempt LoRa in India is strictly **`865.0–867.0 MHz`** (`<= 1W` / `+30 dBm` ERP, `<= 1%` duty cycle). *(`433 MHz` & US `915 MHz` / EU `868 MHz` are ILLEGAL in India!)* | Firmware frequency table hard-locks `SX1262` channels to **`865.0625`, `865.4025`, and `865.9850 MHz`** at `+20 dBm` (`100 mW`) with `0.4%` emergency duty-cycle limiter; v1 uses WPC ETA pre-certified `SX1262` stamp module. |
| **BIS Battery Safety (`IS 16046-2 / IEC 62133-2`)** | Secondary lithium cells sold/deployed in India require BIS CRS registration & thermal abuse protection. | Uses BIS-registered `32650 LiFePO4` cells with hardware `NTC` `63°C` charge cutoff, `3.65V` over-voltage & `2.50V` under-voltage BMS protection. |
| **TEC `MTCTE` & `IMEI` Registration (DoT)** | All cellular modems on Indian telecom networks require valid GSMA TAC/IMEI and TEC approval. | `SIMCom A7670C-LASS` ships with factory-programmed GSMA IMEI and Indian carrier VoLTE/Cat-1 certification across Jio, Airtel, Vi, and BSNL. |
| **ARAI Automotive Non-Interference (`AIS-004-3` / `AIS-140`)** | Aftermarket 2W accessories must not splice OEM ABS/ECU CAN wiring or induce voltage spikes. | `Kavach-Tag` uses **zero CAN/ECU splicing** - attaches completely standalone via `2-wire` fused (`1A` blade fuse) ring-lug to `12V` battery terminals (or pure internal `LiFePO4` swap-pack). |
