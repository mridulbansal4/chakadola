import {
  Ambulance,
  BadgeIndianRupee,
  ChevronDown,
  Copy,
  KeyRound,
  QrCode,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import QRCode from 'qrcode';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ensureServerIncidentId,
  postDemoEmtSign,
  postPoaHandshake,
  postVerifyClaim,
  type PoaTokenResponse,
  type VerifyClaimResponse,
} from '../api/client';
import type { Lang } from '../clinical/atls_offline';
import {
  buildClaimBodyAsync,
  buildPoaQr,
  parsePoaToken,
  randomNonceHex,
  sha256Hex,
  type Keypair,
  type PoaQrPayload,
} from '../crypto/handshake';
import {
  getOrCreateIdentity,
  loadIdentity,
  loadPoaState,
  migrateIdentity,
  savePoaState,
  wipeIdentity,
} from '../crypto/keystore';
import { Badge, Button, Card } from './primitives';
import { t } from './strings';

const DEMO_EMT_UNIT_ID = 'EMT-OD-108-04';
const DEMO_HANDOVER_GEOHASH7 = 'tgs5y9r';

function QrSvg({ text }: { text: string }) {
  const path = useMemo(() => {
    // Reed-Solomon Level H (30% damage recovery) for cracked / wet roadside displays (ACCESSIBILITY.md)
    const q = QRCode.create(text, { errorCorrectionLevel: 'H' });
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
  serverBound,
  onServerIncident,
  online,
  lang,
}: {
  kp: Keypair | null;
  setKp: (k: Keypair | null) => void;
  incidentId: string;
  serverBound: boolean;
  onServerIncident: (id: string) => void;
  online: boolean;
  lang: Lang;
}) {
  const [hash, setHash] = useState<string | null>(null);
  const [qr, setQr] = useState<PoaQrPayload | null>(null);
  const [token, setToken] = useState('');
  const [nonce, setNonce] = useState(() => randomNonceHex());
  const [emtBusy, setEmtBusy] = useState(false);
  const [emtHandshake, setEmtHandshake] = useState<{ ok: boolean; msg: string; tok?: PoaTokenResponse } | null>(null);
  const [claim, setClaim] = useState<{ ok: boolean; msg: string; res?: VerifyClaimResponse } | null>(null);
  const [busy, setBusy] = useState(false);
  const [minting, setMinting] = useState(false);
  const [copiedHash, setCopiedHash] = useState(false);
  const [copiedJwt, setCopiedJwt] = useState(false);
  const [envelopeOpen, setEnvelopeOpen] = useState(false);
  const claimLockRef = useRef(false);
  const mintLockRef = useRef(false);
  const emtLockRef = useRef(false);

  useEffect(() => {
    let alive = true;
    void loadIdentity(incidentId).then((k) => {
      if (alive) setKp(k);
    });
    void loadPoaState(incidentId).then((saved) => {
      if (!alive) return;
      if (saved) {
        setToken(saved.poaTokenId);
        setNonce(saved.nonce);
      } else {
        setToken('');
        setNonce(randomNonceHex());
      }
      setClaim(null);
      setEmtHandshake(null);
    });
    return () => {
      alive = false;
    };
  }, [incidentId, setKp]);

  useEffect(() => {
    if (!kp) {
      setHash(null);
      setQr(null);
      setToken('');
      setClaim(null);
      setEmtHandshake(null);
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
      setToken('');
      setClaim(null);
      setEmtHandshake(null);
      setNonce(randomNonceHex());
      setKp(created);
    } finally {
      setMinting(false);
      mintLockRef.current = false;
    }
  };

  const simulateEmtCountersign = async () => {
    if (!kp || !qr || emtLockRef.current) return;
    if (!online) {
      setEmtHandshake({
        ok: false,
        msg: 'Offline - have the 108 EMT scan this QR locally, or reconnect to simulate sandbox API-12',
      });
      return;
    }
    emtLockRef.current = true;
    setEmtBusy(true);
    try {
      const activeIncidentId = await ensureServerIncidentId(incidentId, serverBound, kp);
      let activeQr = qr;
      if (activeIncidentId !== incidentId) {
        await migrateIdentity(incidentId, activeIncidentId);
        onServerIncident(activeIncidentId);
        activeQr = await buildPoaQr(kp, activeIncidentId);
        setQr(activeQr);
      }
      const ts = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
      const emtSig = await postDemoEmtSign(
        {
          incident_id: activeQr.incident_id,
          bystander_ephemeral_pubkey_hex: activeQr.pk_b,
          emt_unit_id: DEMO_EMT_UNIT_ID,
          handover_geohash7: DEMO_HANDOVER_GEOHASH7,
          handover_timestamp_utc: ts,
        },
        kp,
      );
      const minted = await postPoaHandshake(
        {
          incident_id: activeQr.incident_id,
          bystander_ephemeral_pubkey_hex: activeQr.pk_b,
          emt_unit_id: DEMO_EMT_UNIT_ID,
          handover_geohash7: DEMO_HANDOVER_GEOHASH7,
          handover_timestamp_utc: ts,
          bystander_ed25519_sig: activeQr.sig_b,
          bystander_nonce: activeQr.nonce,
          emt_ed25519_sig: emtSig.emt_ed25519_sig,
          emt_ed25519_pubkey_hex: emtSig.emt_ed25519_pubkey_hex,
        },
        kp,
      );
      setToken(minted.poa_token_id);
      setClaim(null);
      await savePoaState(activeQr.incident_id, { poaTokenId: minted.poa_token_id, nonce });
      setEmtHandshake({ ok: true, msg: '108 EMT countersigned · PoA minted', tok: minted });
    } catch (e) {
      setEmtHandshake({ ok: false, msg: `API-12 unavailable: ${(e as Error).message}` });
    } finally {
      setEmtBusy(false);
      emtLockRef.current = false;
    }
  };

  const submitClaim = async () => {
    if (!kp || claimLockRef.current) return;
    const id = parsePoaToken(token);
    if (!id) {
      setClaim({ ok: false, msg: 'Paste or simulate the 108 EMT token (poa_token_id UUID)' });
      return;
    }
    claimLockRef.current = true;
    setBusy(true);
    setCopiedJwt(false);
    try {
      const claimBody = await buildClaimBodyAsync(kp, id, nonce.trim());
      const res = await postVerifyClaim(claimBody, kp);
      const eligible = Boolean(res.verified && res.rah_veer_eligible);
      setClaim({
        ok: eligible,
        msg: eligible ? 'Verified · Eligible' : res.reason ?? (res.verified ? 'Already claimed' : 'Not verified'),
        res,
      });
    } catch (e) {
      setClaim({
        ok: false,
        msg: online ? `Verifier unreachable: ${(e as Error).message}` : 'Offline - claim when back online. Private key stays on this phone.',
      });
    } finally {
      setBusy(false);
      claimLockRef.current = false;
    }
  };

  const handleWipeKey = async () => {
    await wipeIdentity(incidentId);
    setToken('');
    setClaim(null);
    setEmtHandshake(null);
    setCopiedHash(false);
    setCopiedJwt(false);
    setNonce(randomNonceHex());
    setKp(null);
  };

  const jwt = claim?.res?.pfms_settlement_attestation_jwt ?? '';

  return (
    <div className="panel-stack">
      <Card tone="sealed">
        <Card.Header>
          <Card.Title icon={<ShieldCheck size={18} strokeWidth={1.5} aria-hidden="true" />}>
            <span lang={lang}>{t('rahveerTitle', lang)}</span>
          </Card.Title>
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
            <span lang={lang}>{t('rahveerDesc', lang)}</span>
          </Card.Description>

          {!kp ? (
            <Button
              variant="primary"
              size="field"
              lang={lang}
              haptic
              busy={minting}
              busyLabel="Minting local key…"
              onClick={() => void handleMintKey()}
              data-testid="gen-key"
              icon={<KeyRound size={18} strokeWidth={1.5} aria-hidden="true" />}
            >
              {t('createAnonKey', lang)}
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
            <Card.Title icon={<QrCode size={18} strokeWidth={1.5} aria-hidden="true" />}>
              <span lang={lang}>{t('emtPassTitle', lang)}</span>
            </Card.Title>
            <span className="meta-label mono">API-12 · ECC-H</span>
          </Card.Header>
          <Card.Body>
            <Card.Description>Show to the 108 EMT to countersign your assistance proof</Card.Description>
            <QrSvg text={JSON.stringify(qr)} />

            <Button
              variant="secondary"
              size="field"
              lang={lang}
              haptic
              busy={emtBusy}
              busyLabel="Countersigning PoA…"
              onClick={() => void simulateEmtCountersign()}
              data-testid="sim-emt-handshake"
              icon={<Ambulance size={18} strokeWidth={1.5} aria-hidden="true" />}
            >
              {t('simEmtSign', lang)}
            </Button>

            {emtHandshake && (
              <dl className="kv" data-testid="emt-handshake-result">
                <dt>Handshake</dt>
                <dd>
                  <span className={`badge ${emtHandshake.ok ? 'sealed' : 'offline'}`}>{emtHandshake.msg}</span>
                </dd>
                {emtHandshake.tok && (
                  <>
                    <dt>poa_token_id</dt>
                    <dd className="mono">{emtHandshake.tok.poa_token_id}</dd>
                    <dt>108 unit</dt>
                    <dd className="mono">{emtHandshake.tok.emt_unit_id}</dd>
                    {emtHandshake.tok.merkle_root_hash && (
                      <>
                        <dt>Merkle root</dt>
                        <dd className="mono">{emtHandshake.tok.merkle_root_hash.slice(0, 24)}…</dd>
                      </>
                    )}
                  </>
                )}
              </dl>
            )}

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
            <Card.Title icon={<BadgeIndianRupee size={18} strokeWidth={1.5} aria-hidden="true" />}>
              <span lang={lang}>{t('claimTitle', lang)}</span>
            </Card.Title>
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
                lang={lang}
                haptic
                busy={busy}
                busyLabel="Verifying signature…"
                onClick={() => void submitClaim()}
                data-testid="claim-submit"
                icon={<ShieldCheck size={18} strokeWidth={1.5} aria-hidden="true" />}
              >
                {t('signAndClaim', lang)}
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
                    <dd className="mono">
                      {claim.res.rah_veer_eligible
                        ? `₹${claim.res.reward_amount_inr.toLocaleString('en-IN')} PFMS`
                        : `₹0 (${claim.res.reason ?? 'ineligible'})`}
                    </dd>
                    <dt>CMO trauma</dt>
                    <dd>{String(claim.res.cmo_major_trauma_certified ?? 'n/a')}</dd>
                    {jwt.length > 0 && (
                      <>
                        <dt>Settlement JWT</dt>
                        <dd className="jwt-cell" data-testid="settlement-jwt">
                          <span className="mono jwt-preview">{`${jwt.slice(0, 28)}…${jwt.slice(-16)}`}</span>
                          <Button
                            variant="ghost"
                            className="copy-mini"
                            reserveLabels={['Copy JWT', 'Copied']}
                            onClick={() => {
                              void navigator.clipboard?.writeText(jwt).then(() => setCopiedJwt(true));
                            }}
                            icon={<Copy size={16} strokeWidth={1.5} aria-hidden="true" />}
                          >
                            {copiedJwt ? 'Copied' : 'Copy JWT'}
                          </Button>
                        </dd>
                      </>
                    )}
                  </>
                )}
              </dl>
            )}
          </Card.Body>
          <Card.Footer className="wipe-row">
            <Button
              variant="ghost"
              lang={lang}
              onClick={() => void handleWipeKey()}
              data-testid="wipe-key"
              icon={<Trash2 size={16} strokeWidth={1.5} aria-hidden="true" />}
            >
              {t('forgetKey', lang)}
            </Button>
            <p className="note">Erasing the local key invalidates unsettled claims</p>
          </Card.Footer>
        </Card>
      )}
    </div>
  );
}
