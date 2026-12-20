import {
  Activity,
  Car,
  CheckCircle2,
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
          <Card.Title icon={<Activity size={18} strokeWidth={1.75} aria-hidden="true" />}>Edge crash detector</Card.Title>
          <Badge variant={sensor ? 'online' : 'neutral'} className="mono">
            <span data-testid="detector-backend">{flow.backend}</span>
          </Badge>
        </Card.Header>
        <Card.Body>
          <Card.Description>On-device IMU + acoustic crash gate rejecting potholes.</Card.Description>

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

          <div className="action-pair">
            <Button
              variant={sensor ? 'primary' : 'secondary'}
              size="field"
              haptic
              reserveLabels={['Start live sensing', 'Stop live sensing']}
              onClick={() => void toggleSensors()}
              data-testid="live-sensors"
              icon={<Radio size={20} strokeWidth={1.75} aria-hidden="true" />}
            >
              {sensor ? 'Stop live sensing' : 'Start live sensing'}
            </Button>
            <Button
              variant="danger"
              size="field"
              haptic
              onClick={flow.manualSos}
              data-testid="manual-sos"
              icon={<Siren size={20} strokeWidth={1.75} aria-hidden="true" />}
            >
              Report crash now
            </Button>
          </div>

          {sensor && (
            <p className="note">
              Mic {sensor.micActive ? 'active — RMS envelope only' : 'unavailable — IMU only'}.
            </p>
          )}
          {sensorErr && <p className="note">Sensors unavailable: {sensorErr}</p>}
        </Card.Body>
      </Card>

      <Card testId="judge-panel">
        <Card.Header>
          <Card.Title icon={<FlaskConical size={18} strokeWidth={1.75} aria-hidden="true" />}>Judge synthetic trace</Card.Title>
          <Badge variant="neutral">Live path</Badge>
        </Card.Header>
        <Card.Body>
          <Card.Description>Replay collision vs. pothole traces on the live sensor gate.</Card.Description>

          <div className="btn-grid-2">
            <Button
              variant="primary"
              size="field"
              haptic
              onClick={() => void simulate('crash')}
              data-testid="sim-crash"
              icon={<Car size={20} strokeWidth={1.75} aria-hidden="true" />}
            >
              Simulate crash
            </Button>
            <Button
              variant="secondary"
              size="field"
              haptic
              onClick={() => void simulate('pothole')}
              data-testid="sim-pothole"
              icon={<Waves size={20} strokeWidth={1.75} aria-hidden="true" />}
            >
              Simulate pothole
            </Button>
          </div>

          {d && (
            <div className="verdict-box" data-testid="detection-result">
              <div className="verdict-head">
                <span className="verdict-source">
                  Trace: <strong className="mono">{simKind ?? 'live'}</strong>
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
          )}
        </Card.Body>
      </Card>

      {flow.phase === 'cancelled' && (
        <Card tone="subtle">
          <Card.Header>
            <Card.Title icon={<CheckCircle2 size={18} strokeWidth={1.75} aria-hidden="true" />}>SOS cancelled</Card.Title>
            <Badge variant="online">Safe</Badge>
          </Card.Header>
          <Card.Body>
            <Card.Description>Glad you are safe. Zero alerts or coordinates were transmitted.</Card.Description>
          </Card.Body>
        </Card>
      )}

      {flow.phase === 'sending' && (
        <Card tone="warn">
          <Card.Header>
            <Card.Title icon={<ShieldAlert size={18} strokeWidth={1.75} aria-hidden="true" />}>Dispatching SOS cascade</Card.Title>
            <Badge variant="critical">Active</Badge>
          </Card.Header>
          <Card.Body>
            <Card.Description>Acquiring GPS fix and attempting HTTPS API-03 before 2G SMS fallback.</Card.Description>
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
          <Card.Title icon={<Siren size={18} strokeWidth={1.75} aria-hidden="true" />}>SOS delivered (HTTPS · API-03)</Card.Title>
          <Badge variant="online">Tier 1</Badge>
        </Card.Header>
        <Card.Body>
          <div className="cascade-pills" aria-label="Transport cascade status">
            <span className="cascade-step active">1. HTTPS API-03</span>
            <span className="cascade-step">2. 2G SMS 112</span>
            <span className="cascade-step">3. BLE relay</span>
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
          <p className="note">Switch to the Coach tab for deterministic Platinum-10 triage.</p>
        </Card.Body>
      </Card>
    );
  }

  return (
    <Card tone="warn" testId="sos-sms">
      <Card.Header>
        <Card.Title icon={<MessageSquare size={18} strokeWidth={1.75} aria-hidden="true" />}>Offline SMS to 112 (CHK1)</Card.Title>
        <Badge variant="critical" className="mono">
          {o.smsBody.length}/{SMS_MAX_CHARS}
        </Badge>
      </Card.Header>
      <Card.Body>
        <div className="cascade-pills" aria-label="Transport cascade status">
          <span className="cascade-step muted-step">1. HTTPS offline</span>
          <span className="cascade-step active-critical">2. 2G SMS 112</span>
          <span className="cascade-step">3. BLE standby</span>
        </div>
        <Card.Description>Offline 2G payload ready ({o.reason}).</Card.Description>
        <p className="mono sms-body" data-testid="sms-body">
          {o.smsBody}
        </p>
        <p className="note">
          GPS: <strong className="mono">{flow.geo?.source ?? 'none'}</strong> · BackgroundSync armed
        </p>
        <div className="action-pair">
          <PillLink
            variant="danger"
            size="field"
            haptic
            href={o.uri}
            data-testid="sms-uri"
            icon={<MessageSquare size={20} strokeWidth={1.75} aria-hidden="true" />}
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
            icon={<Copy size={18} strokeWidth={1.75} aria-hidden="true" />}
          >
            {copied ? 'Copied text' : 'Copy CHK1 text'}
          </Button>
        </div>
      </Card.Body>
    </Card>
  );
}
