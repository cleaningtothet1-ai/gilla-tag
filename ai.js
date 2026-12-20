// Learning gorilla AI for Gilla Tag.
// Body: the same Gorilla Locomotion rules the player uses (hands stick to surfaces, pushing moves the body,
// letting go with speed launches you). Brain: a small linear controller over a rhythm + senses -> hand targets.
// Learning: evolution strategies. Invisible "practice copies" try brains with small random changes and the
// brain moves toward the changes that travelled furthest.
import * as THREE from 'three';

const V = () => new THREE.Vector3();
export const AP = {
  velocityHistorySize: 8, maxArmLength: 1.5, unStickDistance: 1, velocityLimit: 0.4, maxJumpSpeed: 6.5, jumpMultiplier: 1.1,
  minimumRaycastDistance: 0.05, defaultSlideFactor: 0.03, defaultPrecision: 0.995, headRadius: 0.15,
  bodyRadius: 0.15, bodyDrop: 0.49, handSpeed: 4.5
};

// ---------- collision queries (same behaviour as the player's) ----------
export function makeQueries(bvh) {
  const ray = new THREE.Ray(), cp = {}, p = V();
  function raycast(o, dir, maxDist) {
    const len = dir.length(); if (len < 1e-8) return null;
    ray.origin.copy(o); ray.direction.copy(dir).divideScalar(len);
    const h = bvh.raycastFirst(ray, THREE.DoubleSide, 0, maxDist);
    return h ? { point: h.point.clone(), normal: h.face.normal.clone(), distance: h.distance } : null;
  }
  function sphereCast(o, radius, dir, maxDist) {
    const len = dir.length(); if (len < 1e-8) return null;
    const d = dir.clone().divideScalar(len); let t = 0;
    for (let i = 0; i < 64; i++) {
      p.copy(o).addScaledVector(d, t);
      const thr = radius + (maxDist - t) + 0.02;
      const c = bvh.closestPointToPoint(p, cp, 0, thr);
      if (!c || c.distance > thr) return null;
      const dist = c.distance;
      if (i === 0 && dist < radius) return null;
      if (dist <= radius + 1e-4) {
        const nrm = p.clone().sub(c.point); if (nrm.lengthSq() < 1e-12) nrm.copy(d).negate(); else nrm.normalize();
        return { point: c.point.clone(), normal: nrm, distance: t };
      }
      t += Math.max(dist - radius, 1e-4);
      if (t > maxDist) return null;
    }
    return null;
  }
  function collisionsSphereCast(start, r, move, prec) {
    const ml = move.length();
    let info = sphereCast(start, r * prec, move, ml + r * (1 - prec));
    if (info) {
      let final = info.point.clone().addScaledVector(info.normal, r);
      const fm = final.clone().sub(start);
      const inner = sphereCast(start, r * prec * prec, fm, fm.length() + r * (1 - prec * prec));
      if (inner) { final = start.clone().add(fm.clone().normalize().multiplyScalar(Math.max(0, info.distance - r * (1 - prec * prec)))); info = inner; }
      else { const rr = raycast(start, fm, fm.length() + r * prec * prec * 0.999); if (rr) return { hit: true, final: start.clone(), info: rr }; }
      return { hit: true, final, info };
    }
    const rr = raycast(start, move, ml + r * prec * 0.999);
    if (rr) return { hit: true, final: start.clone(), info: rr };
    return { hit: false, final: V(), info: null };
  }
  function iterative(start, r, move, prec, singleHand) {
    let c = collisionsSphereCast(start, r * prec, move, prec);
    if (c.hit) {
      const first = c.final.clone();
      const slip = !singleHand ? AP.defaultSlideFactor : 0.001;
      const target = start.clone().add(move).sub(first);
      const n = c.info.normal;
      const proj = target.clone().sub(n.clone().multiplyScalar(target.dot(n))).multiplyScalar(slip);
      let c2 = collisionsSphereCast(c.final, r, proj, prec * prec);
      if (c2.hit) return { hit: true, end: c2.final };
      const from = proj.clone().add(first);
      c2 = collisionsSphereCast(from, r, start.clone().add(move).sub(from), prec * prec * prec);
      if (c2.hit) return { hit: true, end: c2.final };
      return { hit: true, end: first };
    }
    const ml = move.length();
    if (ml > 1e-8) {
      const c3 = collisionsSphereCast(start, r * prec * 0.66, move.clone().normalize().multiplyScalar(ml + r * prec * 0.34), prec * 0.66);
      if (c3.hit) return { hit: true, end: start.clone() };
    }
    return { hit: false, end: V() };
  }
  return { bvh, raycast, sphereCast, iterative };
}

// ---------- the body ----------
const DOWN = new THREE.Vector3(0, -1, 0);
export class Ape {
  constructor(Q) {
    this.Q = Q; this.pos = V(); this.vel = V(); this.yaw = 0;
    this.hands = [0, 1].map(i => ({ side: i ? 1 : -1, ctrl: V(), last: V(), was: false }));
    this.lastHead = V(); this.lastPos = V(); this.hist = []; this.hi = 0; this.avg = V();
    this.seg = new THREE.Line3(); this.box = new THREE.Box3(); this.tp = V(); this.cp = V(); this.dir = V();
  }
  fwd(out = V()) { return out.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); }
  right(out = V()) { return out.set(-Math.cos(this.yaw), 0, Math.sin(this.yaw)); }
  local(x, y, f, out = V()) { // offset from the head: x to the ape's right, y up, f forward
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    return out.set(this.pos.x - c * x + s * f, this.pos.y + y, this.pos.z + s * x + c * f);
  }
  reset(pos, yaw) {
    this.pos.copy(pos); this.vel.set(0, 0, 0); this.yaw = yaw;
    for (const h of this.hands) { this.local(h.side * 0.28, -0.5, 0.2, h.ctrl); h.last.copy(this.reach(h.ctrl)); h.was = false; }
    this.lastHead.copy(this.pos); this.lastPos.copy(this.pos);
    this.hist = Array.from({ length: AP.velocityHistorySize }, V); this.hi = 0; this.avg.set(0, 0, 0);
  }
  reach(p) { const d = p.clone().sub(this.pos); return d.length() < AP.maxArmLength ? p.clone() : this.pos.clone().add(d.normalize().multiplyScalar(AP.maxArmLength)); }
  // targets: 6 numbers, local hand targets [xL,yL,fL,xR,yR,fR]
  step(dt, targets) {
    const Q = this.Q;
    const before = this.pos.clone();
    // rigidbody: gravity, anti-tunnel, floor, body capsule
    this.vel.y -= 9.81 * dt;
    const prev = this.pos.clone();
    this.pos.addScaledVector(this.vel, dt);
    const stepv = this.pos.clone().sub(prev);
    if (stepv.lengthSq() > 1e-10) {
      const h = Q.raycast(prev, stepv, stepv.length() + AP.bodyRadius);
      if (h) { this.pos.copy(h.point).addScaledVector(stepv.normalize(), -AP.bodyRadius); const into = this.vel.dot(stepv); if (into > 0) this.vel.addScaledVector(stepv, -into); }
    }
    const fh = Q.raycast(this.pos, DOWN, AP.bodyDrop + 0.05);
    if (fh && fh.distance < AP.bodyDrop) { this.pos.y += AP.bodyDrop - fh.distance; if (this.vel.y < 0) this.vel.y = 0; const f = Math.max(0, 1 - 6 * dt); this.vel.x *= f; this.vel.z *= f; }
    const R0 = AP.bodyRadius, seg = this.seg;
    seg.start.set(this.pos.x, this.pos.y - AP.bodyDrop + R0, this.pos.z); seg.end.copy(this.pos);
    const s0 = seg.start.clone(); this.box.makeEmpty(); this.box.expandByPoint(seg.start); this.box.expandByPoint(seg.end); this.box.expandByScalar(R0);
    Q.bvh.shapecast({
      intersectsBounds: b => b.intersectsBox(this.box),
      intersectsTriangle: tri => {
        const d = tri.closestPointToSegment(seg, this.tp, this.cp);
        if (d < R0) { const depth = R0 - d; this.dir.subVectors(this.cp, this.tp); if (this.dir.lengthSq() < 1e-12) return; this.dir.normalize(); seg.start.addScaledVector(this.dir, depth); seg.end.addScaledVector(this.dir, depth); }
      }
    });
    const delta = seg.start.clone().sub(s0);
    if (delta.lengthSq() > 1e-12) {
      this.pos.add(delta); const n = delta.normalize(), into = this.vel.dot(n); if (into < 0) this.vel.addScaledVector(n, -into);
      if (n.y > 0.5) { const f = Math.max(0, 1 - 6 * dt); this.vel.x *= f; this.vel.z *= f; }
    }
    // controllers ride along with the body, then move toward their targets at human arm speed
    for (let i = 0; i < 2; i++) {
      const h = this.hands[i]; h.ctrl.add(this.pos).sub(before);
      const d = this.local(targets[i * 3], targets[i * 3 + 1], targets[i * 3 + 2]).sub(h.ctrl), m = AP.handSpeed * dt;
      if (d.length() > m) d.setLength(m); h.ctrl.add(d);
    }
    // Gorilla Locomotion (Player.cs)
    const [L, R] = this.hands;
    let lCol = false, rCol = false, move = V(); const first = [V(), V()];
    const grav = new THREE.Vector3(0, -2 * 9.8 * dt * dt, 0);
    for (let i = 0; i < 2; i++) {
      const h = this.hands[i], cur = this.reach(h.ctrl);
      const it = Q.iterative(h.last, AP.minimumRaycastDistance, cur.clone().sub(h.last).add(grav), AP.defaultPrecision, true);
      if (it.hit) { first[i].copy(h.was ? h.last.clone().sub(cur) : it.end.clone().sub(cur)); this.vel.set(0, 0, 0); if (i === 0) lCol = true; else rCol = true; }
    }
    const both = (lCol || L.was) && (rCol || R.was);
    if (both) move.addVectors(first[0], first[1]).multiplyScalar(0.5); else move.addVectors(first[0], first[1]);
    const hm = this.pos.clone().add(move).sub(this.lastHead);
    const hc = Q.iterative(this.lastHead, AP.headRadius, hm, AP.defaultPrecision, false);
    if (hc.hit) {
      move = hc.end.clone().sub(this.lastHead);
      const d = this.pos.clone().sub(this.lastHead).add(move);
      if (Q.raycast(this.lastHead, d, d.length() + AP.headRadius * AP.defaultPrecision * 0.999)) move = this.lastHead.clone().sub(this.pos);
    }
    if (move.lengthSq() > 0) this.pos.add(move);
    this.lastHead.copy(this.pos);
    for (let i = 0; i < 2; i++) {
      const h = this.hands[i], cur = this.reach(h.ctrl);
      const it = Q.iterative(h.last, AP.minimumRaycastDistance, cur.clone().sub(h.last), AP.defaultPrecision, !both);
      if (it.hit) { h.last.copy(it.end); if (i === 0) lCol = true; else rCol = true; } else h.last.copy(cur);
    }
    this.hi = (this.hi + 1) % AP.velocityHistorySize;
    const oldest = this.hist[this.hi], curV = this.pos.clone().sub(this.lastPos).divideScalar(Math.max(dt, 1e-4));
    this.avg.add(curV.clone().sub(oldest).divideScalar(AP.velocityHistorySize)); this.hist[this.hi] = curV; this.lastPos.copy(this.pos);
    if (lCol || rCol) {
      const m = this.avg.length();
      if (m > AP.velocityLimit) {
        if (m * AP.jumpMultiplier > AP.maxJumpSpeed) this.vel.copy(this.avg).normalize().multiplyScalar(AP.maxJumpSpeed);
        else this.vel.copy(this.avg).multiplyScalar(AP.jumpMultiplier);
      }
    }
    for (let i = 0; i < 2; i++) {
      const h = this.hands[i], col = i === 0 ? lCol : rCol; if (!col) continue;
      const c = this.reach(h.ctrl);
      if (c.distanceTo(h.last) > AP.unStickDistance) {
        const d = c.clone().sub(this.pos);
        if (!Q.sphereCast(this.pos, AP.minimumRaycastDistance * AP.defaultPrecision, d, d.length() - AP.minimumRaycastDistance)) { h.last.copy(c); if (i === 0) lCol = false; else rCol = false; }
      }
    }
    L.was = lCol; R.was = rCol;
  }
}

// ---------- the brain ----------
export const NIN = 14, NOUT = 6, NPARAM = NIN * NOUT + 1;
const _f = V(), _r = V(), _o = V();
export function senses(ape, phase, goalDy, out = new Float32Array(NIN), threat = 0) { // threat: 0 = no monster, up to 1 = right behind it
  const Q = ape.Q, f = ape.fwd(_f), r = ape.right(_r);
  const fl = Q.raycast(ape.pos, DOWN, 2);
  _o.set(ape.pos.x, ape.pos.y - 0.35, ape.pos.z);
  const wall = Q.raycast(_o, f, 2);
  out[0] = 1; out[1] = Math.sin(phase); out[2] = Math.cos(phase); out[3] = Math.sin(2 * phase); out[4] = Math.cos(2 * phase);
  out[5] = ape.avg.dot(f) / 5; out[6] = ape.avg.dot(r) / 5; out[7] = ape.avg.y / 5;
  out[8] = (fl ? fl.distance : 2) - 1; out[9] = wall ? 1 - wall.distance / 2 : 0;
  out[10] = ape.hands[0].was ? 1 : -1; out[11] = ape.hands[1].was ? 1 : -1; out[12] = Math.max(-1, Math.min(1, goalDy / 2)); out[13] = threat;
  return out;
}
export function act(theta, s, out = new Float32Array(NOUT)) {
  for (let o = 0; o < NOUT; o++) { let a = 0; for (let i = 0; i < NIN; i++) a += theta[o * NIN + i] * s[i]; out[o] = Math.tanh(a); }
  // map to hand targets around the shoulders, in reach of a real arm
  const t = new Float32Array(6);
  for (let i = 0; i < 2; i++) {
    const side = i ? 1 : -1;
    t[i * 3] = side * (0.3 + 0.2 * out[i * 3]);
    t[i * 3 + 1] = -0.2 + 0.7 * out[i * 3 + 1]; // from the floor up to above the head, so it can reach up walls
    t[i * 3 + 2] = 0.15 + 0.5 * out[i * 3 + 2];
  }
  return t;
}
export function freq(theta) { return 1.2 + 0.8 * Math.tanh(theta[NPARAM - 1]); } // rhythm in Hz


// ---------- looking human ----------
// How a body moves its arms, measured the same way for you (in VR) and for the AI, in the body's own frame.
// The AI's practice copies get a bonus for matching your averages and spreads, so it learns to move like you.
export const STYLE_N = 7;
export const STYLE_NAMES = ['hands out to the side', 'hand height', 'hands forward', 'hand speed', 'head height', 'hands touching', 'gap between hands'];
// typical Gorilla Tag values, used until you've moved around enough for it to learn your style
export const STYLE_DEFAULT = { mean: [0.35, -0.45, 0.35, 3.0, 0.8, 0.4, 0.75], std: [0.12, 0.2, 0.2, 1.5, 0.15, 0.45, 0.25] };
const STYLE_FLOOR = [0.05, 0.08, 0.08, 0.4, 0.05, 0.15, 0.08]; // smallest spread used when comparing
export function styleFeatures(head, yaw, hl, hr, pl, pr, dt, floorDist, cl, cr, out = new Float32Array(STYLE_N)) {
  const s = Math.sin(yaw), c = Math.cos(yaw); let ox = 0, oy = 0, of = 0;
  for (const [h, side] of [[hl, -1], [hr, 1]]) {
    const dx = h.x - head.x, dy = h.y - head.y, dz = h.z - head.z;
    ox += (-c * dx + s * dz) * side; oy += dy; of += s * dx + c * dz;
  }
  out[0] = ox / 2; out[1] = oy / 2; out[2] = of / 2;
  out[3] = Math.min(12, (hl.distanceTo(pl) + hr.distanceTo(pr)) / (2 * Math.max(dt, 1e-3)));
  out[4] = Math.min(2, floorDist); out[5] = ((cl ? 1 : 0) + (cr ? 1 : 0)) / 2; out[6] = hl.distanceTo(hr);
  return out;
}
export class StyleStats {
  constructor(j) { this.n = j?.n || 0; this.s = Float64Array.from(j?.s || new Array(STYLE_N).fill(0)); this.q = Float64Array.from(j?.q || new Array(STYLE_N).fill(0)); }
  add(f, w = 1) { this.n += w; for (let i = 0; i < STYLE_N; i++) { this.s[i] += w * f[i]; this.q[i] += w * f[i] * f[i]; } }
  keep(maxN) { if (this.n > maxN) { const k = maxN / this.n; this.n *= k; for (let i = 0; i < STYLE_N; i++) { this.s[i] *= k; this.q[i] *= k; } } }
  mean(i) { return this.s[i] / Math.max(1e-9, this.n); }
  std(i) { const m = this.mean(i); return Math.sqrt(Math.max(0, this.q[i] / Math.max(1e-9, this.n) - m * m)); }
  toJSON() { return { n: this.n, s: [...this.s], q: [...this.q] }; }
}
// how far a body's movement is from a style profile {mean, std}: 0 = the same, about 1 per spread of difference
export function styleGap(st, prof) {
  if (st.n < 10) return 6; let d = 0;
  for (let i = 0; i < STYLE_N; i++) { const sd = Math.max(prof.std[i], STYLE_FLOOR[i]); d += ((st.mean(i) - prof.mean[i]) / sd) ** 2 + 0.5 * ((st.std(i) - prof.std[i]) / sd) ** 2; }
  return Math.min(6, d / STYLE_N);
}
export const likeness = (st, prof) => Math.exp(-styleGap(st, prof) / 2); // 0..1, shown as "looks human %"

// ---------- learning (evolution strategies, antithetic pairs, rank-shaped, Adam) ----------
export class Learner {
  constructor(theta) {
    this.theta = theta ? Float32Array.from(theta) : new Float32Array(NPARAM);
    this.m = new Float32Array(NPARAM); this.v = new Float32Array(NPARAM); this.t = 0;
    this.gen = 0; this.best = 0; this.last = 0; this.history = [];
    this.pairs = 6; this.sigma = 0.15; this.lr = 0.06;
  }
  sample() { // returns the population to try this generation
    this.eps = []; const pop = [];
    for (let k = 0; k < this.pairs; k++) {
      const e = new Float32Array(NPARAM); for (let i = 0; i < NPARAM; i++) e[i] = gauss();
      this.eps.push(e);
      for (const sg of [1, -1]) { const th = new Float32Array(NPARAM); for (let i = 0; i < NPARAM; i++) th[i] = this.theta[i] + sg * this.sigma * e[i]; pop.push(th); }
    }
    return pop;
  }
  update(scores, speeds) { // scores (and travel speeds, for display) in the same order as sample()
    const n = scores.length, idx = [...scores.keys()].sort((a, b) => scores[a] - scores[b]);
    const rank = new Float32Array(n); idx.forEach((k, r) => rank[k] = r / (n - 1) - 0.5);
    const g = new Float32Array(NPARAM);
    for (let k = 0; k < this.pairs; k++) { const w = rank[2 * k] - rank[2 * k + 1]; const e = this.eps[k]; for (let i = 0; i < NPARAM; i++) g[i] += w * e[i]; }
    this.t++; const b1 = 0.9, b2 = 0.999;
    for (let i = 0; i < NPARAM; i++) {
      const gi = g[i] / (this.pairs * this.sigma);
      this.m[i] = b1 * this.m[i] + (1 - b1) * gi; this.v[i] = b2 * this.v[i] + (1 - b2) * gi * gi;
      const mh = this.m[i] / (1 - b1 ** this.t), vh = this.v[i] / (1 - b2 ** this.t);
      this.theta[i] += this.lr * mh / (Math.sqrt(vh) + 1e-8) - 0.002 * this.lr * this.theta[i];
    }
    this.gen++; const mean = scores.reduce((a, b) => a + b, 0) / n;
    this.last = mean; this.best = Math.max(this.best, ...scores); this.history.push(mean); if (this.history.length > 200) this.history.shift();
    if (speeds) { this.speed = speeds.reduce((a, b) => a + b, 0) / speeds.length; this.bestSpeed = Math.max(this.bestSpeed || 0, ...speeds); }
  }
  toJSON() { return { lessons: this.lessons || {}, theta: [...this.theta], m: [...this.m], v: [...this.v], t: this.t, gen: this.gen, best: this.best, last: this.last, speed: this.speed || 0, bestSpeed: this.bestSpeed || 0, climb: this.climb || 0, bestClimb: this.bestClimb || 0, catchRate: this.catchRate || 0, kills: this.kills || 0, human: this.human || 0 }; }
  static fromJSON(j) {
    if (j.theta.length !== NPARAM) { // brain from before the monster sense: keep what it learned, add the new input as zeros
      const old = j.theta, nin = (old.length - 1) / NOUT, th = new Float32Array(NPARAM);
      for (let o = 0; o < NOUT; o++) for (let i = 0; i < Math.min(nin, NIN); i++) th[o * NIN + i] = old[o * nin + i];
      th[NPARAM - 1] = old[old.length - 1];
      const l = new Learner(th); Object.assign(l, { gen: j.gen, best: j.best, last: j.last || 0, speed: j.speed || 0, bestSpeed: j.bestSpeed || 0, climb: j.climb || 0, bestClimb: j.bestClimb || 0, lessons: j.lessons || {} }); return l;
    }
    const l = new Learner(j.theta); l.lessons = j.lessons || {}; l.m = Float32Array.from(j.m); l.v = Float32Array.from(j.v); l.t = j.t; l.gen = j.gen; l.best = j.best; l.last = j.last || 0; l.speed = j.speed || 0; l.bestSpeed = j.bestSpeed || 0; l.climb = j.climb || 0; l.bestClimb = j.bestClimb || 0; l.catchRate = j.catchRate || 0; l.kills = j.kills || 0; l.human = j.human || 0; return l; }
}
function gauss() { let u = 0, v = 0; while (u === 0) u = Math.random(); v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }

// The starting room and its ways out: the open doorway on the south side (into the hub) and the gap over the
// barrier on the north side (drops into the tunnels).
export const START_ROOM = { x0: -21, x1: 11.5, z0: 54.3, z1: 69, y0: -1, y1: 4.5 }; // includes the barrier across the exit
export const START_EXITS = [new THREE.Vector3(4.2, 0.9, 51.5), new THREE.Vector3(-0.8, 0.9, 71)];
export const nearestExit = p => START_EXITS.reduce((a, b) => a.distanceTo(p) <= b.distanceTo(p) ? a : b);
export const inStartRoom = p => p.x > START_ROOM.x0 && p.x < START_ROOM.x1 && p.z > START_ROOM.z0 && p.z < START_ROOM.z1 && p.y > START_ROOM.y0 && p.y < START_ROOM.y1;
// direction of the closest wall within `range` (for wall-climbing practice), or null
export function nearestWallYaw(Q, pos, range = 2.5) {
  let best = null, bd = range; const o = new THREE.Vector3(pos.x, pos.y - 0.3, pos.z);
  for (let k = 0; k < 16; k++) { const y = k / 16 * Math.PI * 2; const h = Q.raycast(o, new THREE.Vector3(Math.sin(y), 0, Math.cos(y)), range); if (h && h.distance < bd && Math.abs(h.normal.y) < 0.5) { bd = h.distance; best = y; } }
  return best;
}

// One practice run: a copy starts where the real AI is, faces its goal and tries a brain for `secs` seconds.
// Score: metres travelled toward the goal, keeping the head up like a player, getting onto and up walls
// (wall touches, time on walls, height climbed), and leaving the starting room when it starts there.
// opts.chaser = {gap, speed}: a monster starts `gap` metres behind and follows the exact path the ape took
// opts.style = {mean, std, weight}: penalty of `weight` per unit of difference from that profile (a human's arm movement)
// opts.prey = {gap, speed}: (for the Grinner AI) something to catch starts `gap` metres ahead and runs away
// at `speed`; catching it ends the run with a big reward, the sooner the better.
// (so it climbs where the ape climbed). Getting caught ends the run with a penalty.
export function* practice(Q, theta, start, yaw, secs = 4, dt = 1 / 30, stats = null, opts = {}) {
  const ape = new Ape(Q); ape.reset(start, yaw);
  const f = ape.fwd(V()), s = new Float32Array(NIN); let phase = 0, up = 0, wallT = 0, touches = 0, maxY = start.y; const steps = Math.round(secs / dt);
  const wasWall = [false, false], fromRoom = inStartRoom(start), exit = nearestExit(start), d0 = start.distanceTo(exit);
  const ch = opts.chaser, trail = [], cpos = ch ? start.clone().addScaledVector(f, -ch.gap) : null; let ti = 0, caught = -1, minGap = ch ? ch.gap : 0;
  if (ch) trail.push(start.clone());
  const sty = opts.style ? new StyleStats() : null, sf = new Float32Array(STYLE_N), ph = [V(), V()], pp = V();
  const pr = opts.prey, ppos = pr ? start.clone().addScaledVector(f, pr.gap) : null; let got = -1, near = pr ? pr.gap : 0;
  for (let k = 0; k < steps; k++) {
    phase += 2 * Math.PI * freq(theta) * dt;
    let threat = 0;
    if (ch) { const g = Math.hypot(ape.pos.x - cpos.x, ape.pos.z - cpos.z); threat = Math.max(0, Math.min(1, 1 - g / 10)); }
    if (pr) { const g = Math.hypot(ape.pos.x - ppos.x, ape.pos.z - ppos.z); threat = Math.max(0, Math.min(1, 1 - g / 10)); } // for a hunter: how close the prey is
    if (sty) { ph[0].copy(ape.hands[0].last); ph[1].copy(ape.hands[1].last); pp.copy(ape.pos); }
    ape.step(dt, act(theta, senses(ape, phase, 0, s, threat)));
    if (ch) { // the chaser walks the ape's trail at its running speed
      trail.push(ape.pos.clone()); let mv = ch.speed * dt * (ti < trail.length && trail[ti].y > start.y + 0.25 ? 0.45 : 1); // climbing slows it down too
      while (mv > 0) {
        const tgt = ti < trail.length ? trail[ti] : null; if (!tgt) break;
        const dx = tgt.x - cpos.x, dz = tgt.z - cpos.z, dl = Math.hypot(dx, dz);
        if (dl <= mv) { cpos.x = tgt.x; cpos.z = tgt.z; ti++; mv -= dl; } else { cpos.x += dx / dl * mv; cpos.z += dz / dl * mv; mv = 0; }
      }
      const g = Math.hypot(ape.pos.x - cpos.x, ape.pos.z - cpos.z); minGap = Math.min(minGap, g);
      if (g < 0.9) { caught = k; break; }
    }
    if (pr) { ppos.addScaledVector(f, pr.speed * dt); const g = Math.hypot(ape.pos.x - ppos.x, ape.pos.z - ppos.z); near = Math.min(near, g); if (g < 1.0) { got = k; break; } }
    const fl = Q.raycast(ape.pos, DOWN, 2.5), floorY = fl ? fl.point.y : ape.pos.y - 2.5;
    // like a real player, keep the head up (about 0.9 m) by holding yourself up with your arms
    up += fl ? Math.min(fl.distance - AP.bodyDrop, 0.42) : 0.42;
    // a hand stuck well above the floor under the head is on a wall or a ledge
    let onWall = false;
    for (let i = 0; i < 2; i++) { const h = ape.hands[i], w = h.was && h.last.y > floorY + 0.3; if (w && !wasWall[i]) touches++; wasWall[i] = w; onWall ||= w; }
    if (onWall) wallT += dt;
    maxY = Math.max(maxY, ape.pos.y);
    if (sty && Math.hypot(ape.pos.x - pp.x, ape.pos.z - pp.z) / dt > 0.6) // style is measured while it's moving, like yours
      sty.add(styleFeatures(ape.pos, ape.yaw, ape.hands[0].last, ape.hands[1].last, ph[0], ph[1], dt, fl ? fl.distance : 2, ape.hands[0].was, ape.hands[1].was, sf));
    if (k % 6 === 5) yield;
  }
  const d = ape.pos.clone().sub(start);
  const ran = caught >= 0 ? caught + 1 : got >= 0 ? got + 1 : steps;
  let score = d.dot(f) - 0.3 * Math.abs(d.dot(ape.right(V()))) + 12 * up / ran;
  score += Math.min(touches, 6) * 0.4 + Math.min(wallT, 3) * 1.0 + Math.min(maxY - start.y, 3) * 3;
  if (fromRoom) score += 1.5 * (d0 - ape.pos.distanceTo(exit)) + (inStartRoom(ape.pos) ? 0 : 4);
  if (ape.pos.y < start.y - 2.5 && !fromRoom) score -= 2;
  if (ch) score += caught >= 0 ? -8 - 6 * (1 - caught / steps) : 0.5 * minGap;
  if (pr) score += got >= 0 ? 10 + 8 * (1 - got / steps) : 2 * (pr.gap - near) - Math.hypot(ape.pos.x - ppos.x, ape.pos.z - ppos.z) * 0.3;
  const gap = sty ? styleGap(sty, opts.style) : 0, like = sty ? Math.exp(-gap / 2) : 0; if (sty) score -= opts.style.weight * gap; // the further from human, the bigger the penalty
  if (stats) { stats.like = like; stats.caught = caught >= 0; stats.got = got >= 0; stats.speed = Math.max(0, d.dot(f)) / (ran * dt); stats.climb = Math.max(0, maxY - start.y); stats.wall = wallT; }
  return score;
}
