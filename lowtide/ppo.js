// How the bots learn: proximal policy optimisation (PPO) with self-play.
import { World, observe, scripted, noAction, OBS, HOLD, rng } from './sim.js';
import { Net, Adam } from './net.js';

// Outputs: 4 continuous (forward, strafe, turn, tilt), 3 yes/no (fire, jump, heal),
// one 3-way (build nothing, wall, ramp) and one 4-way (which weapon).
export const NOUT = 14, HID = 64, VHID = 64;
export const newPolicy = rand => { const n = new Net(OBS, HID, NOUT, 4, rand); if (rand) { for (let i = 0; i < 4; i++) n.p[n.ex + i] = i < 2 ? -0.7 : -1.6; n.p[n.b3 + 7] = 2; } return n; };
export const newValue = rand => new Net(OBS, VHID, 1, 0, rand);
const sig = x => 1 / (1 + Math.exp(-x)), cl = v => (v < -1 ? -1 : v > 1 ? 1 : v);
const lsig = x => -Math.log1p(Math.exp(-x)); // log of sigmoid
const ACT = 9; // 4 numbers, 3 bits, 2 picks
const curve = a => 0.35 * a + 0.65 * a * Math.abs(a);

function soft(y, o, n, mask, out) {
  let m = -1e9, s = 0;
  for (let i = 0; i < n; i++) if (!mask || mask[i]) m = Math.max(m, y[o + i]);
  for (let i = 0; i < n; i++) { out[i] = !mask || mask[i] ? Math.exp(y[o + i] - m) : 0; s += out[i]; }
  for (let i = 0; i < n; i++) out[i] /= s;
}
const P3 = new Float32Array(3), P4 = new Float32Array(4);
const draw = (p, r) => { let u = r(); for (let i = 0; i < p.length; i++) { u -= p[i]; if (u <= 0 && p[i] > 0) return i; } let b = 0; for (let i = 1; i < p.length; i++) if (p[i] > p[b]) b = i; return b; };

export const slotMask = (obs, o) => [1, obs[o + 8], obs[o + 9], obs[o + 10]];

// Pick an action. Returns its log-probability. noise 0 = steady hands, 1 = as in training
export function choose(net, obs, act, r, noise = 1, out = null, oo = 0) {
  const y = net.forward(obs), p = net.p, ex = net.ex; let lp = 0;
  const g = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.283 * r());
  const v = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  for (let i = 0; i < 4; i++) { const e = g() * noise, s = Math.exp(p[ex + i]); v[i] = y[i] + e * s; lp += -0.5 * e * e - p[ex + i]; }
  for (let i = 4; i < 7; i++) { v[i] = r() < sig(y[i]) ? 1 : 0; lp += lsig(v[i] ? y[i] : -y[i]); }
  soft(y, 7, 3, null, P3); v[7] = draw(P3, r); lp += Math.log(P3[v[7]] + 1e-9);
  soft(y, 10, 4, slotMask(obs, 0), P4); v[8] = draw(P4, r); lp += Math.log(P4[v[8]] + 1e-9);
  if (out) for (let i = 0; i < ACT; i++) out[oo + i] = v[i];
  act.mf = cl(v[0] * 1.5); act.ms = cl(v[1] * 1.5); act.dyaw = curve(cl(v[2])) * 0.9 / HOLD; act.dpitch = curve(cl(v[3])) * 0.45 / HOLD;
  act.fire = v[4]; act.jump = v[5]; act.heal = v[6]; act.build = v[7]; act.slot = v[8];
  return lp;
}

export class Learner {
  constructor(seed) {
    this.r = rng(seed); this.pi = newPolicy(this.r); this.vf = newValue(this.r);
    this.ap = new Adam(this.pi.size); this.av = new Adam(this.vf.size); this.old = newPolicy(null);
  }
  // Play whole matches and remember every decision made by the current brain.
  collect(matches, pool) {
    const ep = [], S = { reward: 0, len: 0, kills: 0, dealt: 0, crates: 0, built: 0, shots: 0, hits: 0, tide: 0, n: 0, time: 0, m: matches };
    for (let m = 0; m < matches; m++) {
      const w = new World({ seed: (this.r() * 4e9) >>> 0, players: 6 + ((this.r() * 7) | 0), pace: 0.8 + this.r() * 0.7 });
      // a third of matches include hand-written rivals, a third include older brains
      const mix = this.r(), hard = pool.length > 1 && mix < 0.35, useOld = !hard && pool.length && mix < 0.7; if (useOld) this.old.p.set(pool[(this.r() * pool.length) | 0]);
      const tr = w.agents.map((a, i) => (hard && i % 2 === 0 ? 'scripted' : useOld && i % 3 === 0 ? null : { o: [], a: [], lp: [], r: [], v: [] }));
      const obs = new Float32Array(OBS), buf = new Float32Array(ACT);
      while (!w.over) {
        for (const a of w.agents) if (a.alive && (w.tick + a.stagger) % HOLD === 0) {
          const e = tr[a.id]; if (e === 'scripted') { a.act = scripted(w, a, this.r); continue; }
          observe(w, a, obs);
          if (!e) { choose(this.old, obs, a.act, this.r); continue; }
          if (e.o.length) e.r.push(a.rw); a.rw = 0;
          const lp = choose(this.pi, obs, a.act, this.r, 1, buf);
          e.o.push(obs.slice()); e.a.push(buf.slice()); e.lp.push(lp); e.v.push(this.vf.forward(obs)[0]);
        }
        w.step();
      }
      S.time += w.t;
      for (const a of w.agents) { const e = tr[a.id]; if (!e || e === 'scripted' || !e.o.length) continue; e.r.push(a.rw); ep.push(e);
        S.n++; S.len += e.o.length; for (const x of e.r) S.reward += x; S.kills += a.kills; S.dealt += a.dealt; S.crates += a.crates; S.built += a.built; S.shots += a.shots; S.hits += a.hits; S.tide += a.tideHurt; }
    }
    // advantages (GAE)
    const N = S.len, D = { N, o: new Float32Array(N * OBS), a: new Float32Array(N * ACT), lp: new Float32Array(N), adv: new Float32Array(N), ret: new Float32Array(N) };
    let k = 0; const G = 0.993, L = 0.95;
    for (const e of ep) {
      let g = 0; const n = e.o.length;
      for (let i = n - 1; i >= 0; i--) { const nv = i + 1 < n ? e.v[i + 1] : 0; g = e.r[i] + G * nv - e.v[i] + G * L * g; D.adv[k + i] = g; D.ret[k + i] = g + e.v[i]; }
      for (let i = 0; i < n; i++) { D.o.set(e.o[i], (k + i) * OBS); D.a.set(e.a[i], (k + i) * ACT); D.lp[k + i] = e.lp[i]; }
      k += n;
    }
    let mu = 0, sd = 0; for (const x of D.adv) mu += x; mu /= N; for (const x of D.adv) sd += (x - mu) ** 2; sd = Math.sqrt(sd / N) + 1e-6;
    for (let i = 0; i < N; i++) D.adv[i] = (D.adv[i] - mu) / sd;
    return { D, S };
  }
  update(D, { epochs = 2, batch = 512, lr = 3e-4, ent = 0.004, clip = 0.2 } = {}) {
    const { pi, vf } = this, idx = new Uint32Array(D.N).map((_, i) => i), gp = new Float32Array(pi.size), gv = new Float32Array(vf.size), dy = new Float32Array(NOUT), dv = new Float32Array(1);
    let kl = 0, n = 0;
    for (let ep = 0; ep < epochs; ep++) {
      for (let i = D.N - 1; i > 0; i--) { const j = (this.r() * (i + 1)) | 0, t = idx[i]; idx[i] = idx[j]; idx[j] = t; }
      for (let s = 0; s + batch <= D.N || s === 0; s += batch) {
        const e = Math.min(D.N, s + batch), inv = 1 / (e - s); gp.fill(0); gv.fill(0);
        for (let q = s; q < e; q++) {
          const i = idx[q], o = i * OBS, a = i * ACT, y = pi.forward(D.o, o), p = pi.p; let lp = 0;
          for (let j = 0; j < 4; j++) { const z = (D.a[a + j] - y[j]) * Math.exp(-p[pi.ex + j]); lp += -0.5 * z * z - p[pi.ex + j]; }
          for (let j = 4; j < 7; j++) lp += lsig(D.a[a + j] ? y[j] : -y[j]);
          soft(y, 7, 3, null, P3); soft(y, 10, 4, slotMask(D.o, o), P4);
          lp += Math.log(P3[D.a[a + 7]] + 1e-9) + Math.log(P4[D.a[a + 8]] + 1e-9);
          const dl = lp - D.lp[i], ratio = Math.exp(Math.min(dl, 10)), A = D.adv[i]; kl += -dl; n++;
          const c = (A > 0 ? ratio > 1 + clip : ratio < 1 - clip) ? 0 : -A * ratio * inv, en = ent * inv; // d loss / d logprob
          for (let j = 0; j < 4; j++) {
            const is = Math.exp(-p[pi.ex + j]), z = (D.a[a + j] - y[j]) * is;
            dy[j] = c * z * is + (Math.abs(y[j]) > 1.2 ? 0.02 * inv * Math.sign(y[j]) : 0); gp[pi.ex + j] += c * (z * z - 1);
          }
          for (let j = 4; j < 7; j++) { const s1 = sig(y[j]); dy[j] = c * (D.a[a + j] - s1) + en * y[j] * s1 * (1 - s1); }
          let H = 0; for (let j = 0; j < 3; j++) H -= P3[j] * Math.log(P3[j] + 1e-9);
          for (let j = 0; j < 3; j++) dy[7 + j] = c * ((j === D.a[a + 7] ? 1 : 0) - P3[j]) + en * P3[j] * (Math.log(P3[j] + 1e-9) + H);
          H = 0; for (let j = 0; j < 4; j++) H -= P4[j] * Math.log(P4[j] + 1e-9);
          for (let j = 0; j < 4; j++) dy[10 + j] = c * ((j === D.a[a + 8] ? 1 : 0) - P4[j]) + en * P4[j] * (Math.log(P4[j] + 1e-9) + H);
          pi.backward(D.o, o, dy, gp);
          dv[0] = (vf.forward(D.o, o)[0] - D.ret[i]) * inv; vf.backward(D.o, o, dv, gv);
        }
        this.ap.step(pi.p, gp, lr, 0.5); this.av.step(vf.p, gv, lr * 2, 1);
        for (let j = 0; j < 4; j++) pi.p[pi.ex + j] = Math.max(-3.2, Math.min(0, pi.p[pi.ex + j]));
        if (e === D.N) break;
      }
      if (kl / n > 0.04) break;
    }
    return kl / n;
  }
}

// One learning round inside a worker: load shared weights, play, learn, send back.
export function round(L, msg) {
  L.pi.p.set(msg.pi); L.vf.p.set(msg.vf);
  const { D, S } = L.collect(msg.matches, msg.pool);
  S.kl = L.update(D, msg.opt);
  return { pi: L.pi.p.slice(), vf: L.vf.p.slice(), S };
}
export function average(list, out) { out.fill(0); for (const p of list) for (let i = 0; i < out.length; i++) out[i] += p[i] / list.length; }
export function total(list) { const S = {}; for (const s of list) for (const k in s) S[k] = (S[k] || 0) + s[k]; S.kl /= list.length; return S; }

// Mixed match for measuring: brains[i] is a policy Net, 'scripted', or null (stands still)
export function duel(seed, brains, noise = 0.3) {
  const w = new World({ seed, players: brains.length }), r = rng(seed ^ 77), obs = new Float32Array(OBS);
  while (!w.over) {
    for (const a of w.agents) if (a.alive && (w.tick + a.stagger) % HOLD === 0) {
      const b = brains[a.id];
      if (b === 'scripted') a.act = scripted(w, a, r); else if (b) { observe(w, a, obs); choose(b, obs, a.act, r, noise); }
    }
    w.step();
  }
  return w;
}
