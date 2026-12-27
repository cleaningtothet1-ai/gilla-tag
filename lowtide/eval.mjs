// Measure the shipped brains:  node lowtide/eval.mjs [matches]
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import fs from 'node:fs';
import { duel, newPolicy } from './ppo.js';
import { unpack } from './net.js';
const { stages } = JSON.parse(fs.readFileSync(new URL('brains.json', import.meta.url)));
const net = id => { if (id === 'scripted') return id; const n = newPolicy(null); n.p.set(unpack(stages.find(s => s.id === id).pi)); return n; };
const N = isMainThread ? +process.argv[2] || 120 : workerData[2], PAIRS = [['pro', 'new'], ['pro', 'early'], ['pro', 'mid'], ['pro', 'scripted'], ['mid', 'scripted']];
if (isMainThread) {
  const rows = await Promise.all(PAIRS.map(p => new Promise((ok, no) => new Worker(new URL(import.meta.url), { workerData: [...p, N] }).on('message', ok).on('error', no))));
  console.log('12 divers per match, six of each side. An even match-up would be 50%.\n' + rows.join('\n'));
} else {
  const [A, B] = workerData, a = net(A), b = net(B); let win = 0; const s = [0, 0], d = [0, 0], q = [0, 0], h = [0, 0];
  for (let m = 0; m < N; m++) {
    const isA = i => (i + m) % 2 === 0, w = duel(90000 + m, Array.from({ length: 12 }, (_, i) => (isA(i) ? a : b))); if (isA(w.winner.id)) win++;
    for (const g of w.agents) { const k = isA(g.id) ? 0 : 1; s[k] += g.kills; d[k] += g.dealt; q[k] += g.built; h[k] += g.shots; }
  }
  const f = v => v.map(x => (x / N / 6).toFixed(1)).join(' vs ');
  parentPort.postMessage(`${A} vs ${B}: ${A} wins ${(100 * win / N).toFixed(0)}% of ${N}. Per diver: takedowns ${f(s)}, damage ${f(d)}, builds ${f(q)}`);
}
