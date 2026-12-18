"""M-02 deterministic kinematics: IPM homography, per-track speed, collision / ejection / rollover / stall.

All thresholds are physics-motivated (see docs/04-ai/MODELS.md section 3.2) and were tuned only on
SYNTHETIC clips. peak_g is a frame-rate-limited mean deceleration over the observed stopping interval;
real crash pulses (50-150 ms) are far shorter than a 15 fps frame period, so it is a LOWER bound.
"""

from __future__ import annotations

from dataclasses import dataclass

import cv2
import numpy as np

from .tracker import Track, iou

G = 9.81
STALL_MS = 1.2  # docs: ||v(t0+3s)|| < 1.2 m/s
MIN_PRE_KMH = 20.0
MIN_DROP_KMH = 15.0
CONFIRM_STALL_S = 1.0
SITE_R_M = 9.0  # crash-site radius (vehicles are pushed several metres)
MAX_STEP_M = 2.4  # m per frame at 15 fps ~ 130 km/h: larger jumps are tracking artefacts


@dataclass
class TrackKin:
    tid: str
    f: np.ndarray
    X: np.ndarray
    Y: np.ndarray
    v: np.ndarray  # m/s
    area: np.ndarray
    aspect: np.ndarray  # w / h
    ang: np.ndarray
    boxes: list

    def at(self, f0: float, f1: float) -> np.ndarray:
        return (self.f >= f0) & (self.f <= f1)


def track_kin(t: Track, H: np.ndarray, fps: float, width: int = 640) -> list[TrackKin]:
    """World-frame kinematics; the track is split into segments at identity switches / blob-merge
    teleports (a per-frame jump > MAX_STEP_M) so a post-merge blob starts a fresh segment."""
    obs = [o for o in t.obs if o.box[0] > 2 and o.box[0] + o.box[2] < width - 2]  # clipped boxes lie
    if len(obs) < 4:
        return []
    gp = np.array([[o.box[0] + o.box[2] / 2, o.box[1] + o.box[3]] for o in obs], np.float64)
    w = cv2.perspectiveTransform(gp.reshape(-1, 1, 2), H).reshape(-1, 2)
    fr = np.array([o.frame for o in obs])
    step = np.hypot(*np.diff(w, axis=0).T) / np.maximum(1, np.diff(fr))
    cuts = [0, *(np.where(step > MAX_STEP_M)[0] + 1).tolist(), len(obs)]
    segs = []
    for n, (a, b) in enumerate(zip(cuts[:-1], cuts[1:], strict=True)):
        if b - a >= 4:
            segs.append(_segment(f"{t.tid}" if n == 0 else f"{t.tid}.{n}", obs[a:b], w[a:b], fps))
    return segs


def _segment(tid: str, obs: list, w: np.ndarray, fps: float) -> TrackKin:
    f = np.array([o.frame for o in obs])
    v = np.zeros(len(f))
    for k in range(len(f)):
        m = np.abs(f - f[k]) <= 2
        if m.sum() >= 2:
            tt = f[m] / fps
            v[k] = np.hypot(np.polyfit(tt, w[m, 0], 1)[0], np.polyfit(tt, w[m, 1], 1)[0])
    if len(v) >= 3:
        v = np.array([np.median(v[max(0, k - 1):k + 2]) for k in range(len(v))])
    box = [o.box for o in obs]
    return TrackKin(tid, f, w[:, 0], w[:, 1], v, np.array([o.area for o in obs]),
                    np.array([b[2] / max(1, b[3]) for b in box]), np.array([o.angle_dev for o in obs]), box)


def _box_at(x: TrackKin, f: int, interp: bool = True) -> tuple | None:
    i = np.searchsorted(x.f, f)
    if i < len(x.f) and x.f[i] == f:
        return x.boxes[i]
    if not interp or i == 0 or i >= len(x.f) or x.f[i] - x.f[i - 1] > 6:
        return None
    w = (f - x.f[i - 1]) / (x.f[i] - x.f[i - 1])
    return tuple(float(a + w * (b - a)) for a, b in zip(x.boxes[i - 1], x.boxes[i], strict=True))


def _y_at(x: TrackKin, f: int) -> float:
    return float(np.interp(f, x.f, x.Y))


def _site_stall(kins: list[TrackKin], site: np.ndarray, f0: int, fps: float, n_frames: int,
                cw: tuple[float, float]) -> tuple[float, int | None]:
    """Seconds after f0 during which a stationary object occupies the crash site on the carriageway;
    also the frame at which CONFIRM_STALL_S of continuous stall was first reached."""
    still = np.zeros(n_frames, bool)
    for k in kins:
        m = (k.f > f0) & (k.v < STALL_MS) & (np.hypot(k.X - site[0], k.Y - site[1]) < SITE_R_M)
        m &= (k.Y > cw[0] - 0.5) & (k.Y < cw[1] + 0.5)
        still[k.f[m]] = True
    for i in range(1, n_frames - 1):  # bridge single-frame detector dropouts
        if not still[i] and still[i - 1] and still[i + 1]:
            still[i] = True
    run, confirm, total = 0, None, 0
    for i in range(f0 + 1, n_frames):
        run = run + 1 if still[i] else 0
        total += int(still[i])
        if confirm is None and run >= CONFIRM_STALL_S * fps:
            confirm = i
    return total / fps, confirm


def _speeds(kins: list[TrackKin], k: TrackKin, j: int, f0: int, fps: float) -> tuple[float, float] | None:
    pre = k.v[k.at(f0 - 0.7 * fps, f0 - 0.1 * fps)]
    if len(pre) < 3:
        return None
    post = k.v[k.at(f0 + 0.3 * fps, f0 + 0.8 * fps)]
    if len(post) >= 2:
        return float(np.median(pre)), float(np.median(post))
    ref = 0.5 * float(np.median(k.area))
    near = [x.v[x.at(f0 + 0.3 * fps, f0 + 0.8 * fps) & (np.hypot(x.X - k.X[j], x.Y - k.Y[j]) < SITE_R_M)
                & (x.area >= ref)] for x in kins]  # track ended (merged into partner) -> comparable blob
    near = np.concatenate(near) if near else np.zeros(0)
    return (float(np.median(pre)), float(np.min(near))) if len(near) else None


def _candidates(kins: list[TrackKin], fps: float) -> list[dict]:
    """Per track: the frame with the largest pre->post speed drop, then refined to impact onset."""
    out = []
    for k in kins:
        if len(k.f) < 5:
            continue
        best = None
        for j in range(len(k.f)):
            sp = _speeds(kins, k, j, int(k.f[j]), fps)
            if sp and sp[0] * 3.6 >= MIN_PRE_KMH and (sp[0] - sp[1]) * 3.6 >= MIN_DROP_KMH:
                if best is None or sp[0] - sp[1] > best[2]:
                    best = (j, sp, sp[0] - sp[1])
        if best is None:
            continue
        j, (pre_v, post_v), _ = best
        for _ in range(2):  # refine: impact onset = first frame below 80% of pre-impact speed
            onset = (k.f >= k.f[j] - 0.8 * fps) & (k.v < 0.8 * pre_v)
            if not onset.any():
                break
            j2 = int(np.argmax(onset))
            sp = _speeds(kins, k, j2, int(k.f[j2]), fps)
            if not sp or sp[0] * 3.6 < MIN_PRE_KMH:
                break
            j, (pre_v, post_v) = j2, sp
        out.append(dict(kin=k, j=j, f0=int(k.f[j]), pre_kmh=pre_v * 3.6, post_kmh=post_v * 3.6,
                        drop_kmh=max(0.0, (pre_v - post_v) * 3.6)))
    return out


def analyze_tracks(tracks: list[Track], H: np.ndarray, fps: float, n_frames: int,
                   cw: tuple[float, float], quality: float = 1.0, width: int = 640) -> dict:
    kins = [seg for t in tracks for seg in track_kin(t, H, fps, width)]
    results = [_evaluate(c, kins, fps, n_frames, cw, quality) for c in _candidates(kins, fps)]
    if not results:
        return dict(candidate=False, is_crash=False, confidence=0.0, drop_kmh=0.0, peak_g=0.0,
                    contact=False, partner=None, rollover=False, ejection=False, ejection_distance_m=0.0,
                    stall_s=0.0, confirm_frame=None, f0=None, striking_tid=None, site_m=None, pre_kmh=0.0)
    return max(results, key=lambda r: (r["is_crash"], r["confidence"], r["drop_kmh"]))


def _evaluate(best: dict, kins: list[TrackKin], fps: float, n_frames: int, cw, quality: float) -> dict:
    out: dict = {}
    k, j, f0 = best["kin"], best["j"], best["f0"]
    fam = [x for x in kins if x.tid.split(".")[0] == k.tid.split(".")[0]]  # same track, all segments
    rest_f, site = -1, np.array([k.X[j], k.Y[j]])
    for x in fam:  # rest position (vehicles slide / merge after impact)
        m = np.where(x.f <= f0 + 1.5 * fps)[0]
        if len(m) and x.f[m[-1]] > rest_f:
            rest_f, site = int(x.f[m[-1]]), np.array([x.X[m[-1]], x.Y[m[-1]]])
    # contact partner: another track whose box touches the striking family's box in the same lane band,
    # including frames where the two blobs MERGED (partner box interpolated across its detection gap)
    partner = None
    for x in (x for x in kins if x not in fam):
        for fa in range(int(f0 - 0.6 * fps), int(f0 + 0.5 * fps) + 1):
            bx = _box_at(x, fa)
            for y in fam:
                by = _box_at(y, fa, interp=False)
                if bx is None or by is None or abs(_y_at(x, fa) - _y_at(y, fa)) >= 2.5:
                    continue
                if iou((by[0] - 14, by[1] - 8, by[2] + 28, by[3] + 16), bx) > 0:
                    partner = x
            if partner is not None:
                break
        if partner is not None:
            break
    # stall evidence only from involved objects: striking track, contact partner, and blobs born at
    # the site right after impact (continuations after a blob merge / separated debris or victims)
    involved = fam + ([partner] if partner is not None else [])
    involved += [x for x in kins if x not in involved and f0 - 0.2 * fps <= x.f[0] <= f0 + 1.0 * fps
                 and np.hypot(x.X[0] - site[0], x.Y[0] - site[1]) < SITE_R_M]
    stall_s, confirm = _site_stall(involved, site, f0, fps, n_frames, cw)
    # peak deceleration over the observed stopping interval (frame-rate limited)
    pre_ms, post_ms = best["pre_kmh"] / 3.6, best["post_kmh"] / 3.6
    ff = np.concatenate([x.f for x in fam])
    vv = np.concatenate([x.v for x in fam])
    hi = ff[(vv >= pre_ms - 0.2 * (pre_ms - post_ms)) & (ff <= f0 + 0.2 * fps)]
    lo = ff[(vv <= post_ms + 0.2 * (pre_ms - post_ms)) & (ff >= f0)]
    dur = ((lo.min() - hi.max()) / fps) if len(hi) and len(lo) and lo.min() > hi.max() else 1.0
    dur = max(dur, 1.0 / fps)
    peak_g = (pre_ms - post_ms) / dur / G
    # rollover: blob rotation or aspect-ratio flip around/after impact
    pre_area = np.median(k.area[k.at(f0 - 1.0 * fps, f0)]) if k.at(f0 - 1.0 * fps, f0).any() else 0
    # only frames where the blob is plausibly this vehicle alone (merged blobs fake rotations)
    win = k.at(f0 - 0.2 * fps, f0 + 2.0 * fps) & (k.area > 0.6 * pre_area) & (k.area < 1.6 * pre_area)
    pre_asp = np.median(k.aspect[k.at(f0 - 1.0 * fps, f0 - 0.2 * fps)]) if k.at(
        f0 - 1.0 * fps, f0 - 0.2 * fps).any() else np.median(k.aspect)
    rot_frames = int((k.ang[win] > 20).sum())
    asp = np.abs(np.log(k.aspect[win] / pre_asp)) if win.any() else np.zeros(0)
    rollover = rot_frames >= 3 or int((asp > np.log(1.6)).sum()) >= 3
    # ejection: small new blob born near the site after impact, ends prone and separated
    ej, ej_d = False, 0.0
    ref_area = float(np.median(k.area))
    for x in kins:
        if x in fam or x is partner:
            continue
        if not (f0 <= x.f[0] <= f0 + 1.0 * fps) or np.hypot(x.X[0] - site[0], x.Y[0] - site[1]) > 8:
            continue
        if np.median(x.area) > 0.5 * ref_area or x.aspect[-1] < 1.5:
            continue
        pairs = fam + ([partner] if partner is not None else [])
        d = min(float(np.hypot(x.X[-1] - y.X[-1], x.Y[-1] - y.Y[-1])) for y in pairs)
        if d >= 2.2 and x.v[-1] < STALL_MS:
            ej, ej_d = True, max(ej_d, d)
    out.update(candidate=True, drop_kmh=best["drop_kmh"], pre_kmh=best["pre_kmh"], peak_g=float(peak_g),
               contact=partner is not None, partner=partner.tid if partner is not None else None,
               rollover=bool(rollover), ejection=ej, ejection_distance_m=round(ej_d, 2), stall_s=stall_s,
               confirm_frame=confirm, f0=f0, striking_tid=k.tid, site_m=site.tolist(),
               striking_pre_kmh=best["pre_kmh"], rot_frames=rot_frames)
    if partner is not None:  # the striking (offending) vehicle is the faster one before impact
        pv = partner.v[partner.at(f0 - 0.7 * fps, f0 - 0.1 * fps)]
        if len(pv) and np.median(pv) * 3.6 > best["pre_kmh"]:
            out["striking_tid"] = partner.tid
    stall_ok = stall_s >= CONFIRM_STALL_S and confirm is not None
    mech = partner is not None or rollover or peak_g >= 2.0
    score = (0.35 * min(1.0, best["drop_kmh"] / 40) + 0.25 * min(1.0, stall_s / 3.0)
             + 0.25 * (1.0 if partner is not None or rollover else 0.4 if peak_g >= 2.0 else 0.0)
             + 0.15 * min(1.0, peak_g / 3.0))
    out["confidence"] = round(float(score * quality), 3)
    out["is_crash"] = bool(stall_ok and mech and best["drop_kmh"] >= MIN_DROP_KMH and out["confidence"] >= 0.35)
    return out
