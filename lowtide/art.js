// Every model in the game, built from simple shapes.
import * as THREE from 'three';
const M4 = THREE.Matrix4, V = THREE.Vector3;
const at = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) =>
  new M4().compose(new V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new V(sx, sy, sz));
const box = (x, y, z) => new THREE.BoxGeometry(x, y, z), cyl = (a, b, h, n = 8) => new THREE.CylinderGeometry(a, b, h, n), ball = (r, a = 10, b = 7) => new THREE.SphereGeometry(r, a, b);
// parts: [geometry, colour, matrix] -> one mesh geometry with colours baked in
export function merge(parts) {
  const P = [], N = [], C = [], c = new THREE.Color();
  for (const [g0, color, m] of parts) {
    const g = g0.index ? g0.toNonIndexed() : g0.clone(); if (m) g.applyMatrix4(m); c.set(color);
    P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array);
    for (let i = 0; i < g.attributes.position.count; i++) C.push(c.r, c.g, c.b);
  }
  const o = new THREE.BufferGeometry();
  o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); o.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  return o;
}
export const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
export const mesh = parts => { const m = new THREE.Mesh(Array.isArray(parts) ? merge(parts) : parts, mat); m.castShadow = m.receiveShadow = true; return m; };

export const SUITS = ['#ff5a4e', '#ffd23f', '#6c4bd1', '#19b5a5', '#ff8fb8', '#2f6fde', '#f58b2e', '#8bd450', '#f4f1e8', '#a03060', '#5ad1f0', '#4a4260'];

function gun(slot) {
  if (slot === 0) return [[cyl(0.035, 0.035, 0.9), '#5b4a5e', at(0, 0, 0.3, Math.PI / 2)], [box(0.07, 0.2, 0.07), '#ff5a4e', at(0, 0.07, 0.75, 0.5)]];
  if (slot === 1) return [[box(0.13, 0.17, 0.5), '#19a7a0', at(0, 0, 0.2)], [cyl(0.04, 0.05, 0.35), '#3a1f3d', at(0, 0.03, 0.58, Math.PI / 2)], [ball(0.13), '#fff0d8', at(0, 0.15, 0.12)]];
  if (slot === 2) return [[cyl(0.17, 0.08, 0.45, 9), '#ff8fb8', at(0, 0, 0.5, Math.PI / 2)], [box(0.13, 0.15, 0.4), '#7a3b52', at(0, 0, 0.1)], [cyl(0.2, 0.17, 0.06, 9), '#ffe1cf', at(0, 0, 0.74, Math.PI / 2)]];
  return [[cyl(0.03, 0.04, 1.3), '#e9e2cf', at(0, 0, 0.6, Math.PI / 2)], [box(0.1, 0.16, 0.5), '#6c4bd1', at(0, -0.02, 0.05)], [cyl(0.09, 0.09, 0.08), '#ffd23f', at(0.08, 0, 0.15, 0, 0, Math.PI / 2)], [cyl(0.03, 0.05, 0.3), '#3a1f3d', at(0, 0.13, 0.15, Math.PI / 2)]];
}
const GUNS = [0, 1, 2, 3].map(i => merge(gun(i)));

// A diver: squat canvas suit, lantern-fish hood with a glowing lure, flippers.
export function diver(color) {
  const g = new THREE.Group(), dark = new THREE.Color(color).multiplyScalar(0.6);
  const body = mesh([
    [new THREE.CapsuleGeometry(0.29, 0.38, 4, 9), color, at(0, 0.93, 0)], [cyl(0.33, 0.33, 0.1, 9), '#3a1f3d', at(0, 0.74, 0)],
    [ball(0.33, 12, 9), color, at(0, 1.47, 0, 0, 0, 0, 1, 0.92, 1.05)], [ball(0.25, 12, 8), '#2b1530', at(0, 1.46, 0.15, 0, 0, 0, 1.05, 0.72, 0.9)],
    [ball(0.06), '#fff6d8', at(-0.1, 1.5, 0.355)], [ball(0.06), '#fff6d8', at(0.1, 1.5, 0.355)],
    [cyl(0.02, 0.035, 0.42, 5), dark, at(0, 1.88, 0.06, 0.45)], [ball(0.075), '#ffe95c', at(0, 2.04, 0.2)],
    [box(0.05, 0.3, 0.35), dark, at(0, 1.62, -0.28, 0.5)], [new THREE.CapsuleGeometry(0.12, 0.35, 3, 7), '#ffd9a8', at(-0.13, 0.98, -0.32)], [new THREE.CapsuleGeometry(0.12, 0.35, 3, 7), '#ffd9a8', at(0.13, 0.98, -0.32)],
  ]);
  const leg = merge([[cyl(0.11, 0.1, 0.5, 7), dark, at(0, -0.24, 0)], [box(0.22, 0.07, 0.48), '#ffd23f', at(0, -0.52, 0.12)]]);
  const l = mesh(leg), r = mesh(leg); l.position.set(-0.15, 0.58, 0); r.position.set(0.15, 0.58, 0);
  const arms = new THREE.Group(); arms.position.set(0, 1.12, 0);
  arms.add(mesh([[cyl(0.07, 0.08, 0.5, 6), color, at(-0.24, -0.06, 0.22, 1.35, 0, -0.35)], [cyl(0.07, 0.08, 0.42, 6), color, at(0.2, -0.08, 0.28, 1.3, 0, 0.6)], [ball(0.085), '#3a1f3d', at(-0.2, -0.02, 0.45)]]));
  const held = new THREE.Mesh(GUNS[0], mat); held.position.set(-0.2, 0.04, 0.4); held.castShadow = true; arms.add(held);
  // jellyfish parasol for the drop
  const jelly = new THREE.Group(), bell = new THREE.Mesh(new THREE.SphereGeometry(1.25, 14, 6, 0, 6.3, 0, 1.6), new THREE.MeshLambertMaterial({ color: '#ffa8d0', emissive: '#a03070', emissiveIntensity: 0.5, transparent: true, opacity: 0.75, side: 2 }));
  jelly.add(bell); for (let i = 0; i < 6; i++) { const t = mesh([[cyl(0.03, 0.015, 1.3, 4), '#ffe0ee', at(Math.cos(i * 1.05) * 0.8, -0.6, Math.sin(i * 1.05) * 0.8)]]); jelly.add(t); }
  jelly.position.y = 3.1; g.add(body, l, r, arms, jelly);
  return { g, body, l, r, arms, held, jelly, slot: 0, setSlot(s) { if (s !== this.slot) { this.slot = s; held.geometry = GUNS[s]; } } };
}

const CORALS = ['#ff5a4e', '#ff8a5c', '#e0457b', '#ffb03b'];
export function coral(s) {
  const c = CORALS[(s.v * 4) | 0], h = s.y1 - s.y0 - 1.5, parts = [[cyl(s.r * 0.55, s.r * 0.95, h * 0.75, 7), c, at(0, h * 0.35, 0)]], pale = new THREE.Color(c).lerp(new THREE.Color('#fff0dc'), 0.45);
  for (let i = 0; i < 6; i++) { const a = i * 2.4 + s.v * 9, y = h * (0.35 + i * 0.09), n = 0.9 + (i % 3) * 0.35; parts.push([cyl(0.13, 0.24, n, 6), c, at(Math.cos(a) * 0.65, y + 0.3, Math.sin(a) * 0.65, Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7)], [ball(0.2, 7, 5), pale, at(Math.cos(a) * 1, y + 0.3 + n * 0.4, Math.sin(a) * 1)]); }
  parts.push([ball(s.r * 0.65, 8, 6), pale, at(0, h * 0.75, 0)]);
  const m = mesh(parts); m.position.set(s.x, s.y0 + 1.5, s.z); return m;
}
export function rock(s) {
  const g = new THREE.CylinderGeometry(s.r * 0.86, s.r * 1.06, s.y1 - s.y0, 9, 3), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + Math.sin(a * 3 + s.v * 20 + p.getY(i)) * 0.07; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
  g.computeVertexNormals();
  const h = s.y1 - s.y0, parts = [[g, '#8d6a86', at(0, h / 2, 0)], [cyl(s.r * 0.84, s.r * 0.9, 0.16, 9), '#7fb069', at(0, h, 0)]];
  for (let i = 0; i < 5; i++) { const a = i * 1.3 + s.v * 7; parts.push([new THREE.ConeGeometry(0.2, 0.3, 6), '#f3dcc6', at(Math.cos(a) * s.r * 0.95, 1.7 + i * 0.25, Math.sin(a) * s.r * 0.95, Math.sin(a) * 1.4, 0, -Math.cos(a) * 1.4)]); }
  const m = mesh(parts); m.position.set(s.x, s.y0, s.z); return m;
}
export function hull(s) {
  const parts = [], long = Math.max(s.hx, s.hz), X = s.hx > s.hz, h = s.y1 - s.y0, n = Math.max(2, Math.round(h / 0.55)), cs = ['#7d4b4a', '#92594f', '#6a3f47'];
  const put = (l, y, t, sy, off, c) => parts.push([X ? box(l, sy, t) : box(t, sy, l), c, at(X ? off : 0, y, X ? 0 : off)]);
  for (let i = 0; i < n; i++) put(long * 2 - (i === n - 1 ? 0.5 : 0), (i + 0.5) * h / n, 0.55, h / n - 0.05, 0, cs[(i * 7 + ((s.x * 3) | 0) + 99) % 3]);
  for (let o = -long + 0.3; o <= long; o += 1.9) put(0.28, h / 2 + 0.25, 0.8, h + 0.5, o, '#4c2d3a');
  const m = mesh(parts); m.position.set(s.x, s.y0, s.z); return m;
}
// Loot is held in giant clams.
export function clam(gold) {
  const g = new THREE.Group(), c = gold ? '#ffd23f' : '#5ec8d8', shell = sgn => { const p = []; for (let i = -2; i <= 2; i++) p.push([ball(0.42, 7, 5), i % 2 ? c : '#d9f5f2', at(i * 0.19, sgn * 0.1, 0.42, 0, i * 0.22, 0, 0.45, 0.42, 1.25)]); return mesh(p); };
  const lid = new THREE.Group(), top = shell(1); lid.add(top); lid.rotation.x = -0.45; lid.position.y = 0.3; const low = shell(-1); low.position.y = 0.3;
  const pearl = new THREE.Mesh(ball(0.2), new THREE.MeshBasicMaterial({ color: '#fffbe0' })); pearl.position.set(0, 0.42, 0.5);
  g.add(lid, low, pearl); g.scale.setScalar(1.35); return { g, lid, pearl };
}
export function built(s) {
  const wood = ['#e8b36b', '#d99b58', '#f0c684'], parts = [], tint = SUITS[s.owner.id % 12];
  if (s.kind === 'wall') {
    const X = s.hx > s.hz, put = (l, y, t, h, o, c) => parts.push([X ? box(l, h, t) : box(t, h, l), c, at(X ? o : 0, y, X ? 0 : o)]);
    for (let i = 0; i < 6; i++) put(3.94, 0.3 + i * 0.6, 0.2, 0.55, 0, wood[i % 3]);
    put(0.2, 1.8, 0.34, 3.6, -1.7, tint); put(0.2, 1.8, 0.34, 3.6, 1.7, tint);
  } else {
    const L = Math.hypot(4, 3), a = Math.atan2(3, 4);
    for (let i = 0; i < 8; i++) parts.push([box(3.9, 0.16, L / 8 - 0.05), wood[i % 3], at(0, 1.42, 0, -a).multiply(at(0, 0, (i - 3.5) * L / 8))]);
    for (const q of [-1.8, 1.8]) parts.push([box(0.2, 0.3, L), tint, at(q, 1.36, 0, -a)]);
  }
  const m = mesh(parts); m.position.set(s.x, s.y0, s.z); if (s.kind === 'ramp') m.rotation.y = Math.atan2(s.ux, s.uz); return m;
}
export function seabed(w) {
  const n = 170, g = new THREE.PlaneGeometry(n, n, n, n); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position, C = new Float32Array(p.count * 3), a = new THREE.Color('#f6cd95'), b = new THREE.Color('#e59f78'), d = new THREE.Color('#b9788a'), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), y = w.ground(x, z); p.setY(i, y);
    const rip = Math.sin((x * 0.8 + z * 1.7 + Math.sin(x * 0.3) * 2) * 1.1) * 0.5 + 0.5, low = Math.min(1, Math.max(0, 0.35 - y * 0.22));
    c.copy(a).lerp(b, rip * 0.35 + low * 0.35).lerp(d, low * low * 0.8); C.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true })); m.receiveShadow = true; return m;
}
export function sky() {
  return new THREE.Mesh(new THREE.SphereGeometry(400, 24, 12), new THREE.ShaderMaterial({ side: 1, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec3 p;void main(){vec3 n=normalize(p);vec3 c=mix(vec3(1.,.83,.67),vec3(.42,.80,.86),smoothstep(-.02,.32,n.y));c=mix(c,vec3(.13,.47,.68),smoothstep(.3,1.,n.y));float s=dot(n,normalize(vec3(.5,.55,.35)));c+=vec3(1.,.85,.5)*(smoothstep(.994,.996,s)+.25*pow(max(s,0.),24.));gl_FragColor=vec4(c,1.);}' }));
}
export function seaWall() {
  const u = { t: { value: 0 }, r: { value: 70 } };
  const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 60, 96, 1, true), new THREE.ShaderMaterial({ uniforms: u, side: 2, transparent: true, depthWrite: false,
    vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform float t,r;varying vec3 p;void main(){float a=atan(p.z,p.x)*max(r,1.);float y=p.y+27.;float w=sin(a*.35+t+sin(y*.5-t*1.4)*1.6)+sin(a*.13-t*.7+y*.35);float f=smoothstep(1.35,1.75,w);float foam=smoothstep(3.,-1.,y-sin(a*.8+t*3.)*.5);vec3 c=mix(vec3(.02,.42,.52),vec3(.10,.72,.74),clamp(y/26.,0.,1.));c=mix(c,vec3(.75,.98,.95),f*.55+foam*.6);float al=mix(.82,.0,smoothstep(8.,27.,y));gl_FragColor=vec4(c,al+f*.1*step(y,24.));}' }));
  m.renderOrder = 5; return { m, u };
}
