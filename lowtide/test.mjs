import assert from 'node:assert/strict';
import { World, observe, scripted, OBS, HOLD, noAction, rng } from './sim.js';
import { newPolicy, newValue, choose, duel, Learner } from './ppo.js';

{ // the observation fills exactly the declared size and stays finite; matches always end
  let filled = 0;
  for (let s = 1; s <= 20; s++) {
    const w = new World({ seed: s }), o = new Float32Array(OBS + 8);
    while (!w.over) { for (const a of w.agents) if (a.alive && (w.tick + a.stagger) % HOLD === 0) { filled = observe(w, a, o); assert.equal(filled, OBS); assert(o.every(Number.isFinite)); a.act = scripted(w, a, w.rand); } w.step(); assert(w.t < 300); }
    assert.deepEqual(w.agents.map(a => a.place).sort((a, b) => a - b), Array.from({ length: 12 }, (_, i) => i + 1));
  }
}
{ // same seed, same match
  const f = () => { const w = duel(5, Array(8).fill('scripted')); return w.t + ':' + w.winner.id; }; assert.equal(f(), f());
}
{ // walls stop shots and break
  const w = new World({ seed: 3, players: 2 }), [a, b] = w.agents; w.solids.length = 0; w.H.fill(0);
  Object.assign(a, { x: 2, z: 2, y: 0, yaw: 0, dropping: false, has: [true, true, true, true], mag: [0, 24, 5, 3], slot: 3, scrap: 50 });
  Object.assign(b, { x: 2, z: 14, y: 0, dropping: false });
  assert(w.sees(a, b)); a.act = { ...noAction(), build: 1 }; w.step(); assert.equal(a.built, 1); assert(!w.sees(a, b));
  a.act = { ...noAction(), fire: 1 }; w.step(); assert.equal(b.hp, 100);
  for (let i = 0; i < 150; i++) w.step(); assert(b.hp < 100);
}
{ // a ramp lifts you
  const w = new World({ seed: 3, players: 2 }), a = w.agents[0]; w.solids.length = 0; w.H.fill(0);
  Object.assign(a, { x: 2, z: 1, y: 0, yaw: 0, dropping: false, scrap: 90 }); let top = 0;
  a.act = { ...noAction(), build: 2, mf: 1 }; for (let i = 0; i < 45; i++) { w.step(); top = Math.max(top, a.y); } assert(top > 5, 'climbed ' + top);
}
{ // backprop matches finite differences
  const r = rng(1), n = newValue(r), x = new Float32Array(OBS).map(() => r() - 0.5), g = new Float32Array(n.size); n.forward(x); n.backward(x, 0, [1], g);
  for (const i of [3, 700, n.w2 + 40, n.b2 + 2, n.w3 + 5]) { const e = 1e-2, v = n.p[i]; n.p[i] = v + e; const a = n.forward(x)[0]; n.p[i] = v - e; const b = n.forward(x)[0]; n.p[i] = v; assert(Math.abs((a - b) / (2 * e) - g[i]) < 2e-3); }
}
console.log('all checks pass');
const L = new Learner(1); let t = Date.now(); const { D, S } = L.collect(4, []); const c = Date.now() - t; t = Date.now(); L.update(D); console.log(D.N, 'decisions, play', c, 'ms, learn', Date.now() - t, 'ms');
