import { BadgeIndianRupee, KeyRound, QrCode, ShieldCheck, Trash2 } from 'lucide-react';
import QRCode from 'qrcode';
import { useEffect, useMemo, useState } from 'react';
import { postVerifyClaim, type VerifyClaimResponse } from '../api/client';
import { buildClaimBody, buildPoaQr, parsePoaToken, randomNonceHex, sha256Hex, type Keypair, type PoaQrPayload } from '../crypto/handshake';
import { getOrCreateKeypair, loadKeypair, wipeKeypair } from '../crypto/keystore';
import { Card, Pill } from './primitives';

function QrSvg({ text }: { text: string }) {
  const path = useMemo(() => {
    const q = QRCode.create(text, { errorCorrectionLevel: 'M' });
    const n = q.modules.size;
    let d = '';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.modules.get(x, y)) d += `M${x + 4} ${y + 4}h1v1h-1z`;
    return { d, size: n + 8 };
  }, [text]);
  return (
    <svg className="qr" viewBox={`0 0 ${path.size} ${path.size}`} role="img" aria-label="Rah-Veer proof-of-assistance QR for the 108 EMT" data-testid="poa-qr" shapeRendering="crispEdges">
      <path d={path.d} style={{ fill: 'currentColor' }} />
    </svg>
  );
}

export function RahVeerPanel({ kp, setKp, incidentId, online }: { kp: Keypair | null; setKp: (k: Keypair | null) => void; incidentId: string; online: boolean }) {
  const [hash, setHash] = useState<string | null>(null);
  const [qr, setQr] = useState<PoaQrPayload | null>(null);
  const [token, setToken] = useState('');
  const [nonce, setNonce] = useState(() => randomNonceHex());
  const [claim, setClaim] = useState<{ ok: boolean; msg: string; res?: VerifyClaimResponse } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!kp) void loadKeypair().then((k) => k && setKp(k));
  }, [kp, setKp]);

  useEffect(() => {
    if (!kp) {
      setHash(null);
      setQr(null);
      return;
    }
    void sha256Hex(kp.publicKey).then(setHash);
    void buildPoaQr(kp, incidentId).then(setQr);
  }, [kp, incidentId]);

  const submitClaim = async () => {
    if (!kp) return;
    const id = parsePoaToken(token);
    if (!id) return setClaim({ ok: false, msg: 'Paste the EMT token (poa_token_id UUID or token JSON).' });
    setBusy(true);
    try {
      const res = await postVerifyClaim(buildClaimBody(kp, id, nonce.trim()), kp);
      setClaim({ ok: res.verified, msg: res.verified ? 'Verified' : 'Not verified', res });
    } catch (e) {
      setClaim({ ok: false, msg: online ? `Verifier unreachable: ${(e as Error).message}` : 'Offline — claim when you have network. Your key stays on this phone.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <Card title="Zero-PII proof of assistance" icon={<ShieldCheck size={18} strokeWidth={1.75} />}>
        <p className="muted">
          No name, phone, address or Aadhaar fields exist anywhere in this app. Your phone makes a one-time Ed25519 key; it never leaves the device.
          Only <b>SHA-256(pk_B)</b> is logged to police eDAR.
        </p>
        {!kp ? (
          <Pill variant="primary" className="field" onClick={() => void getOrCreateKeypair().then(({ kp: k }) => setKp(k))} data-testid="gen-key">
            <KeyRound size={22} strokeWidth={1.75} /> Create my anonymous key
          </Pill>
        ) : (
          <>
            <dl className="kv">
              <dt>H(pk_B)</dt>
              <dd className="mono" data-testid="pk-hash">
                {hash ?? '…'}
              </dd>
              <dt>Incident</dt>
              <dd className="mono">{incidentId}</dd>
            </dl>
            <p className="note">Only this hash goes to police eDAR. The QR below is for the 108 EMT to scan and countersign (API-12).</p>
          </>
        )}
      </Card>

      {qr && (
        <Card title="Show this to the 108 EMT" icon={<QrCode size={18} strokeWidth={1.75} />}>
          <QrSvg text={JSON.stringify(qr)} />
          <p className="note mono" data-testid="poa-json">
            {JSON.stringify({ ...qr, pk_b: `${qr.pk_b.slice(0, 16)}…`, sig_b: `${qr.sig_b.slice(0, 16)}…` })}
          </p>
        </Card>
      )}

      {kp && (
        <Card title="Claim ₹25,000 Rah-Veer reward" icon={<BadgeIndianRupee size={18} strokeWidth={1.75} />} testId="claim-card">
          <p className="muted">Paste the token the EMT gave you. Your phone signs the PFMS challenge with your private key (API-13).</p>
          <div className="stack-16">
            <label>
              <span className="muted">EMT token (poa_token_id)</span>
              <input type="text" value={token} onChange={(e) => setToken(e.target.value)} placeholder="0193d9c4-…" data-testid="claim-token" autoComplete="off" />
            </label>
            <label>
              <span className="muted">PFMS challenge nonce</span>
              <input type="text" className="mono" value={nonce} onChange={(e) => setNonce(e.target.value)} data-testid="claim-nonce" autoComplete="off" />
            </label>
            <Pill variant="primary" className="field" disabled={busy} onClick={() => void submitClaim()} data-testid="claim-submit">
              <ShieldCheck size={22} strokeWidth={1.75} /> Sign and claim
            </Pill>
          </div>
          {claim && (
            <dl className="kv" data-testid="claim-result">
              <dt>Result</dt>
              <dd>
                <span className={`badge ${claim.ok ? 'sealed' : 'critical'}`}>{claim.msg}</span>
              </dd>
              {claim.res && (
                <>
                  <dt>Eligible</dt>
                  <dd>{claim.res.rah_veer_eligible ? 'yes' : 'no'}</dd>
                  <dt>Amount</dt>
                  <dd>₹{claim.res.reward_amount_inr.toLocaleString('en-IN')}</dd>
                  <dt>CMO certified</dt>
                  <dd>{String(claim.res.cmo_major_trauma_certified ?? 'n/a')}</dd>
                </>
              )}
            </dl>
          )}
          <div className="wipe-row">
            <Pill onClick={() => void wipeKeypair().then(() => setKp(null))} data-testid="wipe-key">
              <Trash2 size={16} strokeWidth={1.75} /> Forget my key
            </Pill>
            <p className="note">Forgetting makes any pending claim unprovable.</p>
          </div>
        </Card>
      )}
    </div>
  );
}
