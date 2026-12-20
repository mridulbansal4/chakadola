import {
  Activity,
  Car,
  CheckCircle2,
  ChevronDown,
  Copy,
  FlaskConical,
  MessageSquare,
  Radio,
  RotateCcw,
  Send,
  ShieldAlert,
  Siren,
  Smartphone,
  Waves,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { postSmsGatewaySos, type MobileSosResponse } from '../api/client';
import type { Lang } from '../clinical/atls_offline';
import type { Keypair } from '../crypto/handshake';
import { runTrace } from '../detector/detector';
import { startSensors, type SensorHandle } from '../detector/sensors';
import { syntheticTrace, type TraceKind } from '../detector/synthetic';
import { buildSms } from '../sos/cascade';
import type { GeoFix } from '../sos/geo';
import { SMS_MAX_CHARS } from '../sos/smsCodec';
import { Badge, Button, Card, PillLink } from './primitives';
import { t } from './strings';
import type { CrashFlow } from './useCrashFlow';

const PREVIEW_GEO: GeoFix = {
  lat: 19.92143,
  lon: 85.39421,
  accuracyM: 12,
  fix: true,
  source: 'last-known',
};

export function CrashPanel({
  flow,
  lang,
  online,
  kp,
  onIncident,
}: {
  flow: CrashFlow;
  lang: Lang;
  online: boolean;
  kp: Keypair | null;
  onIncident: (id: string) => void;
}) {
  const [sensor, setSensor] = useState<SensorHandle | null>(null);
  const [sensorErr, setSensorErr] = useState<string | null>(null);
  const [simKind, setSimKind] = useState<TraceKind | null>(null);
  const [specsOpen, setSpecsOpen] = useState(false);
  const [kinematicsOpen, setKinematicsOpen] = useState(true);
  const [wireOpen, setWireOpen] = useState(false);
  const flowRef = useRef(flow);
  const sensorBusyRef = useRef(false);
  const simBusyRef = useRef(false);
  flowRef.current = flow;

  useEffect(() => () => sensor?.stop(), [sensor]);

  const toggleSensors = async () => {
    if (sensorBusyRef.current) return;
    sensorBusyRef.current = true;
    try {
      if (sensor) {
        sensor.stop();
        setSensor(null);
        return;
      }
      setSensorErr(null);
      const h = await startSensors((s) => {
        const p = flowRef.current.detector.push(s);
        if (p) void p.then((d) => flowRef.current.onDetection(d));
      }, true);
      setSensor(h);
    } catch (e) {
      setSensorErr((e as Error).message);
    } finally {
      sensorBusyRef.current = false;
    }
  };

  const simulate = async (kind: TraceKind) => {
    if (simBusyRef.current) return;
    simBusyRef.current = true;
    try {
      sensor?.stop();
      setSensor(null);
      setSimKind(kind);
      setKinematicsOpen(true);
      const r = await runTrace(flow.detector, syntheticTrace(kind));
      if (r) flow.onDetection(r);
    } finally {
      simBusyRef.current = false;
    }
  };

  const d = flow.lastDetection;
  const peakScale = d ? Math.min(1, Math.max(0.04, d.features.peakG / 12)) : 0;

  return (
    <div className="panel-stack">
      <Card>
        <Card.Header>
          <Card.Title icon={<Activity size={18} strokeWidth={1.5} aria-hidden="true" />}>
            <span lang={lang}>{t('crashTitle', lang)}</span>
          </Card.Title>
          <span className="meta-label mono" data-testid="detector-backend">
            {flow.backend}
          </span>
        </Card.Header>
        <Card.Body>
          <Card.Description>
            <span lang={lang}>{t('crashDesc', lang)}</span>
          </Card.Description>

          <div className="action-pair">
            <Button
              variant={sensor ? 'primary' : 'secondary'}
              size="field"
              lang={lang}
              haptic
              reserveLabels={[t('startSensing', lang), t('stopSensing', lang)]}
              onClick={() => void toggleSensors()}
              data-testid="live-sensors"
              icon={<Radio size={18} strokeWidth={1.5} aria-hidden="true" />}
            >
              {sensor ? t('stopSensing', lang) : t('startSensing', lang)}
            </Button>
            <Button
              variant="danger"
              size="field"
              lang={lang}
              haptic
              onClick={flow.manualSos}
              data-testid="manual-sos"
              icon={<Siren size={18} strokeWidth={1.5} aria-hidden="true" />}
            >
              {t('reportCrashNow', lang)}
            </Button>
          </div>

          {sensor && (
            <p className="note">
              Mic {sensor.micActive ? 'active — RMS envelope only' : 'unavailable — IMU only'}
            </p>
          )}
          {sensorErr && <p className="note">Sensors unavailable: {sensorErr}</p>}

          <div>
            <button
              type="button"
              className="disclosure-bar"
              aria-expanded={specsOpen}
              onClick={() => setSpecsOpen((v) => !v)}
            >
              <span>Sensor parameters · 100Hz · 2.4 g gate</span>
              <ChevronDown size={16} strokeWidth={1.5} aria-hidden="true" className="disclosure-chevron" />
            </button>
            <div className="disclosure-collapse" data-open={specsOpen ? 'true' : 'false'}>
              <div className="disclosure-inner">
                <div className="telemetry-strip" aria-label="Detector parameters">
                  <div className="telemetry-cell">
                    <span className="telemetry-k">Buffer</span>
                    <span className="telemetry-v mono">100Hz · 5s</span>
                  </div>
                  <div className="telemetry-cell">
                    <span className="telemetry-k">Wake gate</span>
                    <span className="telemetry-v mono">2.4 g</span>
                  </div>
                  <div className="telemetry-cell">
                    <span className="telemetry-k">Audio</span>
                    <span className="telemetry-v mono">RMS only</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </Card.Body>
      </Card>

      <Card testId="judge-panel">
        <Card.Header>
          <Card.Title icon={<FlaskConical size={18} strokeWidth={1.5} aria-hidden="true" />}>
            <span lang={lang}>{t('judgeTitle', lang)}</span>
          </Card.Title>
          <span className="meta-label">Live pipeline</span>
        </Card.Header>
        <Card.Body>
          <Card.Description>
            <span lang={lang}>{t('judgeDesc', lang)}</span>
          </Card.Description>

          <div className="btn-grid-2">
            <Button
              variant="primary"
              size="field"
              lang={lang}
              haptic
              onClick={() => void simulate('crash')}
              data-testid="sim-crash"
              icon={<Car size={18} strokeWidth={1.5} aria-hidden="true" />}
            >
              {t('simCrash', lang)}
            </Button>
            <Button
              variant="secondary"
              size="field"
              lang={lang}
              haptic
              onClick={() => void simulate('pothole')}
              data-testid="sim-pothole"
              icon={<Waves size={18} strokeWidth={1.5} aria-hidden="true" />}
            >
              {t('simPothole', lang)}
            </Button>
          </div>

          <Button
            variant="secondary"
            size="field"
            lang={lang}
            haptic
            onClick={() => void simulate('phone_drop')}
            data-testid="sim-drop"
            icon={<Smartphone size={18} strokeWidth={1.5} aria-hidden="true" />}
          >
            {t('simDrop', lang)}
          </Button>

          {d && (
            <div className="verdict-box" data-testid="detection-result">
              <div className="verdict-head">
                <span className="verdict-source">
                  Trace <span className="mono">{simKind ?? 'live'}</span>
                </span>
                <span className={`badge ${d.isCrash ? 'critical' : 'online'}`} data-testid="detection-label">
                  {d.label}
                </span>
              </div>

              <div className="meter-block" aria-hidden="true">
                <div className="meter-labels">
                  <span>Peak acceleration</span>
                  <span className="mono">6.5 g crash gate</span>
                </div>
                <div className="meter-track">
                  <div
                    className={`meter-fill ${d.isCrash ? 'critical' : 'safe'}`}
                    style={{ transform: `scaleX(${peakScale})` }}
                  />
                  <span className="meter-gate" />
                </div>
              </div>

              <div>
                <button
                  type="button"
                  className="disclosure-bar"
                  aria-expanded={kinematicsOpen}
                  onClick={() => setKinematicsOpen((v) => !v)}
                >
                  <span>Kinematic breakdown</span>
                  <ChevronDown size={16} strokeWidth={1.5} aria-hidden="true" className="disclosure-chevron" />
                </button>
                <div className="disclosure-collapse" data-open={kinematicsOpen ? 'true' : 'false'}>
                  <div className="disclosure-inner">
                    <dl className="telemetry-grid">
                      <div className="telemetry-tile">
                        <dt>Peak |a|</dt>
                        <dd className="mono">
                          {d.features.peakG.toFixed(2)} g
                          <span className="telemetry-sub">
                            H {d.features.peakHorizontalG.toFixed(1)} · V {d.features.peakVerticalG.toFixed(1)}
                          </span>
                        </dd>
                      </div>
                      <div className="telemetry-tile">
                        <dt>Est. Δv</dt>
                        <dd className="mono">
                          {d.features.deltaVKmh.toFixed(1)} km/h
                          <span className="telemetry-sub">{d.backend}</span>
                        </dd>
                      </div>
                      <div className="telemetry-tile">
                        <dt>Ride harmonic</dt>
                        <dd className="mono">
                          {d.features.velocityCollapse ? 'Collapse' : 'Continues'}
                          <span className="telemetry-sub">
                            {d.features.preRideStdG.toFixed(2)} → {d.features.postRideStdG.toFixed(2)} g
                          </span>
                        </dd>
                      </div>
                      <div className="telemetry-tile">
                        <dt>Acoustic</dt>
                        <dd className="mono">
                          {d.features.acousticCrestDb.toFixed(1)} dB
                          <span className="telemetry-sub">p={d.features.acousticCrashProb.toFixed(2)}</span>
                        </dd>
                      </div>
                    </dl>
                    <p className="note verdict-reason">{d.reason}</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {!flow.outcome && (
            <div>
              <button
                type="button"
                className="disclosure-bar"
                aria-expanded={wireOpen}
                onClick={() => setWireOpen((v) => !v)}
              >
                <span>CHK1 2G SMS wire frame · API-03</span>
                <ChevronDown size={16} strokeWidth={1.5} aria-hidden="true" className="disclosure-chevron" />
              </button>
              <div className="disclosure-collapse" data-open={wireOpen ? 'true' : 'false'}>
                <div className="disclosure-inner">
                  <Chk1GatewayPreview
                    flow={flow}
                    lang={lang}
                    online={online}
                    kp={kp}
                    onIncident={onIncident}
                  />
                </div>
              </div>
            </div>
          )}
        </Card.Body>
      </Card>

      {flow.phase === 'cancelled' && (
        <Card tone="subtle">
          <Card.Header>
            <Card.Title icon={<CheckCircle2 size={18} strokeWidth={1.5} aria-hidden="true" />}>SOS cancelled</Card.Title>
            <Badge variant="online">Safe</Badge>
          </Card.Header>
          <Card.Body>
            <Card.Description>Zero alerts or coordinates transmitted</Card.Description>
          </Card.Body>
        </Card>
      )}

      {flow.phase === 'sending' && (
        <Card tone="warn">
          <Card.Header>
            <Card.Title icon={<ShieldAlert size={18} strokeWidth={1.5} aria-hidden="true" />}>Dispatching SOS cascade</Card.Title>
            <Badge variant="critical">Active</Badge>
          </Card.Header>
          <Card.Body>
            <Card.Description>Acquiring GPS fix and attempting HTTPS API-03 before 2G SMS fallback</Card.Description>
          </Card.Body>
        </Card>
      )}

      {flow.outcome && <SosResult flow={flow} lang={lang} online={online} kp={kp} onIncident={onIncident} />}
    </div>
  );
}

function Chk1GatewayPreview({
  flow,
  lang,
  online,
  kp,
  onIncident,
}: {
  flow: CrashFlow;
  lang: Lang;
  online: boolean;
  kp: Keypair | null;
  onIncident: (id: string) => void;
}) {
  const [testing, setTesting] = useState(false);
  const [gwRes, setGwRes] = useState<{ ok: boolean; msg: string; res?: MobileSosResponse } | null>(null);
  const previewGeo = flow.geo ?? PREVIEW_GEO;

  const preview = useMemo(() => {
    const det = flow.lastDetection?.isCrash ? flow.lastDetection : null;
    return buildSms(
      {
        detection: det,
        manual: !det,
        geo: previewGeo,
        kp,
        cancelElapsed: true,
      },
      Date.now(),
      false,
    );
  }, [flow.lastDetection, kp, previewGeo]);

  const crcHex = preview.smsBody.split('|')[7] ?? '';

  const testGateway = async () => {
    if (testing) return;
    if (!online) {
      setGwRes({ ok: false, msg: 'Device offline — tap Send SMS to 112 for native GSM carrier transport' });
      return;
    }
    setTesting(true);
    try {
      const peakG = Number((flow.lastDetection?.features.peakG ?? 9.4).toFixed(2));
      const res = await postSmsGatewaySos(
        {
          transport_channel: 'GSM_2G_SMS',
          sms_body: preview.smsBody,
          lat: previewGeo.lat,
          lon: previewGeo.lon,
          peak_g: peakG,
        },
        kp,
      );
      if (res.incident_id) onIncident(res.incident_id);
      setGwRes({
        ok: Boolean(res.decoded_from_sms),
        msg: res.decoded_from_sms ? 'CHK1 decoded on Rust ingestor' : res.status,
        res,
      });
    } catch (e) {
      setGwRes({ ok: false, msg: `Gateway unreachable: ${(e as Error).message}` });
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="chk1-preview" data-testid="chk1-wire-preview">
      <div className="verdict-head">
        <span className="note">8-field GSM-7 frame · CRC-16 {crcHex}</span>
        <span className="meta-label mono">
          {preview.smsBody.length}/{SMS_MAX_CHARS}
        </span>
      </div>
      <p className="mono sms-body">{preview.smsBody}</p>
      <Button
        variant="secondary"
        size="field"
        lang={lang}
        haptic
        busy={testing}
        busyLabel="Posting CHK1 frame…"
        onClick={() => void testGateway()}
        data-testid="test-sms-gateway"
        icon={<Send size={18} strokeWidth={1.5} aria-hidden="true" />}
      >
        {t('testSmsGateway', lang)}
      </Button>
      {gwRes && (
        <dl className="kv" data-testid="sms-gateway-result">
          <dt>Gateway</dt>
          <dd>
            <span className={`badge ${gwRes.ok ? 'online' : 'critical'}`}>{gwRes.msg}</span>
          </dd>
          {gwRes.res && (
            <>
              <dt>decoded_from_sms</dt>
              <dd className="mono">{String(Boolean(gwRes.res.decoded_from_sms))}</dd>
              <dt>Incident</dt>
              <dd className="mono">{gwRes.res.incident_id ?? 'Not assigned'}</dd>
            </>
          )}
        </dl>
      )}
    </div>
  );
}

function SosResult({
  flow,
  lang,
  online,
  kp,
  onIncident,
}: {
  flow: CrashFlow;
  lang: Lang;
  online: boolean;
  kp: Keypair | null;
  onIncident: (id: string) => void;
}) {
  const o = flow.outcome;
  const [copied, setCopied] = useState(false);
  const [chkOpen, setChkOpen] = useState(true);
  if (!o) return null;

  if (o.channel === 'HTTPS_PWA') {
    return (
      <Card tone="warn" testId="sos-https">
        <Card.Header>
          <Card.Title icon={<Siren size={18} strokeWidth={1.5} aria-hidden="true" />}>SOS delivered</Card.Title>
          <Badge variant="online">
            <span className="status-dot" aria-hidden="true" />
            HTTPS · API-03
          </Badge>
        </Card.Header>
        <Card.Body>
          <div className="cascade-strip" aria-label="Transport cascade status">
            <span className="cascade-step active">
              <span className="status-dot" aria-hidden="true" />
              HTTPS API-03
            </span>
            <span className="cascade-step">2G SMS 112</span>
            <span className="cascade-step">BLE relay</span>
          </div>
          <dl className="kv">
            <dt>Incident</dt>
            <dd className="mono">{o.response.incident_id ?? 'Not assigned'}</dd>
            <dt>Status</dt>
            <dd>{o.response.status}</dd>
            <dt>Triggers</dt>
            <dd>{o.response.trigger_sources.length ? o.response.trigger_sources.join(', ') : 'None'}</dd>
            <dt>ATLS prompt</dt>
            <dd className="mono">{o.response.initial_atls_opus_prompt_id}</dd>
          </dl>

          <div>
            <button
              type="button"
              className="disclosure-bar"
              aria-expanded={chkOpen}
              onClick={() => setChkOpen((v) => !v)}
            >
              <span>2G SMS fallback wire frame (CHK1 · 112)</span>
              <ChevronDown size={16} strokeWidth={1.5} aria-hidden="true" className="disclosure-chevron" />
            </button>
            <div className="disclosure-collapse" data-open={chkOpen ? 'true' : 'false'}>
              <div className="disclosure-inner">
                <Chk1GatewayPreview
                  flow={flow}
                  lang={lang}
                  online={online}
                  kp={kp}
                  onIncident={onIncident}
                />
              </div>
            </div>
          </div>

          <div className="verdict-head">
            <p className="note">Open the Coach tab for deterministic Platinum-10 triage</p>
            <Button
              variant="ghost"
              className="copy-mini"
              onClick={flow.reset}
              data-testid="reset-sos"
              icon={<RotateCcw size={16} strokeWidth={1.5} aria-hidden="true" />}
            >
              Reset
            </Button>
          </div>
        </Card.Body>
      </Card>
    );
  }

  return (
    <Card tone="warn" testId="sos-sms">
      <Card.Header>
        <Card.Title icon={<MessageSquare size={18} strokeWidth={1.5} aria-hidden="true" />}>Offline SMS to 112 (CHK1)</Card.Title>
        <span className="meta-label mono">
          {o.smsBody.length}/{SMS_MAX_CHARS}
        </span>
      </Card.Header>
      <Card.Body>
        <div className="cascade-strip" aria-label="Transport cascade status">
          <span className="cascade-step">HTTPS offline</span>
          <span className="cascade-step active-critical">
            <span className="status-dot" aria-hidden="true" />
            2G SMS 112
          </span>
          <span className="cascade-step">BLE standby</span>
        </div>
        <Card.Description>Offline 2G payload ready ({o.reason})</Card.Description>
        <p className="mono sms-body" data-testid="sms-body">
          {o.smsBody}
        </p>
        <p className="note">
          GPS <span className="mono">{flow.geo?.source ?? 'none'}</span> · BackgroundSync armed
        </p>
        <div className="action-pair">
          <PillLink
            variant="danger"
            size="field"
            lang={lang}
            haptic
            href={o.uri}
            data-testid="sms-uri"
            icon={<MessageSquare size={18} strokeWidth={1.5} aria-hidden="true" />}
          >
            {t('sendSms112', lang)}
          </PillLink>
          <Button
            variant="secondary"
            size="field"
            haptic
            reserveLabels={['Copy CHK1 text', 'Copied text']}
            onClick={() => {
              void navigator.clipboard?.writeText(o.smsBody).then(() => setCopied(true));
            }}
            icon={<Copy size={18} strokeWidth={1.5} aria-hidden="true" />}
          >
            {copied ? 'Copied text' : 'Copy CHK1 text'}
          </Button>
        </div>

        <div>
          <button
            type="button"
            className="disclosure-bar"
            aria-expanded={chkOpen}
            onClick={() => setChkOpen((v) => !v)}
          >
            <span>2G SMS gateway replay (API-03)</span>
            <ChevronDown size={16} strokeWidth={1.5} aria-hidden="true" className="disclosure-chevron" />
          </button>
          <div className="disclosure-collapse" data-open={chkOpen ? 'true' : 'false'}>
            <div className="disclosure-inner">
              <Chk1GatewayPreview
                flow={flow}
                lang={lang}
                online={online}
                kp={kp}
                onIncident={onIncident}
              />
            </div>
          </div>
        </div>

        <div className="verdict-head">
          <span className="note">Outbox auto-syncs when 4G returns</span>
          <Button
            variant="ghost"
            className="copy-mini"
            onClick={flow.reset}
            data-testid="reset-sos"
            icon={<RotateCcw size={16} strokeWidth={1.5} aria-hidden="true" />}
          >
            Reset
          </Button>
        </div>
      </Card.Body>
    </Card>
  );
}
