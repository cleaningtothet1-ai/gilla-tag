// Lowtide: the match simulation. No graphics in here, so the same code runs in
// the game, in browser training workers and in the Node trainer.
export const TICK = 1 / 30, HOLD = 4;            // AI picks an action every HOLD ticks
export const R = 64, EDGE = 74, CELL = 4, RISE = 3;
export const EYE = 1.55, TALL = 1.8, GIRTH = 0.45;
export const COST = 10, BUILD_HP = 120, MAX_BUILDS = 30;

export const WEAPONS = [
  { name: 'Pry bar',  dmg: 10, cd: 0.45, mag: 0,  reload: 0,   spread: 0,     range: 2.8, pellets: 1 },
  { name: 'Snapper',  dmg: 11, cd: 0.13, mag: 24, reload: 1.8, spread: 0.02,  range: 90,  pellets: 1 },
  { name: 'Clamshot', dmg: 10, cd: 0.9,  mag: 5,  reload: 2.3, spread: 0.07,  range: 30,  pellets: 8 },
  { name: 'Longline', dmg: 75, cd: 1.5,  mag: 3,  reload: 2.8, spread: 0.002, range: 130, pellets: 1 },
];

// [hold seconds, move seconds, new radius, damage per second while under water]
const TIDE = [[25, 15, 40, 3], [15, 12, 21, 5], [12, 10, 9, 8], [10, 10, 0, 12]];

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

const GN = 161, GO = 80; // height grid, one sample per unit

export const noAction = () => ({ mf: 0, ms: 0, dyaw: 0, dpitch: 0, fire: 0, jump: 0, heal: 0, build: 0, slot: -1, reload: 0, aim: null });

export class World {
  constructor({ seed = 1, players = 12, pace = 1, record = false } = {}) {
    this.seed = seed; this.rand = rng(seed); this.pace = pace; this.record = record;
    this.t = 0; this.tick = 0; this.version = 0; this.events = [];
    this.solids = []; this.ramps = []; this.crates = []; this.agents = [];
    this.over = false; this.winner = null;
    this.hitT = 0; this.hitObj = null; this.hitKind = 0; // result of the last ray()
    this.makeGround(); this.makeProps(); this.makeTide();
    for (let i = 0; i < players; i++) this.addAgent(i, players);
    this.alive = players;
  }

  // ---------- the seabed ----------
  makeGround() {
    const r = this.rand, w = [];
    for (let i = 0; i < 6; i++) {
      const a = r() * 6.283, f = 0.04 + r() * 0.09;
      w.push([Math.cos(a) * f, Math.sin(a) * f, r() * 6.283, 0.045 / f]);
    }
    const H = this.H = new Float32Array(GN * GN);
    for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) {
      let h = 0; const x = i - GO, z = j - GO;
      for (const [a, b, c, d] of w) h += Math.sin(a * x + b * z + c) * d;
      H[j * GN + i] = h;
    }
  }
  ground(x, z) {
    const u = clamp(x + GO, 0, GN - 1.001), v = clamp(z + GO, 0, GN - 1.001);
    const i = u | 0, j = v | 0, a = u - i, b = v - j, H = this.H, k = j * GN + i;
    return (H[k] * (1 - a) + H[k + 1] * a) * (1 - b) + (H[k + GN] * (1 - a) + H[k + GN + 1] * a) * b;
  }
  clear(x, z, d) {
    for (const s of this.solids) {
      const e = s.cyl ? s.r : Math.max(s.hx, s.hz);
      if (Math.hypot(s.x - x, s.z - z) < e + d) return false;
    }
    return true;
  }
  addBox(kind, x, z, hx, hz, y0, y1, extra) {
    const s = { kind, cyl: false, x, z, hx, hz, r: Math.hypot(hx, hz), y0, y1, hp: Infinity, ...extra };
    this.solids.push(s); return s;
  }
  addCyl(kind, x, z, r, y1h, hp) {
    const g = this.ground(x, z);
    this.solids.push({ kind, cyl: true, x, z, r, hx: r, hz: r, y0: g - 1.5, y1: g + y1h, hp, max: hp, v: this.rand() });
  }
  makeProps() {
    const r = this.rand;
    // Broken ships: a roofless hull you can walk into, with a gap at each side.
    const base = r() * 6.283;
    for (let k = 0; k < 4; k++) {
      const a = base + k * 1.571 + (r() - 0.5) * 0.7, d = k ? 26 + r() * 16 : 8;
      const x = Math.cos(a) * d, z = Math.sin(a) * d, turn = r() < 0.5, g = this.ground(x, z), wreck = k;
      const wall = (dx, dz, hx, hz, h) => turn
        ? this.addBox('hull', x + dz, z + dx, hz, hx, g - 2, g + h, { wreck })
        : this.addBox('hull', x + dx, z + dz, hx, hz, g - 2, g + h, { wreck });
      wall(-5, -3.5, 3, 0.35, 3.4); wall(4.5, -3.5, 2.5, 0.35, 2.6);
      wall(-3, 3.5, 5, 0.35, 3); wall(6.2, 3.5, 1, 0.35, 2.2);
      wall(-8, 0, 0.35, 3.8, 4.2);
      this.addCrate(x + (turn ? 0 : -5), z + (turn ? -5 : 0)); this.addCrate(x + (turn ? 1.5 : 3), z + (turn ? 3 : 1.5));
    }
    const place = (n, gap, fn) => {
      for (let i = 0, tries = 0; i < n && tries < n * 12; tries++) {
        const a = r() * 6.283, d = Math.sqrt(r()) * (R + 2), x = Math.cos(a) * d, z = Math.sin(a) * d;
        if (this.clear(x, z, gap)) { fn(x, z); i++; }
      }
    };
    place(22, 4.5, (x, z) => this.addCyl('rock', x, z, 1.5 + r() * 1.7, 1.8 + r() * 2.6, Infinity));
    place(48, 2.6, (x, z) => this.addCyl('coral', x, z, 0.55 + r() * 0.45, 3 + r() * 2.5, 100));
    place(24, 1.6, (x, z) => this.addCrate(x, z));
  }
  addCrate(x, z, loot = null) { this.crates.push({ x, z, y: this.ground(x, z), loot, open: false }); }

  // ---------- the tide ----------
  makeTide() {
    const r = this.rand;
    this.tide = { x: 0, z: 0, r: 76, nx: 0, nz: 0, nr: 76, dmg: 2, phase: -1, moving: false, left: 0 };
    this.nextPhase(r);
  }
  nextPhase() {
    const T = this.tide, r = this.rand;
    T.phase++;
    const p = TIDE[T.phase];
    T.x0 = T.x; T.z0 = T.z; T.r0 = T.r;
    if (!p) { T.nr = 0; T.left = 1e9; T.moving = false; return; }
    const a = r() * 6.283, d = Math.sqrt(r()) * Math.min(T.r - p[2], 60 - p[2]) * 0.75;
    T.nx = T.x + Math.cos(a) * d; T.nz = T.z + Math.sin(a) * d; T.nr = p[2];
    T.moving = false; T.left = p[0] * this.pace;
  }
  stepTide() {
    const T = this.tide, p = TIDE[T.phase];
    T.left -= TICK;
    if (T.moving) {
      const k = 1 - Math.max(0, T.left) / (p[1] * this.pace);
      T.x = T.x0 + (T.nx - T.x0) * k; T.z = T.z0 + (T.nz - T.z0) * k; T.r = T.r0 + (T.nr - T.r0) * k;
    }
    if (T.left <= 0) {
      if (T.moving) this.nextPhase(); else { T.moving = true; T.left = p[1] * this.pace; T.dmg = p[3]; }
    }
  }

  // ---------- fighters ----------
  addAgent(id, n) {
    const a = (id / n) * 6.283 + this.rand() * 0.4, d = 30 + this.rand() * 22;
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    this.agents.push({
      id, x, z, y: this.ground(x, z) + 20, vx: 0, vy: 0, vz: 0, yaw: Math.atan2(-x, -z), pitch: 0,
      hp: 100, plate: 0, scrap: 20, patches: 0, has: [true, false, false, false], mag: [0, 0, 0, 0],
      slot: 0, cd: 0, reload: 0, healing: 0, buildCd: 0, grounded: false, dropping: true, alive: true, place: 0,
      act: noAction(), near: [], nearV: -1, nearT: -99, rw: 0,
      seen: new Float32Array(n * 4).fill(-99), // per rival: last seen time, x, y, z
      hurtT: -99, hurtX: 0, hurtZ: 0, kills: 0, dealt: 0, built: 0, shots: 0, hits: 0, crates: 0, tideHurt: 0, stagger: id % HOLD,
    });
  }
  emit(e) { if (this.record) this.events.push(e); }

  refreshNear(a) {
    if (a.nearV === this.version && this.tick - a.nearT < HOLD) return;
    a.near.length = 0; a.nearV = this.version; a.nearT = this.tick;
    for (const s of this.solids) {
      const dx = s.x - a.x, dz = s.z - a.z, q = 11 + s.r;
      if (dx * dx + dz * dz < q * q) a.near.push(s);
    }
  }

  // Nearest thing along a ray. hitKind: 0 nothing, 1 ground, 2 solid, 3 ramp, 4 fighter
  ray(ox, oy, oz, dx, dy, dz, max, list, self, withAgents, withGround) {
    let best = max, obj = null, kind = 0;
    const ix = 1 / (dx || 1e-9), iy = 1 / (dy || 1e-9), iz = 1 / (dz || 1e-9);
    for (let i = 0; i < list.length; i++) {
      const s = list[i], px = s.x - ox, pz = s.z - oz;
      const along = px * dx + pz * dz;
      if (along < -s.r || along > best + s.r) continue;
      if (s.cyl) {
        const A = dx * dx + dz * dz, C = px * px + pz * pz - s.r * s.r;
        if (C < 0 || A < 1e-9) continue;
        const D = along * along - A * C;
        if (D < 0) continue;
        const t = (along - Math.sqrt(D)) / A;
        if (t < 0) continue;
        const y = oy + dy * t;
        if (t < best && y > s.y0 && y < s.y1) { best = t; obj = s; kind = 2; }
        else if (y >= s.y1 && dy < 0) {
          const q = (s.y1 - oy) * iy, ex = ox + dx * q - s.x, ez = oz + dz * q - s.z;
          if (q < best && ex * ex + ez * ez < s.r * s.r) { best = q; obj = s; kind = 2; }
        }
      } else {
        let a = (px - s.hx) * ix, b = (px + s.hx) * ix, lo = a < b ? a : b, hi = a < b ? b : a;
        a = (pz - s.hz) * iz; b = (pz + s.hz) * iz;
        lo = Math.max(lo, a < b ? a : b); hi = Math.min(hi, a < b ? b : a);
        if (lo > hi || hi < 0) continue;
        a = (s.y0 - oy) * iy; b = (s.y1 - oy) * iy;
        lo = Math.max(lo, a < b ? a : b); hi = Math.min(hi, a < b ? b : a);
        if (lo > hi || lo < 0 || lo >= best) continue;
        best = lo; obj = s; kind = 2;
      }
    }
    for (let i = 0; i < this.ramps.length; i++) {
      const p = this.ramps[i];
      // surface: y = y0 + RISE * (0.5 + ((x-cx)*ux + (z-cz)*uz) / CELL)
      const k = RISE / CELL, den = dy - k * (dx * p.ux + dz * p.uz);
      if (Math.abs(den) < 1e-6) continue;
      const t = (p.y0 + RISE * 0.5 + k * ((ox - p.x) * p.ux + (oz - p.z) * p.uz) - oy) / den;
      if (t > 0.05 && t < best && Math.abs(ox + dx * t - p.x) <= 2 && Math.abs(oz + dz * t - p.z) <= 2) { best = t; obj = p; kind = 3; }
    }
    if (withAgents) for (const b of this.agents) {
      if (!b.alive || b === self) continue;
      const px = b.x - ox, pz = b.z - oz, A = dx * dx + dz * dz, along = px * dx + pz * dz;
      if (along < -1 || A < 1e-9) continue;
      const D = along * along - A * (px * px + pz * pz - GIRTH * GIRTH * 1.2);
      if (D < 0) continue;
      const t = Math.max(0, (along - Math.sqrt(D)) / A), y = oy + dy * t;
      if (t < best && y > b.y && y < b.y + TALL) { best = t; obj = b; kind = 4; }
    }
    if (withGround) {
      const step = 1.5;
      for (let t = step; t < best + step; t += step) {
        const q = t < best ? t : best;
        if (oy + dy * q < this.ground(ox + dx * q, oz + dz * q) - 0.03) {
          let lo = t - step, hi = q;
          for (let i = 0; i < 5; i++) { const m = (lo + hi) / 2; if (oy + dy * m < this.ground(ox + dx * m, oz + dz * m)) hi = m; else lo = m; }
          if (hi < best || kind === 0) { best = hi; obj = null; kind = 1; }
          break;
        }
      }
    }
    this.hitT = best; this.hitObj = obj; this.hitKind = kind;
    return best;
  }
  sees(a, b) {
    const dx = b.x - a.x, dy = b.y + 1.2 - a.y - EYE, dz = b.z - a.z, d = Math.hypot(dx, dy, dz) || 1;
    this.ray(a.x, a.y + EYE, a.z, dx / d, dy / d, dz / d, d - 0.3, this.solids, a, false, true);
    return this.hitKind === 0;
  }

  // ---------- one tick ----------
  step() {
    if (this.over) return;
    this.t += TICK; this.tick++;
    this.stepTide();
    for (const a of this.agents) if (a.alive) this.stepAgent(a);
    if (this.alive <= 1) {
      this.over = true;
      const w = this.agents.find(a => a.alive) || this.agents.find(a => a.place === 1);
      if (w) { w.place = 1; w.rw += 3; this.winner = w; }
    }
  }

  stepAgent(a) {
    const c = a.act, T = this.tide;
    a.yaw -= c.dyaw; a.pitch = clamp(a.pitch + c.dpitch, -1.3, 1.3);
    if (a.yaw > Math.PI) a.yaw -= 6.283185307; else if (a.yaw < -Math.PI) a.yaw += 6.283185307;
    a.cd -= TICK; a.buildCd -= TICK;
    const sn = Math.sin(a.yaw), cs = Math.cos(a.yaw);

    // healing
    if (a.healing > 0) {
      a.healing -= TICK;
      if (a.healing <= 0) {
        const g = Math.min(50, 100 - a.hp); a.hp += g; a.patches--; a.rw += g * 0.006;
        this.emit({ k: 'heal', a });
      }
    } else if (c.heal && a.patches > 0 && a.hp < 95) { a.healing = 1.5; }

    // weapon choice and reload
    if (c.slot >= 0 && c.slot !== a.slot && a.has[c.slot] && a.healing <= 0) { a.slot = c.slot; a.reload = 0; a.cd = Math.max(a.cd, 0.3); }
    const w = WEAPONS[a.slot];
    if (a.reload > 0) { a.reload -= TICK; if (a.reload <= 0) { a.reload = 0; a.mag[a.slot] = w.mag; } }
    else if (w.mag && (a.mag[a.slot] <= 0 || (c.reload && a.mag[a.slot] < w.mag))) a.reload = w.reload;

    // movement
    let mf = clamp(c.mf, -1, 1), ms = clamp(c.ms, -1, 1);
    const m = Math.hypot(mf, ms); if (m > 1) { mf /= m; ms /= m; }
    let sp = a.healing > 0 ? 3 : 7; if (a.dropping) sp = 10;
    if (mf < 0) mf *= 0.75;
    const wx = (sn * mf - cs * ms) * sp, wz = (cs * mf + sn * ms) * sp, k = a.grounded ? 0.35 : 0.12;
    a.vx += (wx - a.vx) * k; a.vz += (wz - a.vz) * k;
    if (c.jump && a.grounded) { a.vy = 8; a.grounded = false; }
    a.vy -= 22 * TICK; if (a.dropping && a.vy < -7) a.vy = -7;
    a.x += a.vx * TICK; a.z += a.vz * TICK; a.y += a.vy * TICK;
    this.collide(a);

    // building
    if (c.build && a.buildCd <= 0 && a.scrap >= COST && !a.dropping) this.build(a, c.build, sn, cs);
    // attacking
    if (c.fire && a.cd <= 0 && a.reload <= 0 && a.healing <= 0 && !a.dropping) this.fire(a, w);

    // crates
    for (const q of this.crates) if (!q.open) {
      const dx = q.x - a.x, dz = q.z - a.z;
      if (dx * dx + dz * dz < 2.6 && Math.abs(q.y - a.y) < 2) this.loot(a, q);
    }
    // tide
    if (Math.hypot(a.x - T.x, a.z - T.z) > T.r) {
      const d = T.dmg * TICK; a.tideHurt += d; a.rw -= d * 0.012; a.hp -= d;
      if (a.hp <= 0) this.down(a, null);
    }
  }

  collide(a) {
    this.refreshNear(a);
    const d0 = Math.hypot(a.x, a.z); if (d0 > EDGE) { a.x *= EDGE / d0; a.z *= EDGE / d0; }
    let floor = this.ground(a.x, a.z);
    for (const s of a.near) {
      if (s.gone) continue;
      const dx = a.x - s.x, dz = a.z - s.z;
      if (Math.abs(dx) > s.hx + GIRTH || Math.abs(dz) > s.hz + GIRTH) continue;
      if (a.y >= s.y1 - 0.5) { // standing on it
        if (s.cyl ? dx * dx + dz * dz < s.r * s.r : true) floor = Math.max(floor, s.y1);
        continue;
      }
      if (a.y + TALL < s.y0) continue;
      if (s.cyl) {
        const d = Math.hypot(dx, dz) || 0.01, q = s.r + GIRTH;
        if (d < q) { a.x = s.x + dx / d * q; a.z = s.z + dz / d * q; }
      } else {
        const px = s.hx + GIRTH - Math.abs(dx), pz = s.hz + GIRTH - Math.abs(dz);
        if (px < pz) { a.x += (dx < 0 ? -1 : 1) * px; a.vx = 0; } else { a.z += (dz < 0 ? -1 : 1) * pz; a.vz = 0; }
      }
    }
    for (const p of this.ramps) {
      const dx = a.x - p.x, dz = a.z - p.z;
      if (Math.abs(dx) > 2.05 || Math.abs(dz) > 2.05) continue;
      const y = p.y0 + RISE * clamp(0.5 + (dx * p.ux + dz * p.uz) / CELL, 0, 1);
      if (a.y >= y - 0.7) floor = Math.max(floor, y);
    }
    if (a.y <= floor || (a.grounded && a.vy <= 0 && a.y - floor < 0.35)) {
      a.y = floor; a.vy = 0; a.grounded = true;
      if (a.dropping) { a.dropping = false; this.emit({ k: 'land', a }); }
    } else a.grounded = false;
  }

  // Where a piece would go. Also used to draw the preview.
  plan(a, type) {
    const sn = Math.sin(a.yaw), cs = Math.cos(a.yaw), alongX = Math.abs(sn) > Math.abs(cs), s = (alongX ? sn : cs) > 0 ? 1 : -1;
    const mid = v => Math.floor(v / CELL) * CELL + 2;
    let y0 = Math.round(a.y * 4) / 4;
    if (type === 1) {
      const e = v => (s > 0 ? Math.ceil((v + 0.9) / CELL) : Math.floor((v - 0.9) / CELL)) * CELL;
      return alongX ? { type, x: e(a.x), z: mid(a.z), hx: 0.15, hz: 2, y0 } : { type, x: mid(a.x), z: e(a.z), hx: 2, hz: 0.15, y0 };
    }
    const x = mid(a.x + (alongX ? s * 2.2 : 0)), z = mid(a.z + (alongX ? 0 : s * 2.2)), ux = alongX ? s : 0, uz = alongX ? 0 : s;
    for (const p of this.ramps) if (p.ux === ux && p.uz === uz && p.x === x - ux * CELL && p.z === z - uz * CELL && Math.abs(p.y0 + RISE - a.y) < 1.8) y0 = p.y0 + RISE;
    return { type, x, z, ux, uz, y0 };
  }
  build(a, type) {
    const p = this.plan(a, type);
    if (type === 1) {
      for (const s of this.solids) if (s.kind === 'wall' && s.x === p.x && s.z === p.z && Math.abs(s.y0 + 0.6 - p.y0) < 2) return;
      const s = this.addBox('wall', p.x, p.z, p.hx, p.hz, p.y0 - 0.6, p.y0 + RISE, { hp: BUILD_HP, owner: a, born: this.t });
      this.emit({ k: 'build', s });
    } else {
      for (const q of this.ramps) if (q.x === p.x && q.z === p.z && Math.abs(q.y0 - p.y0) < 2) return;
      const s = { kind: 'ramp', x: p.x, z: p.z, ux: p.ux, uz: p.uz, y0: p.y0, hp: BUILD_HP, owner: a, born: this.t };
      this.ramps.push(s); this.emit({ k: 'build', s });
    }
    a.scrap -= COST; a.buildCd = 0.3; a.built++; this.version++;
    let n = 0, old = null;
    for (const l of [this.solids, this.ramps]) for (const s of l) if (s.owner === a) { n++; if (!old || s.born < old.born) old = s; }
    if (n > MAX_BUILDS) this.remove(old);
  }
  remove(s) {
    const l = s.kind === 'ramp' ? this.ramps : this.solids, i = l.indexOf(s);
    if (i >= 0) l.splice(i, 1);
    s.gone = true; this.version++; this.emit({ k: 'break', s });
  }

  fire(a, w) {
    a.cd = w.cd; if (w.mag) { a.mag[a.slot]--; a.shots++; }
    let yaw = a.yaw, pitch = a.pitch;
    if (a.act.aim) { yaw = a.act.aim[0]; pitch = a.act.aim[1]; }
    const oy = a.y + EYE, r = this.rand; let hitAny = false;
    for (let i = 0; i < w.pellets; i++) {
      const y = yaw + (r() + r() - 1) * w.spread, p = pitch + (r() + r() - 1) * w.spread, c = Math.cos(p);
      const dx = Math.sin(y) * c, dy = Math.sin(p), dz = Math.cos(y) * c;
      const t = this.ray(a.x, oy, a.z, dx, dy, dz, w.range, this.solids, a, true, true), o = this.hitObj, kind = this.hitKind;
      this.emit({ k: 'shot', a, slot: a.slot, x: a.x + dx * t, y: oy + dy * t, z: a.z + dz * t, kind, first: i === 0 });
      if (kind === 4) { hitAny = true; this.hurt(o, a, w.dmg); }
      else if (kind === 2 && o.kind === 'coral') {
        if (a.slot === 0) {
          const got = Math.min(150 - a.scrap, 10); a.scrap += got; if (got > 0) a.rw += a.scrap < 80 ? 0.03 : 0.005;
          o.hp -= 25; this.emit({ k: 'harvest', a, s: o });
          if (o.hp <= 0) this.remove(o);
        }
      } else if ((kind === 2 && o.kind === 'wall') || kind === 3) {
        const d = a.slot === 0 ? 40 : w.dmg;
        o.hp -= d;
        if (o.owner !== a && o.owner.alive) o.owner.rw += d * 0.003; // cover that soaked up a shot
        if (o.hp <= 0) this.remove(o);
      }
    }
    if (hitAny && w.mag) a.hits++;
    if (w.mag) this.aimPractice(a, w);
  }
  // Training only: a gunshot that nearly lands earns a little, a wild one costs a little.
  aimPractice(a, w) {
    let best = 9;
    for (const b of this.agents) {
      const k = b.id * 4; if (!b.alive || b === a || this.t - a.seen[k] > 0.3) continue;
      const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz); if (d > w.range) continue;
      let e = Math.atan2(dx, dz) - a.yaw; e = Math.atan2(Math.sin(e), Math.cos(e));
      best = Math.min(best, Math.hypot(e, Math.atan2(b.y + 1 - a.y - EYE, d) - a.pitch));
    }
    a.rw += w.cd * (best < 0.3 ? 0.08 * (1 - best / 0.3) ** 2 : -0.015);
  }
  hurt(b, by, d) {
    if (!b.alive) return;
    const real = Math.min(d, b.hp + b.plate);
    by.dealt += real; by.rw += real * 0.012; b.rw -= real * 0.005;
    b.hurtT = this.t; b.hurtX = by.x; b.hurtZ = by.z; if (b.healing > 0) b.healing = 1.5;
    const p = Math.min(b.plate, d); b.plate -= p; b.hp -= d - p;
    this.emit({ k: 'hurt', a: b, by, d: real });
    if (b.hp <= 0) this.down(b, by);
  }
  down(b, by) {
    b.alive = false; b.hp = 0; b.place = this.alive--; b.rw -= 1;
    b.rw += 0.8 * (1 - b.place / this.agents.length); // lasting longer is worth something
    if (by) { by.kills++; by.rw += 1; }
    this.addCrate(b.x, b.z, { has: b.has.slice(), patches: Math.max(1, b.patches), scrap: Math.min(60, 20 + b.scrap), plate: 25 });
    this.emit({ k: 'down', a: b, by });
  }
  loot(a, q) {
    q.open = true; a.crates++;
    const r = this.rand; let L = q.loot;
    if (!L) {
      L = { has: [], patches: r() < 0.45 ? 1 : 0, scrap: 20, plate: r() < 0.4 ? 25 : 0 };
      const miss = [1, 1, 2, 2, 3].filter(i => !a.has[i]);
      if (miss.length) L.has[miss[(r() * miss.length) | 0]] = true;
    }
    let got = -1; const armed = a.has[1] || a.has[2] || a.has[3];
    for (let i = 1; i < 4; i++) if (L.has[i] && !a.has[i]) { a.has[i] = true; a.mag[i] = WEAPONS[i].mag; got = i; }
    a.patches = Math.min(4, a.patches + L.patches); a.scrap = Math.min(150, a.scrap + L.scrap); a.plate = Math.min(50, a.plate + L.plate);
    a.rw += got > 0 ? (armed ? 0.25 : 0.7) : 0.12;
    this.emit({ k: 'loot', a, q, got, L });
  }
}

// ---------- what a bot can sense ----------
export const OBS = 71;
const FEEL = [-1.6, -0.9, -0.4, 0, 0.4, 0.9, 1.6];
export function observe(w, a, o) {
  let n = 0; const sn = Math.sin(a.yaw), cs = Math.cos(a.yaw), T = w.tide;
  o[n++] = a.hp / 100; o[n++] = a.plate / 50; o[n++] = Math.min(1, a.scrap / 100); o[n++] = a.patches / 4;
  for (let i = 0; i < 4; i++) o[n++] = a.slot === i ? 1 : 0;
  for (let i = 1; i < 4; i++) o[n++] = a.has[i] ? 1 : 0;
  const wp = WEAPONS[a.slot];
  o[n++] = wp.mag ? a.mag[a.slot] / wp.mag : 1; o[n++] = a.reload > 0 ? 1 : 0; o[n++] = clamp(a.cd, 0, 1);
  o[n++] = a.healing > 0 ? 1 : 0; o[n++] = a.grounded ? 1 : 0; o[n++] = a.pitch;
  o[n++] = (a.vx * sn + a.vz * cs) / 7; o[n++] = (-a.vx * cs + a.vz * sn) / 7;
  // direction helper: forward part, rightward part, closeness
  const dir = (x, z, far) => {
    const dx = x - a.x, dz = z - a.z, d = Math.hypot(dx, dz) || 0.01;
    o[n++] = (dx * sn + dz * cs) / d; o[n++] = (-dx * cs + dz * sn) / d; o[n++] = Math.min(1, d / far);
    return d;
  };
  // rivals: line of sight, and either in front of the bot or close enough to hear
  let b1 = null, b2 = null, d1 = 1e9, d2 = 1e9, seenN = 0;
  for (const b of w.agents) {
    if (b === a || !b.alive) continue;
    const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
    if (d > 80 || (d > 14 && dx * sn + dz * cs < d * 0.35) || !w.sees(a, b)) continue;
    seenN++; const k = b.id * 4; a.seen[k] = w.t; a.seen[k + 1] = b.x; a.seen[k + 2] = b.y; a.seen[k + 3] = b.z;
    if (d < d1) { b2 = b1; d2 = d1; b1 = b; d1 = d; } else if (d < d2) { b2 = b; d2 = d; }
  }
  const rival = (b, x, y, z, vis) => {
    o[n++] = 1; o[n++] = vis; const d = dir(x, z, 60);
    const err = Math.atan2(-(x - a.x) * cs + (z - a.z) * sn, (x - a.x) * sn + (z - a.z) * cs);
    const up = Math.atan2(y + 1 - a.y - EYE, d) - a.pitch;
    o[n++] = clamp(err * 3, -1, 1); o[n++] = clamp(err * 15, -1, 1); o[n++] = clamp(up * 3, -1, 1); o[n++] = clamp(up * 15, -1, 1);
    o[n++] = Math.min(1, 4 / (d + 1)); // very near
    if (vis) {
      o[n++] = (b.hp + b.plate) / 100;
      o[n++] = (-(x - a.x) * Math.sin(b.yaw) - (z - a.z) * Math.cos(b.yaw)) / (d || 1); // is it facing me?
      o[n++] = ((b.vz * sn - b.vx * cs)) / 7;
    } else { n += 3; }
  };
  const E = 13; o.fill(0, n);
  let at = n;
  if (b1) rival(b1, b1.x, b1.y, b1.z, 1);
  else { // remember where the last one was
    let k = -1, bt = w.t - 5;
    for (const b of w.agents) if (b.alive && b !== a && a.seen[b.id * 4] > bt) { bt = a.seen[b.id * 4]; k = b.id * 4; }
    if (k >= 0) rival(null, a.seen[k + 1], a.seen[k + 2], a.seen[k + 3], 0);
  }
  n = at + E; at = n;
  if (b2) rival(b2, b2.x, b2.y, b2.z, 1);
  n = at + E;
  o[n++] = Math.min(1, seenN / 4); o[n++] = w.alive / 12;
  // where the last hit came from
  const h = Math.max(0, 1 - (w.t - a.hurtT) / 3);
  if (h > 0) { dir(a.hurtX, a.hurtZ, 60); o[n - 1] = h; } else n += 3;
  // nearest crate
  let q = null, dq = 1e9;
  for (const c of w.crates) if (!c.open) { const d = (c.x - a.x) ** 2 + (c.z - a.z) ** 2 + (Math.hypot(c.x - T.x, c.z - T.z) > T.r ? 900 : 0); if (d < dq) { dq = d; q = c; } }
  if (q) { o[n++] = 1; dir(q.x, q.z, 40); } else n += 4;
  // nearest coral
  w.refreshNear(a);
  q = null; dq = 1e9;
  for (const s of a.near) if (s.kind === 'coral' && !s.gone) { const d = (s.x - a.x) ** 2 + (s.z - a.z) ** 2; if (d < dq) { dq = d; q = s; } }
  if (q) { o[n++] = 1; dir(q.x, q.z, 12); } else n += 4;
  // the tide
  dir(T.nx, T.nz, 60);
  o[n++] = clamp((T.r - Math.hypot(a.x - T.x, a.z - T.z)) / 20, -1, 1);
  o[n++] = clamp((T.nr - Math.hypot(a.x - T.nx, a.z - T.nz)) / 20, -1, 1);
  o[n++] = T.moving ? 1 : 0;
  // feelers for walls and rocks
  const oy = a.y + 0.9;
  for (const f of FEEL) {
    const y = a.yaw - f;
    o[n++] = w.ray(a.x, oy, a.z, Math.sin(y), 0, Math.cos(y), 9, a.near, a, false, false) / 9;
  }
  return n;
}

// ---------- hand-written opponent, only used to measure the learned one ----------
export function scripted(w, a, r = Math.random) {
  const c = noAction(), T = w.tide; let foe = null, d = 1e9;
  for (const b of w.agents) if (b !== a && b.alive) { const q = Math.hypot(b.x - a.x, b.z - a.z); if (q < d && q < 60 && w.sees(a, b)) { d = q; foe = b; } }
  const turn = (x, z) => { let e = a.yaw - Math.atan2(x - a.x, z - a.z); while (e > Math.PI) e -= 6.2832; while (e < -Math.PI) e += 6.2832; return e; };
  const armed = a.has[1] || a.has[2] || a.has[3], out = Math.hypot(a.x - T.nx, a.z - T.nz) > T.nr * 0.9;
  if (a.hp < 50 && a.patches && !foe) c.heal = 1;
  if (foe && armed) {
    const e = turn(foe.x, foe.z) + (r() - 0.5) * 0.08; c.dyaw = clamp(e, -0.6, 0.6) / HOLD;
    c.dpitch = clamp(Math.atan2(foe.y + 1 - a.y - EYE, d) - a.pitch, -0.3, 0.3) / HOLD;
    c.slot = d < 12 && a.has[2] ? 2 : a.has[1] ? 1 : a.has[3] ? 3 : 2;
    c.fire = Math.abs(e) < 0.15 ? 1 : 0; c.ms = Math.sin(w.t * 2 + a.id) > 0 ? 1 : -1; c.mf = d > 18 || out ? 0.6 : 0;
    return c;
  }
  let tx = T.nx, tz = T.nz;
  if (!out || !armed) { let b = 1e9; for (const q of w.crates) if (!q.open && Math.hypot(q.x - T.x, q.z - T.z) < T.r) { const s = Math.hypot(q.x - a.x, q.z - a.z); if (s < b) { b = s; tx = q.x; tz = q.z; } } }
  c.dyaw = clamp(turn(tx, tz), -0.6, 0.6) / HOLD; c.dpitch = -a.pitch / HOLD; c.mf = 1;
  if (a.grounded && Math.hypot(a.vx, a.vz) < 2) { c.jump = 1; c.ms = a.id % 2 ? 1 : -1; }
  return c;
}
