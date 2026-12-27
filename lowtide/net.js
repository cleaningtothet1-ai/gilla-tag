// A small fully connected network (two tanh layers) with hand-written backprop.
export class Net {
  constructor(ni, nh, no, extra = 0, rand = null) {
    Object.assign(this, { ni, nh, no });
    this.w1 = 0; this.b1 = ni * nh; this.w2 = this.b1 + nh; this.b2 = this.w2 + nh * nh; this.w3 = this.b2 + nh; this.b3 = this.w3 + nh * no;
    this.ex = this.b3 + no; this.size = this.ex + extra;
    this.p = new Float32Array(this.size);
    this.h1 = new Float32Array(nh); this.h2 = new Float32Array(nh); this.y = new Float32Array(no);
    this.d1 = new Float32Array(nh); this.d2 = new Float32Array(nh);
    if (rand) {
      const g = () => Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(6.283 * rand());
      for (let i = 0; i < ni * nh; i++) this.p[i] = g() * 1.3 / Math.sqrt(ni);
      for (let i = 0; i < nh * nh; i++) this.p[this.w2 + i] = g() * 1.3 / Math.sqrt(nh);
      for (let i = 0; i < nh * no; i++) this.p[this.w3 + i] = g() * 0.02 / Math.sqrt(nh);
    }
  }
  forward(x, o = 0) {
    const { ni, nh, no, p, h1, h2, y } = this;
    h1.set(p.subarray(this.b1, this.b1 + nh));
    for (let i = 0; i < ni; i++) { const v = x[o + i]; if (v !== 0) { const k = i * nh; for (let j = 0; j < nh; j++) h1[j] += p[k + j] * v; } }
    for (let j = 0; j < nh; j++) h1[j] = Math.tanh(h1[j]);
    for (let j = 0; j < nh; j++) { let s = p[this.b2 + j]; const k = this.w2 + j * nh; for (let i = 0; i < nh; i++) s += p[k + i] * h1[i]; h2[j] = Math.tanh(s); }
    for (let j = 0; j < no; j++) { let s = p[this.b3 + j]; const k = this.w3 + j * nh; for (let i = 0; i < nh; i++) s += p[k + i] * h2[i]; y[j] = s; }
    return y;
  }
  // dy: gradient of the loss at the outputs. Adds to g. Call right after forward().
  backward(x, o, dy, g) {
    const { ni, nh, no, p, h1, h2, d1, d2 } = this;
    d2.fill(0); d1.fill(0);
    for (let j = 0; j < no; j++) { const e = dy[j]; if (e === 0) continue; g[this.b3 + j] += e; const k = this.w3 + j * nh; for (let i = 0; i < nh; i++) { d2[i] += p[k + i] * e; g[k + i] += h2[i] * e; } }
    for (let j = 0; j < nh; j++) { const e = d2[j] * (1 - h2[j] * h2[j]); g[this.b2 + j] += e; const k = this.w2 + j * nh; for (let i = 0; i < nh; i++) { d1[i] += p[k + i] * e; g[k + i] += h1[i] * e; } }
    for (let j = 0; j < nh; j++) { d1[j] *= 1 - h1[j] * h1[j]; g[this.b1 + j] += d1[j]; }
    for (let i = 0; i < ni; i++) { const v = x[o + i]; if (v !== 0) { const k = i * nh; for (let j = 0; j < nh; j++) g[k + j] += d1[j] * v; } }
  }
}
export class Adam {
  constructor(n) { this.m = new Float32Array(n); this.v = new Float32Array(n); this.t = 0; }
  step(p, g, lr, clip) {
    let s = 0; for (let i = 0; i < g.length; i++) s += g[i] * g[i];
    const c = Math.min(1, clip / (Math.sqrt(s) + 1e-8)); this.t++;
    const a = 1 - 0.9 ** this.t, b = 1 - 0.999 ** this.t, { m, v } = this;
    for (let i = 0; i < g.length; i++) { const q = g[i] * c; m[i] = 0.9 * m[i] + 0.1 * q; v[i] = 0.999 * v[i] + 0.001 * q * q; p[i] -= lr * (m[i] / a) / (Math.sqrt(v[i] / b) + 1e-5); }
  }
}
// Weights are stored as base64 float32.
export const pack = f => { const u = new Uint8Array(f.buffer, f.byteOffset, f.byteLength); let s = ''; for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return btoa(s); };
export const unpack = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < u.length; i++) u[i] = b.charCodeAt(i); return new Float32Array(u.buffer); };
