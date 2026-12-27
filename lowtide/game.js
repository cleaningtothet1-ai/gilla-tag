import * as THREE from 'three';
import { World, WEAPONS, TICK, HOLD, OBS, EYE, RISE, observe, noAction } from './sim.js';
import { choose, newPolicy, newValue, average, total } from './ppo.js';
import { pack, unpack } from './net.js';
import * as art from './art.js';

const $ = id => document.getElementById(id), TOUCH = matchMedia('(pointer:coarse)').matches;
const NAMES = ['You', 'Barnacle', 'Kelpie', 'Moray', 'Anchovy', 'Brine', 'Urchin', 'Marlin', 'Limpet', 'Squall', 'Pike', 'Nautilus'];
if (TOUCH) document.body.classList.add('touch');

// ---------- renderer ----------
const canvas = $('view'); let gl;
try { gl = new THREE.WebGLRenderer({ canvas, antialias: true }); } catch (e) { $('note').textContent = 'This browser could not start 3D graphics, so the game cannot run here.'; throw e; }
gl.setPixelRatio(Math.min(devicePixelRatio, TOUCH ? 1.5 : 2)); gl.shadowMap.enabled = !TOUCH; gl.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(68, 1, 0.1, 900); scene.fog = new THREE.Fog('#f3cda9', 60, 230);
const sun = new THREE.DirectionalLight('#fff0cf', 2.6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -38, right: 38, top: 38, bottom: -38, far: 160 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04;
const sky = art.sky(), sea = art.seaWall(); scene.add(sky, sea.m, sun, sun.target, new THREE.HemisphereLight('#bff0f2', '#d98a78', 1.7));
const size = () => { gl.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }; addEventListener('resize', size); size();

// ---------- sound ----------
let ac = null;
const wake = () => { try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); } catch { } };
function sfx(f0, f1, dur, vol, type = 'triangle', noise = 0) {
  if (!ac || vol < 0.004) return; const t = ac.currentTime, g = ac.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0005, t + dur); g.connect(ac.destination);
  const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); o.connect(g); o.start(t); o.stop(t + dur);
  if (noise) { const b = ac.createBuffer(1, ac.sampleRate * dur, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * noise; const s = ac.createBufferSource(); s.buffer = b; s.connect(g); s.start(t); }
}

// ---------- effects ----------
const bits = [], BN = 260, bitGeo = new THREE.BoxGeometry(0.13, 0.13, 0.13), bitMesh = new THREE.InstancedMesh(bitGeo, new THREE.MeshBasicMaterial(), BN); bitMesh.frustumCulled = false; scene.add(bitMesh);
const tmp = new THREE.Object3D(), col = new THREE.Color();
for (let i = 0; i < BN; i++) { bits.push({ life: 0 }); bitMesh.setColorAt(i, col.set('#fff')); } let bi = 0;
function burst(x, y, z, color, n, sp = 4) { for (let i = 0; i < n; i++) { const b = bits[bi]; Object.assign(b, { x, y, z, vx: (Math.random() - 0.5) * sp, vy: Math.random() * sp, vz: (Math.random() - 0.5) * sp, life: 0.5 + Math.random() * 0.3 }); bitMesh.setColorAt(bi, col.set(color)); bi = (bi + 1) % BN; } bitMesh.instanceColor.needsUpdate = true; }
const tracers = [], trGeo = new THREE.BoxGeometry(0.05, 0.05, 1);
for (let i = 0; i < 60; i++) { const m = new THREE.Mesh(trGeo, new THREE.MeshBasicMaterial({ transparent: true })); m.visible = false; scene.add(m); tracers.push(m); } let ti = 0;
function tracer(a, b, color) { const m = tracers[ti++ % 60]; m.position.lerpVectors(a, b, 0.5); m.lookAt(b); m.scale.z = a.distanceTo(b); m.material.color.set(color); m.material.opacity = 0.9; m.visible = true; }

// ---------- match state ----------
const brains = {}; let live = newPolicy(null), liveOn = false;
let G = null; const obs = new Float32Array(OBS), look = { yaw: 0, pitch: 0 }, keys = {}, mouse = { fire: false }; let locked = false, want = {};
function drop(o) { scene.remove(o); o.traverse(c => { if (c.geometry && c !== o.userData.keep) c.geometry.dispose(); }); }

function begin(mode, brain) { // mode: play | watch
  if (G) { for (const o of G.objs) scene.remove(o); G.root.traverse(c => c.geometry?.dispose()); scene.remove(G.root); }
  const w = new World({ seed: (Math.random() * 1e9) | 0, players: 12, pace: mode === 'play' ? 1.15 : 1, record: true });
  const root = new THREE.Group(); scene.add(root);
  G = { w, mode, brain, root, objs: [], map: new Map(), men: [], clams: new Map(), me: mode === 'play' ? w.agents[0] : null, view: w.agents[0], acc: 0, endT: 0, kick: 0, stamp: 0 };
  root.add(art.seabed(w));
  for (const s of w.solids) addSolid(s);
  w.agents.forEach((a, i) => { const d = art.diver(art.SUITS[i]); d.p = { x: a.x, y: a.y, z: a.z, yaw: a.yaw }; d.walk = 0; d.fell = 0; scene.add(d.g); G.objs.push(d.g); G.men.push(d); });
  look.yaw = w.agents[0].yaw; look.pitch = -0.25; $('feed').textContent = ''; $('say').textContent = ''; lastKit = '';
  if (mode === 'play') say('Steer your jellyfish to a clam', 4);
}
function addSolid(s) { const m = s.kind === 'coral' ? art.coral(s) : s.kind === 'rock' ? art.rock(s) : s.kind === 'hull' ? art.hull(s) : art.built(s); G.root.add(m); G.map.set(s, m); if (s.owner) { m.scale.setScalar(0.2); m.userData.grow = 1; } }
let sayT = 0; function say(t, d = 2.5) { $('say').textContent = t; sayT = d; }
const nm = a => (G.me ? NAMES[a.id] : a.id ? NAMES[a.id] : 'Guppy');
function feed(t) { const d = document.createElement('div'); d.textContent = t; $('feed').append(d); while ($('feed').childElementCount > 4) $('feed').firstChild.remove(); }

const A = new THREE.Vector3(), B = new THREE.Vector3(), Dv = new THREE.Vector3(), Pv = new THREE.Vector3();
function handle(e) {
  const f = G.view, near = o => Math.max(0, 1 - Math.hypot(o.x - f.x, o.z - f.z) / 60) ** 2, mine = e.a === G.me && G.me;
  if (e.k === 'shot') {
    const m = G.men[e.a.id]; if (e.first) { m.punch = 1; const v = near(e.a) * 0.22; if (e.slot === 0) sfx(240, 110, 0.12, v * 0.6); else if (e.slot === 1) sfx(720, 180, 0.09, v * 0.7, 'square', 0.4); else if (e.slot === 2) sfx(260, 50, 0.28, v, 'sawtooth', 1.4); else sfx(1300, 90, 0.4, v, 'sawtooth', 0.8); if (mine) G.kick = e.slot === 0 ? 0 : e.slot === 1 ? 0.25 : 1; }
    if (e.slot) { const s = Math.sin(e.a.yaw), c = Math.cos(e.a.yaw); A.set(e.a.x + s * 0.9 - c * 0.25, e.a.y + 1.2, e.a.z + c * 0.9 + s * 0.25); B.set(e.x, e.y, e.z); tracer(A, B, ['', '#b6fff2', '#ffd0e2', '#fff2a0'][e.slot]); }
    if (e.kind === 1) burst(e.x, e.y, e.z, '#f0c08a', 2, 2); else if (e.kind === 2 || e.kind === 3) burst(e.x, e.y, e.z, '#d99b58', 2, 3);
  } else if (e.k === 'hurt') {
    const m = G.men[e.a.id]; m.flash = 1; burst(e.a.x, e.a.y + 1.2, e.a.z, '#ff5a4e', 3, 4);
    if (e.by === G.me && G.me) { $('cross').className = 'hit'; G.mark = 0.12; sfx(1100, 1500, 0.05, 0.08, 'sine'); }
    if (mine) { G.pain = 1; sfx(180, 80, 0.15, 0.2, 'square'); }
  } else if (e.k === 'down') {
    burst(e.a.x, e.a.y + 1, e.a.z, art.SUITS[e.a.id], 26, 8); G.men[e.a.id].fell = 0.01;
    feed(e.by ? `${nm(e.by)} took out ${nm(e.a)}` : `The sea took ${nm(e.a)}`);
    if (e.by === G.me && G.me) { say(`You took out ${nm(e.a)}`); sfx(500, 1200, 0.25, 0.2, 'sine'); }
  } else if (e.k === 'build') { addSolid(e.s); sfx(200, 320, 0.09, near(e.s) * 0.2, 'square', 0.3); }
  else if (e.k === 'break') { const m = G.map.get(e.s); if (m) { G.root.remove(m); m.geometry.dispose(); G.map.delete(e.s); burst(e.s.x, (e.s.y0 || 0) + 1.8, e.s.z, e.s.kind === 'coral' ? '#ff7a62' : '#e8b36b', 16, 7); sfx(150, 50, 0.25, near(e.s) * 0.25, 'square', 0.9); } }
  else if (e.k === 'harvest') { burst(e.s.x, e.a.y + 1.2, e.s.z, '#ff8a5c', 6, 6); const m = G.map.get(e.s); if (m) m.userData.shake = 1; }
  else if (e.k === 'loot') { const c = G.clams.get(e.q); if (c) c.open = 0.01; burst(e.q.x, e.q.y + 0.8, e.q.z, '#ffe95c', 10, 5);
    if (mine) { sfx(420, 980, 0.2, 0.15, 'sine'); const p = [e.got > 0 && WEAPONS[e.got].name, e.L.patches && 'patch', e.L.plate && 'plating', `${e.L.scrap} scrap`].filter(Boolean); say(p.join(', '), 1.6); if (e.got > 0 && G.me.slot === 0) want.slot = e.got; } }
  else if (e.k === 'heal' && mine) sfx(400, 800, 0.3, 0.12, 'sine');
}

// ---------- bots and player ----------
function think() {
  const w = G.w;
  for (const a of w.agents) if (a.alive) {
    if (a === G.me) { human(a); continue; }
    if ((w.tick + a.stagger) % HOLD === 0) { observe(w, a, obs); choose(G.brain === 'live' ? live : brains[G.brain], obs, a.act, w.rand, 0.35); }
  }
}
const stick = { x: 0, y: 0 };
function human(a) {
  const c = a.act = noAction(), k = keys, go = locked || TOUCH || dragOK;
  c.dyaw = a.yaw - look.yaw; c.dpitch = look.pitch - a.pitch;
  c.mf = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0) + stick.y; c.ms = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0) + stick.x;
  c.jump = k.Space || want.jump ? 1 : 0; c.fire = go && mouse.fire ? 1 : 0; c.heal = k.KeyF || want.heal ? 1 : 0; c.reload = k.KeyR ? 1 : 0;
  c.build = k.KeyQ || want.wall ? 1 : k.KeyE || want.ramp ? 2 : 0; if (want.slot !== undefined) c.slot = want.slot;
  if (c.build && a.scrap < 10 && a.grounded) say('Hit coral with the pry bar for scrap', 1.5);
  want = { jump: want.jump && TOUCH && mouse.jump, wall: mouse.wall, ramp: mouse.ramp };
  // shoot at whatever is under the crosshair, not parallel to the camera
  cam.getWorldDirection(Dv); const t0 = 4.6, ox = cam.position.x + Dv.x * t0, oy = cam.position.y + Dv.y * t0, oz = cam.position.z + Dv.z * t0;
  const t = G.w.ray(ox, oy, oz, Dv.x, Dv.y, Dv.z, 130, G.w.solids, a, true, true), dx = ox + Dv.x * t - a.x, dy = oy + Dv.y * t - a.y - EYE, dz = oz + Dv.z * t - a.z, h = Math.hypot(dx, dz);
  if (h > 1.5 && dx * Dv.x + dz * Dv.z > 0) c.aim = [Math.atan2(dx, dz), Math.atan2(dy, h)];
}

// ---------- input ----------
let dragOK = false;
const isPlay = () => G && G.mode === 'play' && !$('hud').hidden && G.me.alive;
const grab = () => { try { const p = canvas.requestPointerLock?.(); p?.catch?.(() => { dragOK = true; }); } catch { dragOK = true; } };
document.addEventListener('pointerlockchange', () => { locked = document.pointerLockElement === canvas; if (!locked) mouse.fire = false; });
document.addEventListener('pointerlockerror', () => { dragOK = true; });
const turn = (dx, dy, s) => { look.yaw -= dx * s; look.pitch = Math.max(-1.25, Math.min(1.25, look.pitch - dy * s)); };
addEventListener('mousemove', e => { if (isPlay() && !TOUCH && (locked || dragOK)) turn(e.movementX, e.movementY, 0.0024); });
canvas.addEventListener('mousedown', e => { if (TOUCH || !isPlay()) return; wake(); if (!locked && !dragOK) { grab(); return; } if (e.button === 0) mouse.fire = true; });
addEventListener('mouseup', () => { if (!TOUCH) mouse.fire = false; }); addEventListener('blur', () => { mouse.fire = false; for (const k in keys) keys[k] = false; });
addEventListener('wheel', e => { if (isPlay()) { const h = G.me.has; let s = G.me.slot; do s = (s + (e.deltaY > 0 ? 1 : 3)) % 4; while (!h[s]); want.slot = s; } }, { passive: true });
addEventListener('keydown', e => { if (!isPlay() || e.ctrlKey || e.metaKey) return; keys[e.code] = true; const n = +e.key; if (n >= 1 && n <= 4) want.slot = n - 1; if (/Space|Arrow/.test(e.code)) e.preventDefault(); });
addEventListener('keyup', e => { keys[e.code] = false; });
if (TOUCH) {
  let id = null, lx = 0, ly = 0;
  canvas.addEventListener('pointerdown', e => { wake(); if (id === null) { id = e.pointerId; lx = e.clientX; ly = e.clientY; } });
  canvas.addEventListener('pointermove', e => { if (e.pointerId === id && isPlay()) { turn(e.clientX - lx, e.clientY - ly, 0.006); lx = e.clientX; ly = e.clientY; } });
  for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, e => { if (e.pointerId === id) id = null; });
  const st = $('stick'), dot = st.firstElementChild, mv = e => { const r = st.getBoundingClientRect(); let x = (e.clientX - r.left - 62) / 50, y = (e.clientY - r.top - 62) / 50; const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } stick.x = x; stick.y = -y; dot.style.transform = `translate(${x * 38}px,${y * 38}px)`; };
  st.addEventListener('pointerdown', e => { st.setPointerCapture(e.pointerId); mv(e); }); st.addEventListener('pointermove', e => { if (st.hasPointerCapture(e.pointerId)) mv(e); });
  for (const t of ['pointerup', 'pointercancel']) st.addEventListener(t, () => { stick.x = stick.y = 0; dot.style.transform = ''; });
  for (const [t, k, r, b] of [['Attack', 'fire', 22, 100], ['Jump', 'jump', 92, 66], ['Wall', 'wall', 96, 136], ['Ramp', 'ramp', 26, 172], ['Patch', 'heal', 162, 90]]) {
    const q = document.createElement('button'); q.textContent = t; q.style.right = r + 'px'; q.style.bottom = b + 'px'; if (k === 'fire') q.style.background = '#ff5a4e'; $('touch').append(q);
    let lx = 0, ly = 0; q.addEventListener('pointerdown', e => { q.setPointerCapture(e.pointerId); wake(); lx = e.clientX; ly = e.clientY; mouse[k] = true; want[k] = true; });
    q.addEventListener('pointermove', e => { if (k === 'fire' && mouse.fire) { turn(e.clientX - lx, e.clientY - ly, 0.006); lx = e.clientX; ly = e.clientY; } });
    for (const u of ['pointerup', 'pointercancel']) q.addEventListener(u, () => { mouse[k] = false; });
  }
  $('kit').addEventListener('pointerdown', e => { const i = [...$('kit').children].indexOf(e.target.closest('#kit>div')); if (i >= 0) want.slot = i; });
}

// ---------- drawing a frame ----------
const ghostM = new THREE.MeshBasicMaterial({ color: '#7df0e0', transparent: true, opacity: 0.35, depthWrite: false });
const camP = new THREE.Vector3(0, 30, 60); let specYaw = 0, last = performance.now(), lastKit = '';
const mapC = $('map').getContext('2d');
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(0.1, (now - last) / 1000); last = now; if (!G) return;
  const w = G.w; G.acc += dt;
  while (G.acc >= TICK) {
    G.acc -= TICK; if (w.over) { continue; }
    for (const a of w.agents) { const p = G.men[a.id].p; p.x = a.x; p.y = a.y; p.z = a.z; p.yaw = a.yaw; }
    think(); w.step(); for (const e of w.events) handle(e); w.events.length = 0;
  }
  if (w.over || (G.me && !G.me.alive)) { G.endT += dt; if (G.me) { if (G.endT > 1.6 && !G.shown) { G.shown = true; finish(); } } else if (G.endT > 4) begin('watch', G.brain); }
  const k = Math.min(1, G.acc / TICK);
  for (const a of w.agents) {
    const m = G.men[a.id], p = m.p; let dy = a.yaw - p.yaw; if (dy > 3.14) dy -= 6.283; if (dy < -3.14) dy += 6.283;
    m.g.position.set(p.x + (a.x - p.x) * k, p.y + (a.y - p.y) * k, p.z + (a.z - p.z) * k);
    m.yaw = a === G.me && a.alive ? look.yaw : m.yaw === undefined ? a.yaw : m.yaw + Math.atan2(Math.sin(a.yaw - m.yaw), Math.cos(a.yaw - m.yaw)) * Math.min(1, dt * 14); m.g.rotation.y = m.yaw;
    if (!a.alive) { m.fell += dt; m.g.rotation.x = -Math.min(1.5, m.fell * 5); m.g.visible = m.fell < 1.5; continue; }
    const v = Math.hypot(a.vx, a.vz); m.walk += v * dt * 1.6; const s = a.grounded ? Math.sin(m.walk) * Math.min(1, v / 5) * 0.9 : 0.4; m.l.rotation.x = s; m.r.rotation.x = -s;
    m.punch = Math.max(0, (m.punch || 0) - dt * 6); m.arms.rotation.x = -a.pitch - (a.slot === 0 ? Math.sin(m.punch * 3) * 1.1 : m.punch * 0.12) + (a.reload > 0 ? 0.5 : 0) + (a.healing > 0 ? 0.8 : 0); m.setSlot(a.slot);
    m.flash = Math.max(0, (m.flash || 0) - dt * 6); m.body.scale.set(1 + m.flash * 0.12, 1 + Math.sin(m.walk * 2) * 0.015, 1 + m.flash * 0.12);
    m.jelly.visible = a.dropping; m.jelly.scale.set(1 + Math.sin(now * 0.005) * 0.06, 1 - Math.sin(now * 0.005) * 0.08, 1 + Math.sin(now * 0.005) * 0.06);
  }
  for (const q of w.crates) { let c = G.clams.get(q); if (!c) { c = art.clam(!!q.loot); c.g.position.set(q.x, q.y, q.z); c.g.rotation.y = q.x * 7; G.root.add(c.g); G.clams.set(q, c); c.open = 0; } if (q.open) { c.open += dt; c.lid.rotation.x = -0.45 - Math.min(1, c.open * 5); c.pearl.visible = false; if (c.open > 1.2) c.g.visible = false; } else c.pearl.position.y = 0.42 + Math.sin(now * 0.003 + q.x) * 0.05; }
  for (const m of G.map.values()) { const u = m.userData; if (u.grow) { u.grow = Math.max(0, u.grow - dt * 7); m.scale.setScalar(1 - u.grow * 0.8); } if (u.shake) { u.shake = Math.max(0, u.shake - dt * 5); m.rotation.z = Math.sin(u.shake * 18) * 0.05 * u.shake; } }
  bits.forEach((b, i) => { if (b.life > 0) { b.life -= dt; b.vy -= 12 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; } tmp.position.set(b.x || 0, b.y || 0, b.z || 0); tmp.rotation.set(b.life * 9, b.life * 7, 0); tmp.scale.setScalar(Math.max(0, b.life * 1.6)); tmp.updateMatrix(); bitMesh.setMatrixAt(i, tmp.matrix); }); bitMesh.instanceMatrix.needsUpdate = true;
  for (const t of tracers) if (t.visible) { t.material.opacity -= dt * 9; if (t.material.opacity <= 0) t.visible = false; }

  // camera
  if (!G.me && !G.view.alive && w.alive) G.view = w.agents.filter(a => a.alive).sort((a, b) => b.kills - a.kills)[0];
  const f = G.me || G.view, fm = G.men[f.id].g.position; let yaw = look.yaw, pitch = look.pitch, back = 4.4, side = 0.95;
  if (!G.me) { specYaw += Math.atan2(Math.sin(f.yaw - specYaw), Math.cos(f.yaw - specYaw)) * Math.min(1, dt * 2.5); yaw = specYaw; pitch = -0.25; back = 7.5; side = innerWidth > 760 && $("hud").hidden ? 2.6 : 0; }
  G.kick = Math.max(0, G.kick - dt * 6); pitch += G.kick * 0.03;
  const cp = Math.cos(pitch); Dv.set(Math.sin(yaw) * cp, Math.sin(pitch), Math.cos(yaw) * cp);
  A.set(fm.x, fm.y + 1.85, fm.z); B.set(fm.x + Math.cos(yaw) * -side - Dv.x * back, fm.y + 1.95 - Dv.y * back, fm.z + Math.sin(yaw) * side - Dv.z * back);
  if (!G.me) B.x = fm.x + Math.cos(yaw) * side - Dv.x * back, B.z = fm.z - Math.sin(yaw) * side - Dv.z * back;
  const len = A.distanceTo(B); Pv.copy(B).sub(A).divideScalar(len); const hit = w.ray(A.x, A.y, A.z, Pv.x, Pv.y, Pv.z, len + 0.3, w.solids, f, false, true); B.copy(A).addScaledVector(Pv, Math.max(0.6, Math.min(len, hit - 0.3)));
  if (G.me) cam.position.copy(B); else cam.position.lerp(B, Math.min(1, G.stamp ? dt * 5 : 1)); G.stamp = 1;
  if (G.me) cam.lookAt(Pv.copy(cam.position).add(Dv)); else cam.lookAt(Pv.set(cam.position.x + Dv.x, cam.position.y + Dv.y, cam.position.z + Dv.z));
  sky.position.copy(cam.position); sun.target.position.copy(fm); sun.position.set(fm.x + 40, fm.y + 46, fm.z + 28);
  const T = w.tide; sea.m.visible = T.r > 0.2; sea.m.position.set(T.x, 27, T.z); sea.m.scale.set(Math.max(0.1, T.r), 1, Math.max(0.1, T.r)); sea.u.t.value = now / 1000; sea.u.r.value = T.r;
  hud(dt, f); gl.render(scene, cam);
}
let hudT = 0;
function hud(dt, f) {
  if ($('hud').hidden) return; const w = G.w, T = w.tide;
  sayT -= dt; if (sayT <= 0 && $('say').textContent) $('say').textContent = '';
  G.mark = (G.mark || 0) - dt; if (G.mark <= 0) $('cross').className = ''; G.pain = Math.max(0, (G.pain || 0) - dt * 2); $('hurt').style.opacity = G.pain * 0.6;
  $('wet').style.opacity = f.alive && Math.hypot(cam.position.x - T.x, cam.position.z - T.z) > T.r ? 1 : 0;
  hudT -= dt; if (hudT > 0) return; hudT = 0.08;
  const s = Math.max(0, Math.ceil(T.left)); $('top').innerHTML = `${w.alive} divers left<span>${f.kills} taken out</span><span>${T.left > 1e6 ? 'The sea is back' : T.moving ? `Sea closing in, ${s}s` : `Sea moves in ${s}s`}</span>`;
  $('cross').hidden = !G.me || !G.me.alive;
  $('hp').firstChild.style.transform = `scaleX(${f.hp / 100})`; $('hp').lastChild.textContent = Math.ceil(f.hp); $('pl').firstChild.style.transform = `scaleX(${f.plate / 50})`;
  $('res').textContent = (G.me ? '' : nm(f) + ', ') + `${f.scrap} scrap, ${f.patches} ${f.patches === 1 ? 'patch' : 'patches'}` + (f.healing > 0 ? ', patching up' : '');
  const kit = WEAPONS.map((q, i) => `<div class="${f.slot === i ? 'on' : f.has[i] ? '' : 'no'}">${q.name}<b>${!f.has[i] ? '–' : !q.mag ? i + 1 : f.slot === i && f.reload > 0 ? '…' : f.mag[i]}</b></div>`).join(''); if (kit !== lastKit) $('kit').innerHTML = lastKit = kit;
  const c = mapC, S = 280 / 150, X = v => 140 - v * S, Y = v => 140 - v * S; // seen from above, with +z at the top
  c.fillStyle = '#0b8c93'; c.fillRect(0, 0, 280, 280); c.save(); c.beginPath(); c.arc(X(T.x), Y(T.z), Math.max(0, T.r * S), 0, 7); c.fillStyle = '#f6cd95'; c.fill(); c.restore();
  for (const q of w.solids) { c.fillStyle = q.kind === 'hull' ? '#7d4b4a' : q.kind === 'rock' ? '#a98aa3' : q.kind === 'coral' ? '#ff8a72' : '#fff'; const hx = Math.max(q.hx * S, 1.5), hz = Math.max(q.hz * S, 1.5); c.fillRect(X(q.x) - hx, Y(q.z) - hz, hx * 2, hz * 2); }
  if (T.nr > 0) { c.strokeStyle = '#34152f'; c.lineWidth = 3; c.beginPath(); c.arc(X(T.nx), Y(T.nz), T.nr * S, 0, 7); c.stroke(); }
  for (const a of w.agents) if (a.alive && (!G.me || a === f)) { c.save(); c.translate(X(a.x), Y(a.z)); c.rotate(-(a === G.me ? look.yaw : a.yaw)); c.fillStyle = art.SUITS[a.id]; c.strokeStyle = '#34152f'; c.lineWidth = 2.5; const z = a === f ? 1.5 : 0.9; c.beginPath(); c.moveTo(0, -9 * z); c.lineTo(6 * z, 7 * z); c.lineTo(-6 * z, 7 * z); c.closePath(); c.fill(); c.stroke(); c.restore(); }
}

// ---------- screens ----------
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { } } };
function show(id) {
  for (const s of ['menu', 'end', 'lab']) $(s).hidden = s !== id; const play = !id && G.mode === 'play';
  $('hud').hidden = !!id && id !== 'end'; $('touch').hidden = !(play && TOUCH); $('leave').hidden = !!id; $('watch').hidden = !!id || play; $('vit').hidden = $('kit').hidden = id === 'end' || (!id && TOUCH && !play);
  if (id && document.pointerLockElement) document.exitPointerLock();
  $('leave').textContent = play ? 'Leave match' : 'Menu';
}
let meta = [], lastBrain = '';
const fillSkill = () => { const had = $('skill').value; $('skill').replaceChildren(...meta.map(s => new Option(s.name, s.id))); if (T.matches > 0) $('skill').append(new Option('Your own trained brain', 'live')); $('skill').value = had || store.get('lowtide-skill') || meta.at(-1).id; if (!$('skill').value) $('skill').value = meta.at(-1).id; note(); };
const note = () => { const s = meta.find(m => m.id === $('skill').value); $('note').textContent = s ? s.note : `Your brain, after ${T.matches.toLocaleString()} practice matches in this browser.`; };
$('skill').onchange = () => { store.set('lowtide-skill', $('skill').value); note(); begin('watch', $('skill').value); };
const start = b => { lastBrain = b; wake(); begin('play', b); show(null); if (!TOUCH) grab(); };
$('play').onclick = () => start($('skill').value); $('again').onclick = () => start(lastBrain);
$('spec').onclick = () => { wake(); begin('watch', $('skill').value); show(null); };
const home = () => { fillSkill(); if (G.mode === 'play') begin('watch', $('skill').value); show('menu'); };
$('leave').onclick = $('menuB').onclick = home;
const hop = d => { const l = G.w.agents.filter(a => a.alive); if (l.length) { G.view = l[(l.indexOf(G.view) + d + l.length) % l.length]; G.stamp = 0; } }; $('next').onclick = () => hop(1); $('prev').onclick = () => hop(-1);
function finish() {
  const m = G.me, won = m.place === 1; $('endT').textContent = won ? 'Last diver standing' : `You placed ${m.place} of 12`;
  $('endP').textContent = `You took out ${m.kills} and dealt ${Math.round(m.dealt)} damage. ` + (won ? 'The bots will want another go.' : m.tideHurt > 60 ? 'Watch the dark ring on the map: it shows where the dry ground will be next.' : m.built < 2 ? 'A quick wall with Q stops the first shots and buys time to aim.' : 'Clams dropped by fallen divers hold their whole kit.');
  sfx(won ? 400 : 300, won ? 1400 : 90, 0.8, 0.2, 'sine'); show('end');
}

// ---------- live training ----------
const T = { on: false, matches: 0, hist: [], pi: null, vf: null, pool: [], ws: [], opt: { lr: 6e-4 } };
function resetBrain() { const r = Math.random; T.pi = newPolicy(r).p; T.vf = newValue(r).p; T.pool = [T.pi.slice()]; T.matches = 0; T.hist = []; T.gen = (T.gen || 0) + 1; live.p.set(T.pi); }
resetBrain();
try { const s = JSON.parse(store.get('lowtide-brain')); if (s && unpack(s.pi).length === T.pi.length) { T.pi = unpack(s.pi); T.vf = unpack(s.vf); T.matches = s.matches; T.hist = s.hist; T.pool = [T.pi.slice()]; live.p.set(T.pi); } } catch { }
async function trainLoop() {
  if (T.busy) return; T.busy = true;
  try {
    if (!T.ws.length) { const n = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1)); for (let i = 0; i < n; i++) { const q = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); q.postMessage({ seed: (Math.random() * 1e9) | 0 }); T.ws.push(q); } }
    let since = 0;
    while (T.on) {
      const gen = T.gen, out = await Promise.all(T.ws.map(q => new Promise((ok, no) => { q.onmessage = e => ok(e.data); q.onerror = no; q.postMessage({ pi: T.pi, vf: T.vf, matches: 1, pool: T.pool, opt: T.opt }); })));
      if (gen !== T.gen) continue;
      average(out.map(o => o.pi), T.pi); average(out.map(o => o.vf), T.vf); live.p.set(T.pi); const S = total(out.map(o => o.S)); T.matches += S.m;
      T.hist.push([T.matches, S.dealt / S.n, S.shots ? S.hits / S.shots : 0]); if (T.hist.length > 400) T.hist = T.hist.filter((_, i) => i % 2);
      if (++since % 20 === 0) { T.pool.push(T.pi.slice()); if (T.pool.length > 6) T.pool.shift(); } if (since % 5 === 0) saveBrain(); labDraw();
    }
  } catch (e) { console.error(e); T.on = false; T.ws.forEach(q => q.terminate()); T.ws = []; $('tip').textContent = 'Training could not start in this browser.'; }
  T.busy = false; saveBrain(); $('tGo').textContent = T.on ? 'Pause' : T.matches ? 'Keep training' : 'Start training';
}
const saveBrain = () => { if (T.matches) store.set('lowtide-brain', JSON.stringify({ pi: pack(T.pi), vf: pack(T.vf), matches: T.matches, hist: T.hist })); };
$('train').onclick = () => { show('lab'); begin('watch', 'live'); labDraw(); };
$('tGo').onclick = () => { T.on = !T.on; $('tGo').textContent = T.on ? 'Pause' : 'Keep training'; $('tip').textContent = T.on ? 'Playing the first matches…' : ''; if (T.on) trainLoop(); };
$('tNew').onclick = () => { if ($('tNew').dataset.sure || !T.matches) { delete $('tNew').dataset.sure; $('tNew').textContent = 'Start over'; resetBrain(); try { localStorage.removeItem('lowtide-brain'); } catch { } labDraw(); begin('watch', 'live'); } else { $('tNew').dataset.sure = 1; $('tNew').textContent = 'Erase it?'; setTimeout(() => { delete $('tNew').dataset.sure; $('tNew').textContent = 'Start over'; }, 3000); } };
$('tFight').onclick = () => { T.on = false; start('live'); }; $('tBack').onclick = () => { T.on = false; home(); };
let plotX = null;
function labDraw(hover = null) {
  if ($('lab').hidden) return; const H = T.hist, sm = i => { let s = 0, n = 0; for (let j = Math.max(0, i - 6); j <= i; j++) { s += H[j][1]; n++; } return s / n; };
  const L = H.at(-1); $('sM').textContent = T.matches.toLocaleString(); $('sD').textContent = L ? Math.round(sm(H.length - 1)) : '–'; $('sA').textContent = L ? Math.round(L[2] * 100) + '%' : '–';
  const v = $('plot'), W = v.clientWidth, h = v.clientHeight, l = 34, r = 10, b = 22, t = 10, top = Math.max(100, Math.ceil(Math.max(0, ...H.map((_, i) => sm(i))) / 50) * 50), mx = Math.max(20, T.matches);
  const X = m => l + (m / mx) * (W - l - r), Y = d => h - b - (d / top) * (h - b - t); plotX = { l, r, W, mx };
  let s = [0, top / 2, top].map(d => `<line x1="${l}" x2="${W - r}" y1="${Y(d)}" y2="${Y(d)}" stroke="#34152f" stroke-opacity="${d ? 0.13 : 0.45}"/><text x="${l - 7}" y="${Y(d) + 4}" text-anchor="end">${d}</text>`).join('') + `<text x="${l}" y="${h - 4}">0</text><text x="${W - r}" y="${h - 4}" text-anchor="end">${mx} matches</text>`;
  if (H.length > 1) s += `<path d="M${H.map((p, i) => X(p[0]).toFixed(1) + ' ' + Y(sm(i)).toFixed(1)).join('L')}" fill="none" stroke="#087f86" stroke-width="2.5" stroke-linejoin="round"/>`;
  if (hover !== null && H[hover]) { s += `<line x1="${X(H[hover][0])}" x2="${X(H[hover][0])}" y1="${t}" y2="${h - b}" stroke="#34152f" stroke-opacity=".5"/><circle cx="${X(H[hover][0])}" cy="${Y(sm(hover))}" r="5" fill="#087f86" stroke="#fff3e2" stroke-width="2"/>`; $('tip').textContent = `After ${H[hover][0]} matches: ${Math.round(sm(hover))} damage per diver`; }
  else $('tip').textContent = H.length ? 'Smoothed over the last few rounds. Each round teaches the brain once.' : T.on ? 'Playing the first matches…' : 'Expect visible progress after a few minutes on a laptop.';
  v.innerHTML = `<g font-size="13" font-family="Rubik,sans-serif" fill="#34152f">${s}</g>`;
}
$('plot').addEventListener('pointermove', e => { if (!plotX || !T.hist.length) return; const m = (e.offsetX - plotX.l) / (plotX.W - plotX.l - plotX.r) * plotX.mx; let b = 0; T.hist.forEach((p, i) => { if (Math.abs(p[0] - m) < Math.abs(T.hist[b][0] - m)) b = i; }); labDraw(b); });
$('plot').addEventListener('pointerleave', () => labDraw());

// ---------- go ----------
const file = await fetch(new URL('./brains.json', import.meta.url)).then(r => { if (!r.ok) throw 0; return r.json(); }).catch(() => null);
if (!file) $('note').textContent = 'The bots did not load. Check the connection and reload.';
else {
  for (const s of file.stages) { const n = newPolicy(null); n.p.set(unpack(s.pi)); brains[s.id] = n; } meta = file.stages;
  fillSkill(); for (const b of ['play', 'spec', 'train']) $(b).disabled = false; if (T.matches) $('tGo').textContent = 'Keep training';
  begin('watch', $('skill').value); requestAnimationFrame(t => { last = t; frame(t); });
}
window.lowtide = { get G() { return G; }, T, look, keys, mouse, start }; // for the browser test
