// Train the shipped bots:  node lowtide/train.mjs [minutes] [--resume]
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import fs from 'node:fs';
import { Learner, round, average, total } from './ppo.js';
import { pack, unpack } from './net.js';

if (!isMainThread) {
  const L = new Learner(workerData.seed);
  parentPort.on('message', m => parentPort.postMessage(round(L, m)));
} else {
  const minutes = +process.argv[2] || 30, dir = new URL('./', import.meta.url), file = new URL('checkpoint.json', dir), N = Math.max(1, availableParallelism() - 1);
  const L = new Learner(7), pi = L.pi.p.slice(), vf = L.vf.p.slice();
  let st = { iter: 0, steps: 0, matches: 0, sec: 0, history: [], snaps: [{ iter: 0, matches: 0, pi: pack(pi) }] };
  if (process.argv.includes('--resume')) { st = JSON.parse(fs.readFileSync(file)); pi.set(unpack(st.pi)); vf.set(unpack(st.vf)); }
  let pool = st.snaps.slice(-8).map(s => unpack(s.pi));
  const ws = Array.from({ length: N }, (_, i) => new Worker(new URL(import.meta.url), { workerData: { seed: 1000 + i + st.iter * 31 } }));
  const ask = (w, m) => new Promise((ok, no) => { w.once('message', ok); w.once('error', no); w.postMessage(m); });
  const t0 = Date.now(), sec0 = st.sec;
  while ((Date.now() - t0) / 60000 < minutes) {
    const f = (Date.now() - t0) / 60000 / minutes, opt = { lr: 8e-4 * (1 - 0.8 * f), ent: 0.004 * (1 - 0.7 * f) };
    const out = await Promise.all(ws.map(w => ask(w, { pi, vf, matches: 4, pool, opt })));
    for (const w of ws) w.removeAllListeners('error');
    average(out.map(o => o.pi), pi); average(out.map(o => o.vf), vf);
    const S = total(out.map(o => o.S)); st.iter++; st.steps += S.len; st.matches += S.m; st.sec = sec0 + (Date.now() - t0) / 1000;
    const row = { i: st.iter, m: st.matches, s: st.steps, reward: S.reward / S.n, kills: S.kills / S.n, dealt: S.dealt / S.n, crates: S.crates / S.n, built: S.built / S.n, acc: S.hits / (S.shots || 1), tide: S.tide / S.n, time: S.time / S.m };
    st.history.push(row);
    if (st.iter % 25 === 0) {
      st.snaps.push({ iter: st.iter, matches: st.matches, pi: pack(pi) }); pool.push(pi.slice()); if (pool.length > 10) pool.splice((Math.random() * 6) | 0, 1);
      st.pi = pack(pi); st.vf = pack(vf); fs.writeFileSync(file, JSON.stringify(st));
    }
    if (st.iter % 10 === 0) console.log(st.sec.toFixed(0) + 's', Object.entries(row).map(([k, v]) => k + ' ' + (+v.toFixed(3))).join('  '), 'kl', S.kl.toFixed(4), 'std', Array.from(pi.slice(-4), x => Math.exp(x).toFixed(2)).join(','));
  }
  st.snaps.push({ iter: st.iter, matches: st.matches, pi: pack(pi) }); st.pi = pack(pi); st.vf = pack(vf);
  fs.writeFileSync(file, JSON.stringify(st)); for (const w of ws) w.terminate();
}
