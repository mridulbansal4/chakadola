"use client";

import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Cpu,
  MessageSquareCode,
  Radio,
  ShieldCheck,
  Signal,
} from "lucide-react";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { Pill, PillLink } from "@/components/ui/Pill";
import { ApiError, apiPost, describeError } from "@/lib/api";
import { formatInr, shortHash } from "@/lib/format";

const ICON = { size: 16, strokeWidth: 1.5, "aria-hidden": true } as const;

export const CHK1_PREFIX = "CHK1";
export const CHK1_MAX_CHARS = 160;
export const CHK1_FLAGS_MASK = 0x3f;
/** Deterministic SSR seed timestamp matching `crates/chakadola-ingestor/src/sms_codec.rs` test vector. */
const INITIAL_SSR_UNIX_TS = 1_797_606_000;

export const CHK1_FLAGS = {
  CANCEL_WINDOW_ELAPSED: 0x01,
  ACOUSTIC_CRASH: 0x02,
  ROLLOVER_OR_COLLAPSE: 0x04,
  BYSTANDER_CONFIRMED: 0x08,
  OFFLINE_LORA_QUEUED: 0x10,
  MANUAL_SOS: 0x20,
} as const;

export interface Chk1SmsInput {
  lat: number;
  lon: number;
  peakG: number;
  tcnPct: number;
  flags: number;
  unixTs: number;
}

export interface DecodedChk1Sms {
  lat: number;
  lon: number;
  peakG: number;
  tcnPct: number;
  flags: number;
  unixTs: number;
  crcHex: string;
  crcOk: boolean;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

/**
 * CRC-16/CCITT-FALSE (poly 0x1021, init 0xFFFF, no reflection, xorout 0x0000).
 * Matches `apps/rakshak-pwa/src/sos/smsCodec.ts` and `crates/chakadola-ingestor/src/sms_codec.rs` byte-for-byte.
 * Standard check value for `"123456789"` is `0x29B1`.
 */
export function crc16CcittFalse(input: string): number {
  let crc = 0xffff;
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);
    if (code > 0x7f) {
      throw new Error("CHK1 body must be pure 7-bit ASCII");
    }
    crc ^= code << 8;
    for (let b = 0; b < 8; b++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc;
}

/** Encodes a canonical 8-field `CHK1|lat|lon|peak_g|tcn_pct|flags|unix_ts|crc16` 2G GSM SMS payload (<=160 chars). */
export function encodeChk1Sms(p: Chk1SmsInput): string {
  if (![p.lat, p.lon, p.peakG, p.tcnPct, p.unixTs].every(Number.isFinite)) {
    throw new Error("CHK1 fields must be finite numbers");
  }
  const lat = clamp(p.lat, -90, 90).toFixed(5);
  const lon = clamp(p.lon, -180, 180).toFixed(5);
  const peakG = clamp(p.peakG, 0, 200).toFixed(1);
  const tcnPct = Math.round(clamp(p.tcnPct, 0, 100)).toString();
  const flags = (p.flags & CHK1_FLAGS_MASK).toString(16).toUpperCase().padStart(2, "0");
  const unixTs = Math.max(0, Math.floor(p.unixTs)).toString();
  const head = [CHK1_PREFIX, lat, lon, peakG, tcnPct, flags, unixTs].join("|");
  const crc = crc16CcittFalse(head).toString(16).toUpperCase().padStart(4, "0");
  const body = `${head}|${crc}`;
  if (body.length > CHK1_MAX_CHARS) {
    throw new Error(`CHK1 frame exceeds ${CHK1_MAX_CHARS} GSM-7 characters`);
  }
  return body;
}

/** Decodes and CRC-verifies an 8-field `CHK1|...` SMS payload. */
export function decodeChk1Sms(raw: string): DecodedChk1Sms {
  const trimmed = raw.trim();
  if (trimmed.length > CHK1_MAX_CHARS) {
    throw new Error("CHK1 body exceeds 160 characters");
  }
  const parts = trimmed.split("|");
  if (parts.length !== 8 || parts[0] !== CHK1_PREFIX || (parts[7]?.length ?? 0) !== 4) {
    throw new Error("Malformed CHK1 8-field frame");
  }
  const cut = trimmed.lastIndexOf("|");
  const head = trimmed.slice(0, cut);
  const crcHex = (parts[7] ?? "").toUpperCase();
  const crcOk = /^[0-9A-F]{4}$/.test(crcHex) && crc16CcittFalse(head) === Number.parseInt(crcHex, 16);
  const lat = Number(parts[1]);
  const lon = Number(parts[2]);
  const peakG = Number(parts[3]);
  const tcnPct = Number(parts[4]);
  const flags = /^[0-9A-Fa-f]{1,2}$/.test(parts[5] ?? "") ? Number.parseInt(parts[5] ?? "0", 16) : Number.NaN;
  const unixTs = Number(parts[6]);
  if (
    !Number.isFinite(lat) ||
    lat < -90 ||
    lat > 90 ||
    !Number.isFinite(lon) ||
    lon < -180 ||
    lon > 180 ||
    !Number.isFinite(peakG) ||
    peakG < 0 ||
    peakG > 200 ||
    !Number.isInteger(tcnPct) ||
    tcnPct < 0 ||
    tcnPct > 100 ||
    !Number.isInteger(flags) ||
    flags < 0 ||
    flags > CHK1_FLAGS_MASK ||
    !Number.isInteger(unixTs)
  ) {
    throw new Error("CHK1 field out of valid physical range");
  }
  return { lat, lon, peakG, tcnPct, flags, unixTs, crcHex, crcOk };
}

export interface BomLineItem {
  subsystem: string;
  partNumber: string;
  specification: string;
  costInr: number;
}

/** Verified Dec 2026 Indian BOM #1: Kavach-Tag (₹690 incl. 18% GST, `docs/03-engineering/HARDWARE.md` §3). */
export const KAVACH_TAG_BOM: ReadonlyArray<BomLineItem> = [
  {
    subsystem: "RISC-V + BLE 5.0 MCU",
    partNumber: "ESP32-C3-MINI-1-N4",
    specification: "160 MHz 32-bit RISC-V, 400 KB SRAM (14.2 ms INT8 1D-TCN), 4 MB flash, BLE Coded PHY",
    costInr: 115,
  },
  {
    subsystem: "Industrial 6-axis IMU",
    partNumber: "STMicro LSM6DS3TR-C",
    specification: "Genuine LGA-14 (±16g / ±2000 dps), 8 KB crash FIFO, 24 µA INT1 wake-on-motion",
    costInr: 82,
  },
  {
    subsystem: "IP67 digital crash mic",
    partNumber: "TDK INMP441 + ePTFE vent",
    specification: "24-bit I2S MEMS (120 dB SPL overload) behind monsoon-proof hydrophobic membrane",
    costInr: 68,
  },
  {
    subsystem: "4G Cat-1 + 2G + GNSS",
    partNumber: "SIMCom A7670C-LASS + L76K",
    specification: "All-India 4G LTE (Jio/Airtel/Vi/BSNL) + -108 dBm 2G GSM SMS + NavIC/GPS 1.5 m fix",
    costInr: 235,
  },
  {
    subsystem: "WPC India LoRa radio",
    partNumber: "Semtech SX1262 865MHz LoRa",
    specification: "+22 dBm sub-GHz ISM locked to 865.0625–865.9850 MHz (4-8 km NLOS ditch-to-dhaba)",
    costInr: 95,
  },
  {
    subsystem: "Ditch siren & strobe",
    partNumber: "105 dB 4 kHz piezo + 3W LED",
    specification: "15 s R-08 false-alarm rider cancel alert + dark ditch acoustic/optical homing beacon",
    costInr: 28,
  },
  {
    subsystem: "Power & IP67 potted case",
    partNumber: "ISO 7637-2 TVS buck + LiFePO4",
    specification: "12V → 3.60V rail + 300 mAh backup (45+ min post battery-shear) + cancel button",
    costInr: 67,
  },
];

/** Verified Dec 2026 Indian BOM #2: Rakshak-Box (₹1,450 incl. 18% GST, `docs/03-engineering/HARDWARE.md` §4). */
export const RAKSHAK_BOX_BOM: ReadonlyArray<BomLineItem> = [
  {
    subsystem: "MCU + offline voice DSP",
    partNumber: "ESP32-S3-WROOM-1-N16R8",
    specification: "16 MB flash storing pre-verified Odia & Hindi ATLS prompts + vector audio DSP",
    costInr: 225,
  },
  {
    subsystem: "4G Cat-1 / 2G backhaul",
    partNumber: "SIMCom A7670C + 5 dBi whip",
    specification: "Relays mushroom button triggers and incoming ditch Kavach-Tag LoRa frames",
    costInr: 245,
  },
  {
    subsystem: "India ISM LoRa gateway",
    partNumber: "Semtech SX1262 865MHz LoRa + dipole",
    specification: "Always-listening SF10 / BW125 kHz receiver covering 4-8 km highway ghat radius",
    costInr: 135,
  },
  {
    subsystem: "60°C-safe solar battery",
    partNumber: "32650 LiFePO4 (3.2V 6,000 mAh)",
    specification: "270°C olivine thermal stability (zero 18650 sun fire risk), 7-day monsoon autonomy",
    costInr: 240,
  },
  {
    subsystem: "Solar panel & MPPT",
    partNumber: "6V 5W tempered poly + CN3058E",
    specification: "Dedicated 3.60V float LiFePO4 MPPT charger with reverse-polarity protection",
    costInr: 235,
  },
  {
    subsystem: "3 bloody-hand buttons",
    partNumber: "3 × 30 mm IP65 mushroom switches",
    specification: "Red (crash/bleed) · Amber (fire/trapped) · Green (speak/cancel) palm-operable",
    costInr: 135,
  },
  {
    subsystem: "Highway voice speaker",
    partNumber: "MAX98357A 3W I2S + 50 mm IP65",
    specification: "Projects 92 dB deterministic Odia/Hindi ATLS instructions over truck traffic",
    costInr: 110,
  },
  {
    subsystem: "Enclosure & pole mount",
    partNumber: "UV IP65 polycarbonate + clamp",
    specification: "Dhaba / OMC fuel-pump / NH-16 blackspot guardhouse weatherproof wall mount",
    costInr: 125,
  },
];

export const KAVACH_TAG_TOTAL_INR = KAVACH_TAG_BOM.reduce((sum, item) => sum + item.costInr, 0);
export const RAKSHAK_BOX_TOTAL_INR = RAKSHAK_BOX_BOM.reduce((sum, item) => sum + item.costInr, 0);

type WirePresetId = "kalinga_ghat" | "nh16_tangi" | "rakshak_lora";

interface WirePreset {
  id: WirePresetId;
  label: string;
  corridorLabel: string;
  rfNote: string;
  lat: number;
  lon: number;
  peakG: number;
  tcnPct: number;
  flags: number;
  flagSummary: string;
}

function formatDurationMicros(us: number): string {
  if (us >= 10_000) return `${(us / 1000).toFixed(2)} ms`;
  return `${us.toLocaleString("en-IN")} µs`;
}

const WIRE_PRESETS: ReadonlyArray<WirePreset> = [
  {
    id: "kalinga_ghat",
    label: "Barkul–Kalinga ghat ditch (-108 dBm 2G)",
    corridorLabel: "NH-16 Km 338 Barkul culvert · 4 m ditch (Kalinga Ghat RF profile)",
    rfNote: "4G -124 dBm dead → A7670C 900 MHz 2G GSM SMS",
    lat: 19.75142,
    lon: 85.21418,
    peakG: 11.8,
    tcnPct: 96,
    flags: CHK1_FLAGS.CANCEL_WINDOW_ELAPSED | CHK1_FLAGS.ACOUSTIC_CRASH | CHK1_FLAGS.ROLLOVER_OR_COLLAPSE,
    flagSummary: "0x07 (15s elapsed + acoustic + rollover)",
  },
  {
    id: "nh16_tangi",
    label: "NH-16 Tangi Km 364 blackspot",
    corridorLabel: "NH-16 Km 364+200 LHS (Tangi)",
    rfNote: "2G GSM SMS + 150 m / 30 s corridor incident fusion",
    lat: 20.04811,
    lon: 85.4712,
    peakG: 9.4,
    tcnPct: 92,
    flags: CHK1_FLAGS.CANCEL_WINDOW_ELAPSED | CHK1_FLAGS.ACOUSTIC_CRASH,
    flagSummary: "0x03 (15s elapsed + acoustic crash)",
  },
  {
    id: "rakshak_lora",
    label: "Khordha 4.8 km LoRa → 2G hop",
    corridorLabel: "NH-16 Khordha dhaba Rakshak-Box relay",
    rfNote: "SX1262 865.4025 MHz SF10 → dhaba A7670C 2G forward",
    lat: 20.14625,
    lon: 85.5924,
    peakG: 8.6,
    tcnPct: 89,
    flags:
      CHK1_FLAGS.CANCEL_WINDOW_ELAPSED |
      CHK1_FLAGS.ACOUSTIC_CRASH |
      CHK1_FLAGS.OFFLINE_LORA_QUEUED,
    flagSummary: "0x13 (15s elapsed + acoustic + LoRa hop)",
  },
];

interface MobileSosApiResponse {
  incident_id?: string | null;
  deduplicated_existing?: boolean;
  trigger_sources?: string[];
  trigger_quorum_count?: number;
  initial_atls_opus_prompt_id?: string;
  status?: string;
  transport_channel?: string;
  decoded_from_sms?: boolean;
}

type TxState =
  | { kind: "idle" }
  | { kind: "busy" }
  | {
      kind: "confirmed";
      frame: string;
      crcHex: string;
      encodeUs: number;
      rttUs: number;
      incidentId: string | null;
      status: string;
      atlsPromptId: string;
      decodedFromSms: boolean;
      deduplicated: boolean;
      triggerSources: string[];
    }
  | {
      kind: "offline_armed";
      frame: string;
      crcHex: string;
      encodeUs: number;
      smsFallbackUri: string;
      reason: string;
    }
  | {
      kind: "error";
      encodeUs: number;
      message: string;
    };

export function KavachHardwareDrawer({ defaultOpen = true }: { defaultOpen?: boolean } = {}) {
  const panelId = useId();
  const rakshakPanelId = useId();

  const [open, setOpen] = useState<boolean>(defaultOpen);
  const [rakshakBomOpen, setRakshakBomOpen] = useState<boolean>(false);
  const [presetId, setPresetId] = useState<WirePresetId>("kalinga_ghat");
  const [unixTs, setUnixTs] = useState<number>(INITIAL_SSR_UNIX_TS);
  const [txState, setTxState] = useState<TxState>({ kind: "idle" });

  const txLockRef = useRef(false);

  useEffect(() => {
    setUnixTs(Math.floor(Date.now() / 1000));
  }, []);

  const activePreset = useMemo(
    () => WIRE_PRESETS.find((p) => p.id === presetId) ?? WIRE_PRESETS[0]!,
    [presetId],
  );

  const wirePreview = useMemo(() => {
    const frame = encodeChk1Sms({
      lat: activePreset.lat,
      lon: activePreset.lon,
      peakG: activePreset.peakG,
      tcnPct: activePreset.tcnPct,
      flags: activePreset.flags,
      unixTs,
    });
    const decoded = decodeChk1Sms(frame);
    const fields = frame.split("|");
    return { frame, decoded, fields };
  }, [activePreset, unixTs]);

  const handleTransmitLiveChk1 = useCallback(async () => {
    if (txLockRef.current) return;
    txLockRef.current = true;
    setOpen(true);
    setTxState({ kind: "busy" });

    const nowSec = Math.floor(Date.now() / 1000);
    setUnixTs(nowSec);

    const tEncode0 = typeof performance !== "undefined" ? performance.now() : 0;
    const frame = encodeChk1Sms({
      lat: activePreset.lat,
      lon: activePreset.lon,
      peakG: activePreset.peakG,
      tcnPct: activePreset.tcnPct,
      flags: activePreset.flags,
      unixTs: nowSec,
    });
    const decoded = decodeChk1Sms(frame);
    const tEncode1 = typeof performance !== "undefined" ? performance.now() : 0.015;
    const encodeUs = Math.max(1, Math.round((tEncode1 - tEncode0) * 1000));

    const payload = {
      transport_channel: "GSM_2G_SMS",
      sms_body: frame,
      lat: decoded.lat,
      lon: decoded.lon,
      peak_g: decoded.peakG,
      tcn_crash_confidence: Number((decoded.tcnPct / 100).toFixed(2)),
      acoustic_crash_prob: (decoded.flags & CHK1_FLAGS.ACOUSTIC_CRASH) !== 0 ? 0.94 : 0.12,
      cancel_window_15s_elapsed: (decoded.flags & CHK1_FLAGS.CANCEL_WINDOW_ELAPSED) !== 0,
    };

    const tReq0 = typeof performance !== "undefined" ? performance.now() : 0;
    try {
      const res = await apiPost<MobileSosApiResponse>("/api/v1/ingest/mobile-sos", payload, true, 8_000);
      const tReq1 = typeof performance !== "undefined" ? performance.now() : 1.2;
      const rttUs = Math.max(1, Math.round((tReq1 - tReq0) * 1000));

      setTxState({
        kind: "confirmed",
        frame,
        crcHex: decoded.crcHex,
        encodeUs,
        rttUs,
        incidentId: typeof res?.incident_id === "string" ? res.incident_id : null,
        status: typeof res?.status === "string" ? res.status : "DETECTED",
        atlsPromptId:
          typeof res?.initial_atls_opus_prompt_id === "string"
            ? res.initial_atls_opus_prompt_id
            : "ATLS_START_SCENE_SAFETY",
        decodedFromSms: res?.decoded_from_sms ?? true,
        deduplicated: Boolean(res?.deduplicated_existing),
        triggerSources: Array.isArray(res?.trigger_sources) ? res.trigger_sources : ["GSM_2G_SMS"],
      });
    } catch (err) {
      if (err instanceof ApiError && (err.unreachable || err.status === 503 || err.status === 502)) {
        setTxState({
          kind: "offline_armed",
          frame,
          crcHex: decoded.crcHex,
          encodeUs,
          smsFallbackUri: `sms:112?body=${encodeURIComponent(frame)}`,
          reason: describeError(err),
        });
      } else {
        setTxState({
          kind: "error",
          encodeUs,
          message: describeError(err),
        });
      }
    } finally {
      txLockRef.current = false;
    }
  }, [activePreset]);

  const fieldCells: ReadonlyArray<{ label: string; value: string }> = [
    { label: "0 · Magic", value: wirePreview.fields[0] ?? "CHK1" },
    { label: "1 · Lat (5 dp)", value: wirePreview.fields[1] ?? "" },
    { label: "2 · Lon (5 dp)", value: wirePreview.fields[2] ?? "" },
    { label: "3 · Peak g", value: `${wirePreview.fields[3] ?? ""}g` },
    { label: "4 · 1D-TCN", value: `${wirePreview.fields[4] ?? ""}%` },
    { label: "5 · Flags", value: `0x${wirePreview.fields[5] ?? ""}` },
    { label: "6 · UTC epoch", value: wirePreview.fields[6] ?? "" },
    { label: "7 · CRC-16", value: `0x${wirePreview.fields[7] ?? ""}` },
  ];

  const rfLinkTiers = [
    {
      channel: "4G LTE Cat-1 (B1/B3/B8/B40)",
      budget: "-124 dBm inside 4 m ditch",
      verdict: "Dead in ghat culvert · SIM800L 2G-only also fails 100% on Jio all-IP LTE",
      tone: "critical" as const,
    },
    {
      channel: "A7670C 2G GSM 900 MHz SMS",
      budget: "-108 dBm RX · +33 dBm (2W) TX",
      verdict: "1-segment ≤160 B CHK1 CRC-16 frame to 112 → API-03 webhook",
      tone: "ready" as const,
    },
    {
      channel: "SX1262 865MHz LoRa (SF10 / BW125)",
      budget: "146 dB link budget · 4-8 km NLOS",
      verdict: "865.0625–865.9850 MHz WPC G.S.R. 564(E) hop to dhaba Rakshak-Box / 108",
      tone: "sealed" as const,
    },
    {
      channel: "R-08 local cancel & ditch beacon",
      budget: "15 s window · 105 dB piezo + 3W LED",
      verdict: "Blocks pothole false alarms; 45+ min LiFePO4 homing after 12V battery shear",
      tone: "info" as const,
    },
  ];

  return (
    <Card id="kavach" className="mt-6 scroll-mt-6" data-testid="vision-kavach-drawer">
      {/* Header Row: Disclosure Toggle + Sibling 1-Click Live CHK1 Transmit Pill (zero nested buttons) */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <button
          type="button"
          data-testid="vision-kavach-toggle"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((v) => !v)}
          className="press flex min-h-[44px] min-w-0 flex-1 cursor-pointer items-start justify-between gap-3 rounded-2xl py-1 text-left hover:text-ink-black sm:min-h-0"
        >
          <div className="min-w-0">
            <h2 className="text-[17px] leading-[24px] font-[540] tracking-[-0.01em] text-ink">
              F-16 {formatInr(KAVACH_TAG_TOTAL_INR)} Kavach-Tag &amp; {formatInr(RAKSHAK_BOX_TOTAL_INR)} Rakshak-Box
              open-hardware &amp; dead-zone wire inspector
            </h2>
            <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">
              2:00 AM Kalinga Ghat -108 dBm 2G &amp; 4-8 km 865 MHz LoRa link budget · identical 22.6 KB 1D-TCN INT8
              gate &amp; 8-field CRC-16 CHK1 protocol
            </p>
          </div>
          <span className="mt-0.5 inline-flex shrink-0 items-center gap-1.5 font-mono text-xs tabular text-ink-muted">
            <span className="hidden sm:inline">{open ? "Collapse" : "Inspect BOM & wire"}</span>
            <ChevronDown
              {...ICON}
              className={`text-ink-icon transition-transform duration-200 motion-reduce:transition-none ${
                open ? "rotate-180" : "rotate-0"
              }`}
            />
          </span>
        </button>

        <div className="flex shrink-0 flex-wrap items-center gap-2.5">
          <Pill
            tone="sky"
            size="md"
            className="min-h-[44px] sm:min-h-10"
            data-testid="vision-kavach-transmit"
            busy={txState.kind === "busy"}
            busyLabel="Transmitting CHK1 frame…"
            icon={<MessageSquareCode {...ICON} className="text-on-sky" />}
            onClick={() => void handleTransmitLiveChk1()}
          >
            Transmit live CHK1 2G SMS frame
          </Pill>
        </div>
      </div>

      {/* Smooth min-h-0 CSS Grid 0fr <-> 1fr Collapsible Inspector Body */}
      <div
        id={panelId}
        data-open={open}
        inert={!open || undefined}
        className={`grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
          open ? "mt-5 grid-rows-[1fr] opacity-100" : "mt-0 grid-rows-[0fr] opacity-0"
        }`}
      >
        <div className="min-h-0 overflow-clip">
          {/* Top 4-Cell Architectural Hairline Summary */}
          <div className="grid divide-y divide-border-subtle border-y border-border-subtle sm:grid-cols-2 sm:divide-y-0 xl:grid-cols-4 xl:divide-x">
            <div className="py-3 sm:pr-4">
              <span className="inline-flex items-center gap-1.5 text-xs text-ink-muted">
                <Cpu {...ICON} className="text-ink-icon" />
                Kavach-Tag 2W beacon BOM
              </span>
              <p className="mt-1 font-mono text-xl font-semibold leading-none tabular text-ink">
                {formatInr(KAVACH_TAG_TOTAL_INR)}
              </p>
              <span className="mt-1 block text-[11px] text-ink-muted">
                incl. 18% GST · 14.2 ms ESP32-C3 INT8 TCN
              </span>
            </div>

            <div className="py-3 sm:pl-4 xl:px-4">
              <span className="inline-flex items-center gap-1.5 text-xs text-ink-muted">
                <Radio {...ICON} className="text-ink-icon" />
                Rakshak-Box solar pillar
              </span>
              <p className="mt-1 font-mono text-xl font-semibold leading-none tabular text-ink">
                {formatInr(RAKSHAK_BOX_TOTAL_INR)}
              </p>
              <span className="mt-1 block text-[11px] text-ink-muted">
                incl. 18% GST · 32650 LiFePO4 60°C-safe
              </span>
            </div>

            <div className="py-3 sm:border-t sm:border-border-subtle sm:pr-4 xl:border-t-0 xl:px-4">
              <span className="inline-flex items-center gap-1.5 text-xs text-ink-muted">
                <Signal {...ICON} className="text-ink-icon" />
                Kalinga Ghat 2G GSM floor
              </span>
              <p className="mt-1 font-mono text-xl font-semibold leading-none tabular text-ink">-108 dBm</p>
              <span className="mt-1 block text-[11px] text-ink-muted">
                A7670C 900 MHz fallback · Jio 4G + BSNL/Airtel 2G
              </span>
            </div>

            <div className="py-3 sm:border-t sm:border-border-subtle sm:pl-4 xl:border-t-0 xl:pl-4">
              <span className="inline-flex items-center gap-1.5 text-xs text-ink-muted">
                <ShieldCheck {...ICON} className="text-ink-icon" />
                WPC 865 MHz LoRa ditch hop
              </span>
              <p className="mt-1 font-mono text-xl font-semibold leading-none tabular text-ink">4-8 km</p>
              <span className="mt-1 block text-[11px] text-ink-muted">
                SX1262 SF10 · 146 dB NLOS link budget
              </span>
            </div>
          </div>

          {/* Main 12-Col Split: Left 7 Cols Itemized BOMs · Right 5 Cols Link Budget & Live CHK1 Wire Inspector */}
          <div className="mt-5 grid items-start gap-6 xl:grid-cols-12">
            {/* Left 7 Cols: Itemized ₹690 Kavach-Tag BOM + Collapsible ₹1,450 Rakshak-Box BOM */}
            <div className="min-w-0 xl:col-span-7">
              <div className="mb-2.5 flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-xs font-medium text-ink">
                  Itemized {formatInr(KAVACH_TAG_TOTAL_INR)} Kavach-Tag BOM (Dec 2026 Indian pilot pricing incl. 18% GST)
                </h3>
                <span className="font-mono text-[11px] tabular text-ink-muted">
                  Zero CAN/ECU splicing · 2-wire 1A fused ring-lug
                </span>
              </div>

              <div
                className="overflow-x-auto overscroll-contain"
                tabIndex={0}
                role="region"
                aria-label="Itemized Kavach-Tag bill of materials"
              >
                <table className="w-full text-left text-xs">
                  <thead className="text-[11px] text-ink-muted">
                    <tr className="border-b border-border-subtle">
                      <th scope="col" className="pb-2 pr-3 font-medium">
                        Subsystem
                      </th>
                      <th scope="col" className="pb-2 pr-3 font-medium">
                        Verified part
                      </th>
                      <th scope="col" className="hidden pb-2 pr-3 font-medium md:table-cell">
                        Field engineering role
                      </th>
                      <th scope="col" className="pb-2 pl-3 text-right font-medium whitespace-nowrap">
                        Unit cost
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle text-ink">
                    {KAVACH_TAG_BOM.map((row) => (
                      <tr key={row.partNumber}>
                        <th scope="row" className="py-2 pr-3 font-normal text-ink-2 whitespace-nowrap">
                          {row.subsystem}
                        </th>
                        <td className="py-2 pr-3 font-mono text-[11.5px] font-medium text-ink whitespace-nowrap">
                          {row.partNumber}
                        </td>
                        <td className="hidden py-2 pr-3 text-ink-muted md:table-cell">{row.specification}</td>
                        <td className="py-2 pl-3 text-right font-mono font-medium tabular text-ink whitespace-nowrap">
                          {formatInr(row.costInr)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t border-hairline font-medium text-ink">
                      <th scope="row" colSpan={2} className="pt-2.5 pr-3 text-xs">
                        Total Kavach-Tag two-wheeler ditch beacon BOM
                      </th>
                      <td className="hidden pt-2.5 pr-3 font-mono text-[11px] text-ink-muted md:table-cell">
                        4G Cat-1 + 2G SMS + 865 MHz LoRa + NavIC + 6-axis IMU/I2S mic
                      </td>
                      <td className="pt-2.5 pl-3 text-right font-mono text-sm font-semibold tabular text-ink whitespace-nowrap">
                        {formatInr(KAVACH_TAG_TOTAL_INR)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              {/* Companion ₹1,450 Rakshak-Box Solar Dhaba Gateway Disclosure */}
              <div className="mt-4 border-t border-border-subtle pt-3.5">
                <button
                  type="button"
                  data-testid="vision-rakshak-box-toggle"
                  aria-expanded={rakshakBomOpen}
                  aria-controls={rakshakPanelId}
                  onClick={() => setRakshakBomOpen((v) => !v)}
                  className="press flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-2 text-left text-xs font-medium text-ink hover:text-ink-black sm:min-h-8"
                >
                  <span>
                    Companion {formatInr(RAKSHAK_BOX_TOTAL_INR)} Rakshak-Box solar dhaba LoRa-to-4G trauma station (ESP32-S3 · 32650 LiFePO4 · 3 × 30 mm buttons)
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-2 font-mono text-[11px] tabular text-ink-muted">
                    <span>8 parts · {formatInr(RAKSHAK_BOX_TOTAL_INR)}</span>
                    <ChevronDown
                      {...ICON}
                      className={`text-ink-icon transition-transform duration-200 motion-reduce:transition-none ${
                        rakshakBomOpen ? "rotate-180" : "rotate-0"
                      }`}
                    />
                  </span>
                </button>

                <div
                  id={rakshakPanelId}
                  data-open={rakshakBomOpen}
                  inert={!rakshakBomOpen || undefined}
                  className={`grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                    rakshakBomOpen ? "mt-2.5 grid-rows-[1fr] opacity-100" : "mt-0 grid-rows-[0fr] opacity-0"
                  }`}
                >
                  <div className="min-h-0 overflow-clip">
                    <div
                      className="overflow-x-auto overscroll-contain"
                      tabIndex={0}
                      role="region"
                      aria-label="Companion Rakshak-Box bill of materials"
                    >
                      <table className="w-full text-left text-xs">
                        <tbody className="divide-y divide-border-subtle">
                          {RAKSHAK_BOX_BOM.map((row) => (
                            <tr key={row.partNumber}>
                              <th scope="row" className="py-1.5 pr-3 font-normal text-ink-2 whitespace-nowrap">
                                {row.subsystem}
                              </th>
                              <td className="py-1.5 pr-3 font-mono text-[11.5px] text-ink whitespace-nowrap">
                                {row.partNumber}
                              </td>
                              <td className="hidden py-1.5 pr-3 text-ink-muted sm:table-cell">{row.specification}</td>
                              <td className="py-1.5 pl-3 text-right font-mono font-medium tabular text-ink whitespace-nowrap">
                                {formatInr(row.costInr)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Right 5 Cols: Kalinga Ghat Link Budget + Live CHK1 8-Field CRC-16 Wire Inspector */}
            <div className="min-w-0 border-t border-border-subtle pt-5 xl:col-span-5 xl:border-t-0 xl:border-l xl:pt-0 xl:pl-6">
              {/* Kalinga Ghat Link Budget Ledger */}
              <div>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-medium text-ink">
                    Kalinga Ghat RF link budget &amp; dead-zone cascade
                  </h3>
                  <span className="font-mono text-[11px] tabular text-ink-muted">
                    WPC G.S.R. 564(E) · BIS IS 16046-2
                  </span>
                </div>

                <div className="divide-y divide-border-subtle border-y border-border-subtle text-xs">
                  {rfLinkTiers.map((tier) => (
                    <div key={tier.channel} className="py-2.5">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="font-medium text-ink">{tier.channel}</span>
                        <Badge tone={tier.tone}>{tier.budget}</Badge>
                      </div>
                      <p className="mt-0.5 text-[11.5px] leading-relaxed text-ink-muted">{tier.verdict}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Live CHK1 8-Field Wire Frame Inspector */}
              <div className="mt-4">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-medium text-ink">Live 8-field CHK1 GSM-7 wire frame</h3>
                  <span className="font-mono text-[11px] tabular text-ink-muted">
                    {wirePreview.frame.length}/{CHK1_MAX_CHARS} B · CRC-16{" "}
                    {wirePreview.decoded.crcOk ? `0x${wirePreview.decoded.crcHex} valid` : "invalid"}
                  </span>
                </div>

                {/* Preset Pills */}
                <div className="mb-3 flex flex-wrap items-center gap-1.5" role="group" aria-label="Dead-zone CHK1 presets">
                  {WIRE_PRESETS.map((p) => {
                    const selected = p.id === activePreset.id;
                    return (
                      <Pill
                        key={p.id}
                        size="sm"
                        tone={selected ? "secondary" : "ghost"}
                        className="min-h-[44px] sm:min-h-[36px]"
                        aria-pressed={selected}
                        onClick={() => {
                          setPresetId(p.id);
                          setUnixTs(Math.floor(Date.now() / 1000));
                        }}
                      >
                        {p.label}
                      </Pill>
                    );
                  })}
                </div>

                {/* Raw ASCII Wire Strip */}
                <div className="border-y border-border-subtle py-2.5">
                  <code
                    data-testid="vision-kavach-wire-frame"
                    className="block break-all font-mono text-xs font-medium tabular text-ink"
                  >
                    {wirePreview.frame}
                  </code>
                  <p className="mt-1 font-mono text-[11px] tabular text-ink-muted">
                    {activePreset.corridorLabel} · {activePreset.flagSummary} · {activePreset.rfNote}
                  </p>
                </div>

                {/* 8-Field Decoded Hairline Grid */}
                <dl className="grid grid-cols-2 divide-y divide-border-subtle border-b border-border-subtle text-xs sm:grid-cols-4 sm:divide-y-0">
                  {fieldCells.map((cell, idx) => (
                    <div
                      key={cell.label}
                      className={`py-2 ${idx % 4 !== 0 ? "sm:border-l sm:border-border-subtle sm:pl-2.5" : ""} ${
                        idx >= 4 ? "sm:border-t sm:border-border-subtle" : ""
                      } pr-2`}
                    >
                      <dt className="text-[10.5px] text-ink-muted">{cell.label}</dt>
                      <dd className="mt-0.5 font-mono text-xs font-medium tabular text-ink">{cell.value}</dd>
                    </div>
                  ))}
                </dl>

                {/* Live API-03 Microsecond Confirmation Readout */}
                <div role="status" aria-live="polite" data-testid="vision-kavach-tx-result" className="mt-3 text-xs">
                  {txState.kind === "confirmed" ? (
                    <div className="flex flex-col gap-2 border-l-2 border-sealed pl-3 py-0.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-2 font-mono font-medium tabular text-sealed">
                          <CheckCircle2 {...ICON} />
                          API-03 201 · CRC-16 {formatDurationMicros(txState.encodeUs)} · round-trip{" "}
                          {formatDurationMicros(txState.rttUs)}
                        </span>
                        <PillLink
                          href="/console"
                          tone="chip"
                          size="sm"
                          className="min-h-[44px] sm:min-h-[36px]"
                          icon={<ArrowRight {...ICON} className="text-ink-icon" />}
                        >
                          View live mesh
                        </PillLink>
                      </div>
                      <p className="font-mono text-[11.5px] tabular text-ink-2">
                        Incident {txState.incidentId ? shortHash(txState.incidentId, 8, 4) : "fused"} · status{" "}
                        {txState.status} · decoded_from_sms {String(txState.decodedFromSms)} · R-01 prompt{" "}
                        {txState.atlsPromptId}
                      </p>
                    </div>
                  ) : txState.kind === "offline_armed" ? (
                    <div className="flex flex-col gap-1 border-l-2 border-p2 pl-3 py-0.5">
                      <span className="font-mono font-medium tabular text-p2">
                        CRC-16 0x{txState.crcHex} verified locally in {formatDurationMicros(txState.encodeUs)} ·{" "}
                        {txState.reason}
                      </span>
                      <code className="break-all font-mono text-[11px] text-ink-muted">{txState.smsFallbackUri}</code>
                    </div>
                  ) : txState.kind === "error" ? (
                    <p className="border-l-2 border-p1 pl-3 py-0.5 font-mono tabular text-p1">
                      Encoded in {formatDurationMicros(txState.encodeUs)} · API-03 error: {txState.message}
                    </p>
                  ) : (
                    <p className="font-mono text-[11px] tabular text-ink-muted">
                      POST /api/v1/ingest/mobile-sos (API-03 · transport_channel GSM_2G_SMS) ready for 1-click live
                      CRC-16 transmission
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
}
