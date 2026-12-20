import {
  Activity,
  Car,
  CheckCircle2,
  ChevronDown,
  Copy,
  FlaskConical,
  MessageSquare,
  Radio,
  ShieldAlert,
  Siren,
  Waves,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { runTrace } from '../detector/detector';
import { startSensors, type SensorHandle } from '../detector/sensors';
import { syntheticTrace, type TraceKind } from '../detector/synthetic';
import { SMS_MAX_CHARS } from '../sos/smsCodec';
import { Badge, Button, Card, PillLink } from './primitives';
import type { CrashFlow } from './useCrashFlow';

export function CrashPanel({ flow }: { flow: CrashFlow }) {
  const [sensor, setSensor] = useState<SensorHandle | null>(null);
  const [sensorErr, setSensorErr] = useState<string | null>(null);
  const [simKind, setSimKind] = useState<TraceKind | null>(null);
  const [specsOpen, setSpecsOpen] = useState(false);
  const [kinematicsOpen, setKinematicsOpen] = useState(true);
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
          <Card.Title icon={<Activity size={18} strokeWidth={1.5} aria-hidden="true" />}>Edge crash detector</Card.Title>
          <span className="meta-label mono" data-testid="detector-backend">
            {flow.backend}
          </span>
        </Card.Header>
        <Card.Body>
          <Card.Description>On-device IMU and acoustic crash gate rejecting potholes</Card.Description>

          <div className="action-pair">
            <Button
              variant={sensor ? 'primary' : 'secondary'}
              size="field"
              haptic
              reserveLabels={['Start live sensing', 'Stop live sensing']}
              onClick={() => void toggleSensors()}
              data-testid="live-sensors"
              icon={<Radio size={18} strokeWidth={1.5} aria-hidden="true" />}
            >
              {sensor ? 'Stop live sensing' : 'Start live sensing'}
            </Button>
            <Button
              variant="danger"
              size="field"
              haptic
              onClick={flow.manualSos}
              data-testid="manual-sos"
              icon={<Siren size={18} strokeWidth={1.5} aria-hidden="true" />}
            >
              Report crash now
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
              <span>Sensor parameters · 100Hz · 2.8 g gate</span>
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
                    <span className="telemetry-v mono">2.8 g</span>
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
          <Card.Title icon={<FlaskConical size={18} strokeWidth={1.5} aria-hidden="true" />}>Judge synthetic trace</Card.Title>
          <span className="meta-label">Live pipeline</span>
        </Card.Header>
        <Card.Body>
          <Card.Description>Replay collision vs pothole waveforms on the live classifier</Card.Description>

          <div className="btn-grid-2">
            <Button
              variant="primary"
              size="field"
              haptic
              onClick={() => void simulate('crash')}
              data-testid="sim-crash"
              icon={<Car size={18} strokeWidth={1.5} aria-hidden="true" />}
            >
              Simulate crash
            </Button>
            <Button
              variant="secondary"
              size="field"
              haptic
              onClick={() => void simulate('pothole')}
              data-testid="sim-pothole"
              icon={<Waves size={18} strokeWidth={1.5} aria-hidden="true" />}
            >
              Simulate pothole
            </Button>
          </div>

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

      {flow.outcome && <SosResult flow={flow} />}
    </div>
  );
}

function SosResult({ flow }: { flow: CrashFlow }) {
  const o = flow.outcome;
  const [copied, setCopied] = useState(false);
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
          <p className="note">Open the Coach tab for deterministic Platinum-10 triage</p>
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
            haptic
            href={o.uri}
            data-testid="sms-uri"
            icon={<MessageSquare size={18} strokeWidth={1.5} aria-hidden="true" />}
          >
            Send SMS to 112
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
      </Card.Body>
    </Card>
  );
}
