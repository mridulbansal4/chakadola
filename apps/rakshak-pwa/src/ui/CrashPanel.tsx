import { Activity, Car, Copy, FlaskConical, MessageSquare, Radio, Siren, Waves } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { runTrace } from '../detector/detector';
import { startSensors, type SensorHandle } from '../detector/sensors';
import { syntheticTrace, type TraceKind } from '../detector/synthetic';
import { SMS_MAX_CHARS } from '../sos/smsCodec';
import { Card, Pill } from './primitives';
import type { CrashFlow } from './useCrashFlow';

export function CrashPanel({ flow }: { flow: CrashFlow }) {
  const [sensor, setSensor] = useState<SensorHandle | null>(null);
  const [sensorErr, setSensorErr] = useState<string | null>(null);
  const [simKind, setSimKind] = useState<TraceKind | null>(null);
  const flowRef = useRef(flow);
  flowRef.current = flow;

  useEffect(() => () => sensor?.stop(), [sensor]);

  const toggleSensors = async () => {
    if (sensor) {
      sensor.stop();
      setSensor(null);
      return;
    }
    try {
      setSensorErr(null);
      const h = await startSensors((s) => {
        const p = flowRef.current.detector.push(s);
        if (p) void p.then((d) => flowRef.current.onDetection(d));
      }, true);
      setSensor(h);
    } catch (e) {
      setSensorErr((e as Error).message);
    }
  };

  const simulate = async (kind: TraceKind) => {
    sensor?.stop();
    setSensor(null);
    setSimKind(kind);
    const r = await runTrace(flow.detector, syntheticTrace(kind));
    if (r) flow.onDetection(r);
  };

  const d = flow.lastDetection;
  return (
    <div>
      <Card title="Crash detector" icon={<Activity size={18} strokeWidth={1.75} />}>
        <p className="muted">
          IMU + microphone envelope into a 5 s ring buffer. Classifier: <b data-testid="detector-backend">{flow.backend}</b>
          {flow.backend === 'physics-gate' && ' (1D-TCN model not bundled yet — deterministic ≥6.5 g + velocity-collapse gate)'}.
        </p>
        <div className="btn-grid-2">
          <Pill variant={sensor ? 'sky' : 'default'} onClick={() => void toggleSensors()} data-testid="live-sensors">
            <Radio size={18} strokeWidth={1.75} /> {sensor ? 'Stop live sensing' : 'Start live sensing'}
          </Pill>
          <Pill variant="critical" onClick={flow.manualSos} data-testid="manual-sos">
            <Siren size={18} strokeWidth={1.75} /> Report crash now
          </Pill>
        </div>
        {sensor && <p className="note">Mic {sensor.micActive ? 'on — RMS only, raw audio never stored or sent' : 'unavailable — IMU only'}.</p>}
        {sensorErr && <p className="note">Sensors unavailable: {sensorErr}</p>}
      </Card>

      <Card title="Judge test panel" icon={<FlaskConical size={18} strokeWidth={1.75} />} testId="judge-panel">
        <p className="muted">Deterministic synthetic traces (generated in code, not real recordings) fed through the same detector path as live sensors.</p>
        <div className="btn-grid-2">
          <Pill variant="primary" onClick={() => void simulate('crash')} data-testid="sim-crash">
            <Car size={18} strokeWidth={1.75} /> Simulate crash
          </Pill>
          <Pill onClick={() => void simulate('pothole')} data-testid="sim-pothole">
            <Waves size={18} strokeWidth={1.75} /> Simulate pothole
          </Pill>
        </div>
        {d && (
          <dl className="kv" data-testid="detection-result">
            <dt>Trace</dt>
            <dd>{simKind ?? 'live'}</dd>
            <dt>Result</dt>
            <dd>
              <span className={`badge ${d.isCrash ? 'critical' : 'online'}`} data-testid="detection-label">
                {d.label}
              </span>
            </dd>
            <dt>Why</dt>
            <dd>{d.reason}</dd>
            <dt>Peak |a|</dt>
            <dd className="mono">{d.features.peakG.toFixed(2)} g (H {d.features.peakHorizontalG.toFixed(2)} / V {d.features.peakVerticalG.toFixed(2)})</dd>
            <dt>Δv est.</dt>
            <dd className="mono">{d.features.deltaVKmh.toFixed(1)} km/h</dd>
            <dt>Ride std</dt>
            <dd className="mono">
              pre {d.features.preRideStdG.toFixed(3)} g → post {d.features.postRideStdG.toFixed(3)} g ({d.features.velocityCollapse ? 'collapse' : 'continues'})
            </dd>
            <dt>Acoustic</dt>
            <dd className="mono">crest {d.features.acousticCrestDb.toFixed(1)} dB · p {d.features.acousticCrashProb.toFixed(2)}</dd>
            <dt>Backend</dt>
            <dd>{d.backend}</dd>
          </dl>
        )}
      </Card>

      {flow.phase === 'cancelled' && <Card title="SOS cancelled">Glad you are OK. Nothing was sent.</Card>}
      {flow.phase === 'sending' && <Card title="Sending SOS…">Getting location (falls back after timeout) and trying HTTPS, then SMS.</Card>}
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
      <Card title="SOS delivered (HTTPS · API-03)" className="warn" testId="sos-https">
        <dl className="kv">
          <dt>Incident</dt>
          <dd className="mono">{o.response.incident_id ?? 'Not assigned'}</dd>
          <dt>Status</dt>
          <dd>{o.response.status}</dd>
          <dt>Triggers</dt>
          <dd>{o.response.trigger_sources.length ? o.response.trigger_sources.join(', ') : 'None'}</dd>
          <dt>First ATLS prompt</dt>
          <dd className="mono">{o.response.initial_atls_opus_prompt_id}</dd>
        </dl>
        <p className="note">Open the voice coach tab now.</p>
      </Card>
    );
  }
  return (
    <Card title="Offline SMS to 112 (CHK1)" icon={<MessageSquare size={18} strokeWidth={1.75} />} className="warn" testId="sos-sms">
      <p className="muted">{o.reason}. Tap send — one SMS segment, works on 2G.</p>
      <p className="mono sms-body" data-testid="sms-body">
        {o.smsBody}
      </p>
      <p className="note">
        {o.smsBody.length}/{SMS_MAX_CHARS} chars · location {flow.geo?.source ?? 'none'}
      </p>
      <div className="btn-grid-2">
        <a className="pill critical" href={o.uri} data-testid="sms-uri">
          <MessageSquare size={18} strokeWidth={1.75} /> Send SMS to 112
        </a>
        <Pill
          onClick={() => {
            void navigator.clipboard?.writeText(o.smsBody).then(() => setCopied(true));
          }}
        >
          <Copy size={18} strokeWidth={1.75} /> {copied ? 'Copied' : 'Copy text'}
        </Pill>
      </div>
    </Card>
  );
}
