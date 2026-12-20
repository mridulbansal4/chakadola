import { BadgeIndianRupee, ChevronDown, Copy, KeyRound, QrCode, ShieldCheck, Trash2 } from 'lucide-react';
import QRCode from 'qrcode';
import { useEffect, useMemo, useRef, useState } from 'react';
import { postVerifyClaim, type VerifyClaimResponse } from '../api/client';
import {
  buildClaimBodyAsync,
  buildPoaQr,
  parsePoaToken,
  randomNonceHex,
  sha256Hex,
  type Keypair,
  type PoaQrPayload,
} from '../crypto/handshake';
import { getOrCreateIdentity, loadIdentity, wipeIdentity } from '../crypto/keystore';
import { Badge, Button, Card } from './primitives';

function QrSvg({ text }: { text: string }) {
  const path = useMemo(() => {
    const q = QRCode.create(text, { errorCorrectionLevel: 'M' });
    const n = q.modules.size;
    let d = '';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.modules.get(x, y)) d += `M${x + 4} ${y + 4}h1v1h-1z`;
    return { d, size: n + 8 };
  }, [text]);
  return (
    <div className="qr-well">
      <svg
        className="qr"
        viewBox={`0 0 ${path.size} ${path.size}`}
        role="img"
        aria-label="Rah-Veer proof-of-assistance QR for the 108 EMT"
        data-testid="poa-qr"
        shapeRendering="crispEdges"
      >
        <path d={path.d} style={{ fill: 'currentColor' }} />
      </svg>
    </div>
  );
}

export function RahVeerPanel({
  kp,
  setKp,
  incidentId,
  online,
}: {
  kp: Keypair | null;
  setKp: (k: Keypair | null) => void;
  incidentId: string;
  online: boolean;
}) {
  const [hash, setHash] = useState<string | null>(null);
  const [qr, setQr] = useState<PoaQrPayload | null>(null);
  const [token, setToken] = useState('');
  const [nonce, setNonce] = useState(() => randomNonceHex());
  const [claim, setClaim] = useState<{ ok: boolean; msg: string; res?: VerifyClaimResponse } | null>(null);
  const [busy, setBusy] = useState(false);
  const [minting, setMinting] = useState(false);
  const [copiedHash, setCopiedHash] = useState(false);
  const [envelopeOpen, setEnvelopeOpen] = useState(false);
  const claimLockRef = useRef(false);
  const mintLockRef = useRef(false);

  useEffect(() => {
    let alive = true;
    void loadIdentity(incidentId).then((k) => {
      if (alive) setKp(k);
    });
    return () => {
      alive = false;
    };
  }, [incidentId, setKp]);

  useEffect(() => {
    if (!kp) {
      setHash(null);
      setQr(null);
      return;
    }
    void sha256Hex(kp.publicKey).then(setHash);
    void buildPoaQr(kp, incidentId).then(setQr);
  }, [kp, incidentId]);

  const handleMintKey = async () => {
    if (mintLockRef.current) return;
    mintLockRef.current = true;
    setMinting(true);
    try {
      const { kp: created } = await getOrCreateIdentity(incidentId);
      setKp(created);
    } finally {
      setMinting(false);
      mintLockRef.current = false;
    }
  };

  const submitClaim = async () => {
    if (!kp || claimLockRef.current) return;
    const id = parsePoaToken(token);
    if (!id) {
      setClaim({ ok: false, msg: 'Paste the EMT token (poa_token_id UUID or token JSON)' });
      return;
    }
    claimLockRef.current = true;
    setBusy(true);
    try {
      const claimBody = await buildClaimBodyAsync(kp, id, nonce.trim());
      const res = await postVerifyClaim(claimBody, kp);
      setClaim({ ok: res.verified, msg: res.verified ? 'Verified' : 'Not verified', res });
    } catch (e) {
      setClaim({
        ok: false,
        msg: online ? `Verifier unreachable: ${(e as Error).message}` : 'Offline — claim when back online. Private key stays on this phone.',
      });
    } finally {
      setBusy(false);
      claimLockRef.current = false;
    }
  };

  return (
    <div className="panel-stack">
      <Card tone="sealed">
        <Card.Header>
          <Card.Title icon={<ShieldCheck size={18} strokeWidth={1.5} aria-hidden="true" />}>Rah-Veer pass</Card.Title>
          <Badge variant="sealed">
            <span className="status-dot" aria-hidden="true" />
            0 PII sent to police eDAR
          </Badge>
        </Card.Header>
        <Card.Body>
          <div className="telemetry-strip" aria-label="Statutory protections">
            <div className="telemetry-cell">
              <span className="telemetry-k">Reward</span>
              <span className="telemetry-v mono">₹25k DBT</span>
            </div>
            <div className="telemetry-cell">
              <span className="telemetry-k">Shield</span>
              <span className="telemetry-v mono">Sec 134A</span>
            </div>
            <div className="telemetry-cell">
              <span className="telemetry-k">Cipher</span>
              <span className="telemetry-v mono">Ed25519</span>
            </div>
          </div>

          <Card.Description>
            Per-incident Ed25519 keypair — logs only <strong>SHA-256(pk_B)</strong> with zero PII
          </Card.Description>

          {!kp ? (
            <Button
              variant="primary"
              size="field"
              haptic
              busy={minting}
              busyLabel="Minting local key…"
              onClick={() => void handleMintKey()}
              data-testid="gen-key"
              icon={<KeyRound size={18} strokeWidth={1.5} aria-hidden="true" />}
            >
              Create my anonymous key
            </Button>
          ) : (
            <div className="hash-card">
              <div className="hash-head">
                <span className="telemetry-k">Public key digest · SHA-256(pk_B)</span>
                {hash && (
                  <Button
                    variant="ghost"
                    className="copy-mini"
                    reserveLabels={['Copy digest', 'Copied']}
                    onClick={() => {
                      void navigator.clipboard?.writeText(hash).then(() => setCopiedHash(true));
                    }}
                    icon={<Copy size={16} strokeWidth={1.5} aria-hidden="true" />}
                  >
                    {copiedHash ? 'Copied' : 'Copy digest'}
                  </Button>
                )}
              </div>
              <dl className="kv hash-kv">
                <dt>H(pk_B)</dt>
                <dd className="mono" data-testid="pk-hash">
                  {hash ?? '…'}
                </dd>
                <dt>Incident</dt>
                <dd className="mono">{incidentId}</dd>
              </dl>
              <p className="note">Private signing key stays inside device IndexedDB</p>
            </div>
          )}
        </Card.Body>
      </Card>

      {qr && (
        <Card tone="showcase">
          <Card.Header>
            <Card.Title icon={<QrCode size={18} strokeWidth={1.5} aria-hidden="true" />}>108 EMT handover pass</Card.Title>
            <span className="meta-label mono">API-12</span>
          </Card.Header>
          <Card.Body>
            <Card.Description>Show to the 108 EMT to countersign your assistance proof</Card.Description>
            <QrSvg text={JSON.stringify(qr)} />
            <div>
              <button
                type="button"
                className="disclosure-bar"
                aria-expanded={envelopeOpen}
                onClick={() => setEnvelopeOpen((v) => !v)}
              >
                <span>Signed envelope payload</span>
                <ChevronDown size={16} strokeWidth={1.5} aria-hidden="true" className="disclosure-chevron" />
              </button>
              <div className="disclosure-collapse" data-open={envelopeOpen ? 'true' : 'false'}>
                <div className="disclosure-inner">
                  <p className="note mono qr-json" data-testid="poa-json">
                    {JSON.stringify({ ...qr, pk_b: `${qr.pk_b.slice(0, 16)}…`, sig_b: `${qr.sig_b.slice(0, 16)}…` })}
                  </p>
                </div>
              </div>
            </div>
          </Card.Body>
        </Card>
      )}

      {kp && (
        <Card testId="claim-card">
          <Card.Header>
            <Card.Title icon={<BadgeIndianRupee size={18} strokeWidth={1.5} aria-hidden="true" />}>Claim ₹25,000 Rah-Veer DBT</Card.Title>
            <span className="meta-label mono">API-13</span>
          </Card.Header>
          <Card.Body>
            <Card.Description>Sign the PFMS challenge locally with your anonymous key</Card.Description>
            <div className="stack-16">
              <label className="field-label">
                <span className="field-label-text">EMT token (poa_token_id)</span>
                <input
                  type="text"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder="0193d9c4-…"
                  data-testid="claim-token"
                  autoComplete="off"
                />
              </label>
              <label className="field-label">
                <span className="field-label-text">PFMS challenge nonce</span>
                <input
                  type="text"
                  className="mono"
                  value={nonce}
                  onChange={(e) => setNonce(e.target.value)}
                  data-testid="claim-nonce"
                  autoComplete="off"
                />
              </label>
              <Button
                variant="action"
                size="field"
                haptic
                busy={busy}
                busyLabel="Verifying signature…"
                onClick={() => void submitClaim()}
                data-testid="claim-submit"
                icon={<ShieldCheck size={18} strokeWidth={1.5} aria-hidden="true" />}
              >
                Sign and claim ₹25,000
              </Button>
            </div>
            {claim && (
              <dl className="kv" data-testid="claim-result">
                <dt>Status</dt>
                <dd>
                  <span className={`badge ${claim.ok ? 'sealed' : 'critical'}`}>{claim.msg}</span>
                </dd>
                {claim.res && (
                  <>
                    <dt>Eligible</dt>
                    <dd>{claim.res.rah_veer_eligible ? 'yes' : 'no'}</dd>
                    <dt>Disbursal</dt>
                    <dd className="mono">₹{claim.res.reward_amount_inr.toLocaleString('en-IN')} PFMS</dd>
                    <dt>CMO trauma</dt>
                    <dd>{String(claim.res.cmo_major_trauma_certified ?? 'n/a')}</dd>
                  </>
                )}
              </dl>
            )}
          </Card.Body>
          <Card.Footer className="wipe-row">
            <Button
              variant="ghost"
              onClick={() => void wipeIdentity(incidentId).then(() => setKp(null))}
              data-testid="wipe-key"
              icon={<Trash2 size={16} strokeWidth={1.5} aria-hidden="true" />}
            >
              Forget my anonymous key
            </Button>
            <p className="note">Erasing the local key invalidates unsettled claims</p>
          </Card.Footer>
        </Card>
      )}
    </div>
  );
}
