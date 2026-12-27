{
const { Engine, Bodies, Body, Composite, Constraint, Query, Events, Detector } = Matter;
const $ = id => document.getElementById(id), cv = $('world'), ctx = cv.getContext('2d');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a, b) => a + Math.random() * (b - a);
const wrap = a => { a %= TAU; return a > Math.PI ? a - TAU : a < -Math.PI ? a + TAU : a; };
const rot = (x, y, a) => ({ x: x * Math.cos(a) - y * Math.sin(a), y: x * Math.sin(a) + y * Math.cos(a) });
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const WORLD = 1800, STEP = 1000 / 60, MAXE = 90;

/* ---------- Catalogue ---------- */
// shape: w,h or r. grip/tip: distance along the item. use: what activating it does.
const DEF = {
  knife: { cat: 'melee', name: 'Knife', w: 58, h: 9, m: 'metal', sharp: 1.3, stab: 1, grip: -17 },
  cleaver: { cat: 'melee', name: 'Cleaver', w: 58, h: 24, m: 'metal', sharp: 2.4, grip: -18 },
  sword: { cat: 'melee', name: 'Sword', w: 95, h: 9, m: 'metal', sharp: 2, stab: 1, grip: -38 },
  fork: { cat: 'melee', name: 'Garden fork', w: 110, h: 18, m: 'metal', sharp: 1.6, stab: 1, grip: -14 },
  axe: { cat: 'melee', name: 'Axe', w: 72, h: 26, m: 'metal', sharp: 2.8, grip: -26 },
  bat: { cat: 'melee', name: 'Bat', w: 76, h: 15, m: 'wood', blunt: 1.8, grip: -30 },
  pan: { cat: 'melee', name: 'Frying pan', w: 68, h: 20, m: 'metal', blunt: 2.2, grip: -26 },
  pistol: { cat: 'guns', name: 'Pistol', w: 38, h: 22, m: 'metal', grip: -10, tip: 20, gun: { dmg: 34, cd: 14, n: 1, sp: .015, kick: 2 } },
  shotgun: { cat: 'guns', name: 'Shotgun', w: 90, h: 17, m: 'metal', grip: -18, tip: 46, gun: { dmg: 22, cd: 42, n: 7, sp: .13, kick: 6 } },
  rifle: { cat: 'guns', name: 'Rifle', w: 88, h: 24, m: 'metal', grip: -14, tip: 46, gun: { dmg: 24, cd: 5, n: 1, sp: .035, kick: 1.6 }, auto: 1 },
  bazooka: { cat: 'guns', name: 'Bazooka', w: 94, h: 24, m: 'metal', grip: -2, tip: 52, launch: 1 },
  flamer: { cat: 'guns', name: 'Flamethrower', w: 72, h: 26, m: 'metal', grip: -12, tip: 38, cone: 'fire', on: 1 },
  freezer: { cat: 'guns', name: 'Freeze ray', w: 68, h: 26, m: 'metal', grip: -10, tip: 36, cone: 'ice', on: 1 },
  hose: { cat: 'guns', name: 'Extinguisher', w: 66, h: 22, m: 'metal', grip: -10, tip: 34, cone: 'wet', on: 1 },
  grenade: { cat: 'boom', name: 'Grenade', r: 13, m: 'metal', grip: 0, fuse: 180, boom: [170, 90] },
  dynamite: { cat: 'boom', name: 'Dynamite', w: 40, h: 19, m: 'wood', grip: 0, fuse: 240, boom: [240, 130] },
  mine: { cat: 'boom', name: 'Landmine', w: 46, h: 14, m: 'metal', mine: 1, on: 1, boom: [180, 110] },
  barrel: { cat: 'boom', name: 'Fuel barrel', w: 38, h: 56, m: 'metal', hp: 45, boom: [260, 120], fuse: 60, fire: 1 },
  melon: { cat: 'boom', name: 'Melon bomb', r: 27, m: 'fruit', fuse: 300, boom: [460, 260] },
  crate: { cat: 'build', name: 'Crate', w: 50, h: 50, m: 'wood', hp: 70 },
  plank: { cat: 'build', name: 'Plank', w: 130, h: 14, m: 'wood', hp: 80 },
  stone: { cat: 'build', name: 'Stone', w: 52, h: 52, m: 'stone' },
  girder: { cat: 'build', name: 'Girder', w: 140, h: 18, m: 'metal' },
  glass: { cat: 'build', name: 'Glass pane', w: 12, h: 84, m: 'glass', hp: 14 },
  ball: { cat: 'build', name: 'Beach ball', r: 19, m: 'rubber' },
  tire: { cat: 'build', name: 'Tyre', r: 22, m: 'tyre' },
  anvil: { cat: 'build', name: 'Anvil', w: 60, h: 34, m: 'heavy' },
  cart: { cat: 'machines', name: 'Garden truck', w: 138, h: 26, m: 'metal', on: 1 },
  thruster: { cat: 'machines', name: 'Thruster', w: 52, h: 25, m: 'metal', on: 1, tip: -28 },
  motor: { cat: 'machines', name: 'Motor wheel', r: 25, m: 'tyre', on: 1 },
  saw: { cat: 'machines', name: 'Saw blade', r: 28, m: 'metal', on: 1, sharp: 1.2 },
  fan: { cat: 'machines', name: 'Leaf blower', w: 42, h: 46, m: 'metal', on: 1, tip: 22, cone: 'wind' },
  magnet: { cat: 'machines', name: 'Magnet', w: 46, h: 46, m: 'heavy', on: 1, tip: 24 },
  tesla: { cat: 'machines', name: 'Tesla coil', w: 40, h: 60, m: 'heavy', on: 1 },
  heal: { cat: 'syringes', name: 'Fertiliser', dose: 'heal' }, revive: { cat: 'syringes', name: 'Reviver', dose: 'revive' },
  poison: { cat: 'syringes', name: 'Weedkiller', dose: 'poison' }, frost: { cat: 'syringes', name: 'Frost', dose: 'frost' },
  hot: { cat: 'syringes', name: 'Hot sauce', dose: 'hot' }, fizz: { cat: 'syringes', name: 'Fizz', dose: 'fizz' },
  shard: { name: 'Glass shard', w: 17, h: 15, m: 'glass', sharp: .6 }, splinter: { name: 'Splinter', w: 42, h: 9, m: 'wood' },
  rocket: { name: 'Rocket', w: 32, h: 10, m: 'metal', boom: [210, 130] }
};
for (const k in DEF) { const d = DEF[k]; if (d.dose) Object.assign(d, { w: 40, h: 10, m: 'plastic', grip: -14, stab: 0 }); }
for (const k in VEG) DEF[k] = { cat: 'veg', name: VEG[k].name, veg: VEG[k] };
const MAT = { metal: { density: .0024, friction: .5 }, wood: { density: .0009, friction: .6, burn: 1 }, stone: { density: .0026, friction: .8 }, glass: { density: .0014, friction: .3 }, rubber: { density: .0002, restitution: .85, friction: .6 }, tyre: { density: .0012, friction: 1.2, restitution: .3 }, heavy: { density: .006, friction: .7 }, fruit: { density: .0012, friction: .5 }, plastic: { density: .0008, friction: .4 } };
const CATS = [['veg', 'Vegetables'], ['melee', 'Melee'], ['guns', 'Guns'], ['boom', 'Explosives'], ['build', 'Blocks'], ['machines', 'Machines'], ['syringes', 'Syringes']];

/* ---------- World ---------- */
const engine = Engine.create({ positionIterations: 8, velocityIterations: 6, constraintIterations: 5 }), world = engine.world;
let ents = [], joints = [], parts = [], decals = [], bolts = [], undo = [], later = [], nextId = 1, tick = 0, noHit = new Set();
let map = 'chamber', gravity = 1, juice = true, sound = true, paused = false, slow = false, shake = 0, flash = 0, tool = 'hand', sel = null, cat = 'veg';
const cam = { x: 0, y: -170, z: 1 };
const wall = (x, y, w, h) => Bodies.rectangle(x, y, w, h, { isStatic: true, friction: .8 });
Composite.add(world, [wall(0, 300, 6000, 600), wall(-WORLD - 300, -1500, 600, 5000), wall(WORLD + 300, -1500, 600, 5000), wall(0, -3200, 6000, 600)]);
const PROP = { garden: { x: -620, w: 200, h: 34 }, kitchen: { x: 620, w: 220, h: 80 } };
let prop = null;
const pairKey = (a, b) => a < b ? a * 1e6 + b : b * 1e6 + a;
// `gentle` is an item being carried slowly to a hand: it should not shove its new owner.
let gentle = 0, pull = null; // `ghost` marks a berserker's blade, which slides in and out of bodies instead of pushing them
Detector.canCollide = (a, b) => !(a.ghost && b.veg || b.ghost && a.veg) && !(gentle && (a.eid === gentle && b.veg || b.eid === gentle && a.veg)) && !(a.eid && b.eid && (a.eid === b.eid || noHit.has(pairKey(a.eid, b.eid)))) && (a.category & b.mask) !== 0 && (b.category & a.mask) !== 0;
const reindex = () => { noHit = new Set(joints.filter(j => j.b && (j.kind === 'weld' || j.kind === 'hold' || j.kind === 'stick')).map(j => pairKey(j.a.e.id, j.b.e.id))); };
const bodiesOf = () => ents.flatMap(e => e.b);
const isVeg = e => !!(e && e.def.veg), alive = e => isVeg(e) && e.hp > 0;
const part = (e, k) => e.b.find(b => b.k === k);

function link(a, b, pa, pb, stiffness = .9, length = 0, damping = 0) {
  const c = Constraint.create({ bodyA: a, bodyB: b || undefined, pointA: { x: pa.x - a.position.x, y: pa.y - a.position.y }, pointB: b ? { x: pb.x - b.position.x, y: pb.y - b.position.y } : { x: pb.x, y: pb.y }, stiffness, length, damping });
  Composite.add(world, c); return c;
}
function ends(c) {
  const f = (b, p, a0) => { if (!b) return p; const r = rot(p.x, p.y, b.angle - a0); return { x: b.position.x + r.x, y: b.position.y + r.y }; };
  return [f(c.bodyA, c.pointA, c.angleA), f(c.bodyB, c.pointB, c.angleB)];
}
const WELD = [.4, 0]; // stiffer welds become unstable when a spring pulls on them
function join(kind, a, b, pa, pb = pa) {
  if (b === a) return null;
  const cs = [], len = Math.hypot(pa.x - pb.x, pa.y - pb.y);
  if (kind === 'rope') cs.push(link(a, b, pa, pb, .5, Math.max(len, 20)));
  else if (kind === 'spring') cs.push(link(a, b, pa, pb, .012, Math.max(len * .8, 30), .03));
  else { const o = 16; cs.push(link(a, b, { x: pa.x - o, y: pa.y }, { x: pa.x - o, y: pa.y }, WELD[0], 0, WELD[1]), link(a, b, { x: pa.x + o, y: pa.y }, { x: pa.x + o, y: pa.y }, WELD[0], 0, WELD[1])); }
  const j = { id: nextId++, kind, a, b, cs, len }; joints.push(j); reindex(); return j;
}
function unjoin(j) { for (const c of j.cs) Composite.remove(world, c); joints = joints.filter(x => x !== j); reindex(); }

/* ---------- Things ---------- */
// name, w, h, y from the feet, parent, joint height
const LIMBS = [['uarm1', 9, 26, -90, 'torso', -101], ['larm1', 9, 26, -66, 'uarm1', -78], ['uleg1', 11, 30, -46, 'torso', -61], ['lleg1', 11, 32, -16, 'uleg1', -31], ['uleg2', 11, 30, -46, 'torso', -61], ['lleg2', 11, 32, -16, 'uleg2', -31], ['torso', 25, 46, -84], ['head', 0, 0, -124, 'torso', -107], ['uarm2', 9, 26, -90, 'torso', -101], ['larm2', 9, 26, -66, 'uarm2', -78]];
function make(type, x, y, o = {}) {
  const def = DEF[type]; if (!def) return null;
  const e = { id: o.id || nextId++, type, def, b: [], limbs: [], flip: o.flip || 1, on: false, cd: 0, fuse: 0, hp: def.hp || 0 };
  const add = (b, k) => { b.e = e; b.k = k; b.fire = 0; b.char = 0; b.ice = false; b.shock = 0; b.spots = []; b.hp = 100; b.bleed = 0; b.collisionFilter = { category: 1, mask: 0xffffffff, group: 0, eid: e.id, veg: !!def.veg }; b.px = b.position.x; b.py = b.position.y; b.pa = b.angle; e.b.push(b); return b; };
  if (def.veg) {
    Object.assign(e, { hp: 100, blood: 100, pain: 0, pulse: 72, flinch: 0, throes: 0, ko: 0, up: 1, touch: 0, mode: 'stand', swing: 0, tears: 0, stuck: 0 });
    const f = y + 72;
    for (const [k, w, h, oy] of LIMBS) add(k === 'head' ? Bodies.circle(x, f + oy, 19, { density: .001, friction: .5, frictionAir: .012 }) : Bodies.rectangle(x, f + oy, w, h, { density: .0014, friction: .9, frictionAir: .012, chamfer: { radius: w * .4 } }), k);
    for (const [k, , , , p, jy] of LIMBS) if (p) { const c = link(part(e, p), part(e, k), { x, y: f + jy }, { x, y: f + jy }, .95); c.child = k; e.limbs.push({ c, p: part(e, p), k: part(e, k), rel: 0 }); }
  } else {
    const m = MAT[def.m], opt = { ...m, frictionAir: .008 };
    add(def.r ? Bodies.circle(x, y, def.r, opt) : Bodies.rectangle(x, y, def.w, def.h, opt), 'body');
    if (type === 'cart') for (const s of [-42, 44]) { const w = add(Bodies.circle(x + s, y + 17, 18, { ...MAT.tyre }), 'wheel'); link(e.b[0], w, w.position, w.position, .7); e.limbs.push({ c: null, k: w }); }
  }
  if (type === 'cart') e.limbs = [];
  ents.push(e); Composite.add(world, e.b);
  return e;
}
function remove(e) {
  if (!ents.includes(e)) return;
  for (const j of joints.filter(j => j.a.e === e || j.b?.e === e)) unjoin(j);
  for (const c of Composite.allConstraints(world)) if (c.bodyA?.e === e || c.bodyB?.e === e) Composite.remove(world, c);
  Composite.remove(world, e.b); ents = ents.filter(x => x !== e);
  if (sel?.e === e) select(null);
  if (drag?.b?.e === e) endDrag();
}
function dropPart(b) {
  const e = b.e; if (e.b.length < 2) return remove(e);
  for (const j of joints.filter(j => j.a === b || j.b === b)) unjoin(j);
  for (const l of e.limbs.filter(l => l.k === b || l.p === b)) cut(l);
  Composite.remove(world, b); e.b = e.b.filter(x => x !== b);
  if (sel === b) select(null); if (drag?.b === b) endDrag();
}
function cut(l) {
  const e = l.k.e; if (!e.limbs.includes(l)) return;
  const [p] = ends(l.c); Composite.remove(world, l.c); e.limbs = e.limbs.filter(x => x !== l);
  l.p.bleed = Math.max(l.p.bleed, 800); l.k.bleed = Math.max(l.k.bleed, 160); e.pain = Math.min(100, e.pain + 45); e.flinch = 200;
  splat(p.x, p.y, e.def.veg.juice, 14, 5); noise(.12, 900, .2);
  if (l.k.k === 'head') kill(e);
}
// Which parts are still joined to the torso?
function whole(e) { const s = new Set([part(e, 'torso')]); for (let i = 0; i < 3; i++) for (const l of e.limbs) if (s.has(l.p)) s.add(l.k); return s; }
const holds = e => joints.filter(j => j.kind === 'hold' && j.b.e === e);
const holder = e => joints.find(j => j.kind === 'hold' && j.a.e === e)?.b.e;
const handOf = b => { const r = rot(0, 13, b.angle); return { x: b.position.x + r.x, y: b.position.y + r.y }; };
function freeHand(e, p, reach) {
  if (e.def.grip === undefined || holder(e)) return null;
  let best = null;
  for (const v of ents) if (alive(v)) { const w = whole(v); for (const k of ['larm2', 'larm1']) { const b = part(v, k); if (!b || !w.has(b) || joints.some(j => j.kind === 'hold' && j.b === b)) continue; const h = handOf(b), d = Math.hypot(h.x - p.x, h.y - p.y); if (d < reach) { reach = d; best = b; } } }
  return best;
}
function grab(e, b) {
  const i = e.b[0], v = b.e; e.flip = v.face || 1;
  for (const j of joints.filter(j => j.kind === 'stick' && j.a === i)) unjoin(j);
  Body.setAngle(i, b.angle + Math.PI / 2 * e.flip); Body.setVelocity(i, b.velocity); Body.setAngularVelocity(i, 0);
  const h = handOf(b), r = rot(e.def.grip * e.flip, 0, i.angle); Body.setPosition(i, { x: h.x - r.x, y: h.y - r.y });
  join('hold', i, b, h); v.up = Math.max(v.up, .4); tone(300, 520, .07, 'triangle', .12);
}

/* ---------- Damage ---------- */
const TOUGH = 3.6; // raise to make every vegetable harder to hurt
function kill(e) { if (e.hp > -1 && !e.dead) { e.dead = true; e.throes = e.b.some(b => b.k === 'head') ? 170 : 60; e.hp = Math.min(e.hp, 0); e.rage = false; for (const j of holds(e)) unjoin(j); if (sel?.e === e) refresh(); } }
function hurt(b, amt, p, bleed) {
  const e = b.e; if (!isVeg(e) || amt < 1 || !e.b.includes(b)) return;
  amt /= e.def.veg.tough * TOUGH;
  const was = e.hp > 0; b.hp -= amt; e.hp = Math.max(-1, e.hp - amt * (b.k === 'head' ? .9 : b.k === 'torso' ? .65 : .3));
  if (amt > 8) e.rage ? (amt > 30 && (e.ko = Math.max(e.ko, 25))) : reel(e, b, amt);
  e.pain = Math.min(100, e.pain + amt * .9);
  if (amt > 20 && !bleed && !b.broken && /arm|leg/.test(b.k) && Math.random() < amt / 60) { b.broken = true; noise(.05, 3800, .4); tone(240, 90, .06, 'square', .14); if (e === sel?.e) refresh(); }
  if (bleed) b.bleed = Math.max(b.bleed, amt * 9);
  if (amt > 4 && p) { splat(p.x, p.y, e.def.veg.juice, Math.min(16, 2 + amt / 5), 2 + amt / 25); spot(b, p, e.def.veg.juice, clamp(amt / 6, 2, 7)); }
  if (e.type === 'chili' && amt > 12) b.fire = 200;
  if (e.type === 'onion' && amt > 8) for (const o of ents) if (alive(o) && o !== e && Math.abs(o.b[0].position.x - b.position.x) < 380) o.tears = 420;
  if (b.hp < -70) later.push(() => burst(b));
  else if (b.hp <= 0 && amt > 16) { const l = e.limbs.find(l => l.k === b); if (l && Math.random() < .25) later.push(() => cut(l)); }
  if (was && e.hp <= 0) later.push(() => kill(e));
}
// Light hits stagger, heavy ones drop. The free hand goes to the wound.
function reel(e, b, amt) {
  e.flinch = Math.max(e.flinch, 40 + amt * 4); const heavy = amt > 38 || b.k === 'head' && amt > 20 || e.pain > 80;
  if (heavy) { e.ko = Math.max(e.ko, Math.min(420, 60 + amt * 3)); e.up = 0; } else e.up = Math.min(e.up, .4);
}
function burst(b) {
  const e = b.e; if (!e.b.includes(b)) return;
  const v = e.def.veg, p = b.position;
  splat(p.x, p.y, v.juice, 26, 8);
  for (let i = 0; i < 9; i++) parts.push({ x: p.x + rnd(-8, 8), y: p.y + rnd(-8, 8), vx: b.velocity.x + rnd(-5, 5), vy: b.velocity.y + rnd(-8, 1), r: rnd(3, 7), c: b.k === 'head' || b.k === 'torso' ? v.skin : v.limb, life: 200, max: 200, g: .3, t: 'chunk', a: rnd(0, 6), va: rnd(-.2, .2) });
  noise(.22, 500, .4); if (b.k === 'head' || b.k === 'torso') kill(e);
  dropPart(b);
}
function spot(b, p, c, r) { if (!juice) return; const q = rot(p.x - b.position.x, p.y - b.position.y, -b.angle), s = b.size || (b.size = b.circleRadius || 11); b.spots.push({ x: clamp(q.x, -s, s), y: clamp(q.y, -s * 1.6, s * 1.6), r, c }); if (b.spots.length > 9) b.spots.shift(); }
function splat(x, y, c, n, sp, dx = 0, dy = 0) { if (!juice) return; for (let i = 0; i < n; i++) parts.push({ x, y, vx: rnd(-sp, sp) + dx * rnd(.2, 1), vy: rnd(-sp * 1.2, sp * .4) + dy * rnd(.2, 1), r: rnd(1.4, 3.8), c, life: 90, max: 90, g: .3, t: 'juice' }); }
function puff(x, y, vx, vy, r, c, life, t = 'smoke', g = -.02) { parts.push({ x, y, vx, vy, r, c, life, max: life, g, t }); }
function smash(e) {
  if (!ents.includes(e)) return; const b = e.b[0], p = { ...b.position }, a = b.angle, v = b.velocity, bits = e.def.m === 'glass' ? 'shard' : 'splinter', L = e.type === 'crate' ? 18 : (Math.max(e.def.w, e.def.h) / 2 - 14);
  remove(e); noise(.2, bits === 'shard' ? 5200 : 700, .3);
  for (const s of [-1, 0, 1]) { if (ents.length > MAXE + 20) break; const q = e.def.w > e.def.h ? rot(s * L, 0, a) : rot(e.type === 'crate' ? s * 8 : 0, s * L, a), n = make(bits, p.x + q.x, p.y + q.y); Body.setAngle(n.b[0], a + (bits === 'shard' ? rnd(0, 6) : e.type === 'crate' ? rnd(-.4, .4) : 0)); Body.setVelocity(n.b[0], { x: v.x + rnd(-2, 2), y: v.y + rnd(-3, 1) }); }
}
function explode(x, y, R, pow) {
  shake = calm ? 0 : Math.min(26, shake + pow / 9); flash = calm ? 0 : Math.min(.7, flash + pow / 300);
  noise(.9, 260, .8); tone(110, 30, .7, 'sine', .6);
  parts.push({ x, y, vx: 0, vy: 0, r: R * .55, c: '#fff6d0', life: 16, max: 16, g: 0, t: 'ring' });
  for (let i = 0; i < 26; i++) { const a = rnd(0, TAU), s = rnd(1, R / 26); puff(x, y, Math.cos(a) * s, Math.sin(a) * s, rnd(9, R / 9), ['#fff0a0', '#ffb52e', '#ff6a1c'][i % 3], rnd(18, 38), 'fire', -.03); puff(x, y, Math.cos(a) * s * .6, Math.sin(a) * s * .6 - 1, rnd(10, R / 8), '#4a4450', rnd(50, 95)); }
  if (y > -50) decals.push({ x, r: R * .28, c: '#1d1518', a: .5 });
  for (const b of bodiesOf()) {
    const dx = b.position.x - x, dy = b.position.y - y, d = Math.hypot(dx, dy) || 1; if (d > R) continue;
    const k = 1 - d / R, s = pow * .24 * k / Math.sqrt(Math.max(.6, b.mass));
    if (!b.isStatic) { Body.setVelocity(b, { x: b.velocity.x + dx / d * s, y: b.velocity.y + dy / d * s - s * .25 }); Body.setAngularVelocity(b, b.angularVelocity + rnd(-.2, .2) * k); }
    if (isVeg(b.e)) { hurt(b, pow * k * 1.1, b.position, true); if (k > .6) b.char = Math.min(.7, b.char + .3); if (k > .5 && Math.random() < .3) ignite(b); const l = b.e.limbs.find(l => l.k === b); if (l && k > .55 && Math.random() < k * pow / 480) cut(l); }
    else { if (b.e.def.boom && b.e.id && !b.e.done) b.e.fuse = b.e.fuse ? Math.min(b.e.fuse, 8) : Math.round(rnd(4, 14)); if (b.e.def.hp && !b.e.def.boom) { b.e.hp -= pow * k * 1.3; if (b.e.hp <= 0) { const e = b.e; later.push(() => smash(e)); } } }
  }
}
function detonate(e) { if (e.done) return; e.done = true; const { x, y } = e.b[0].position, [r, p] = e.def.boom; const wasFire = e.def.fire; if (e.type === 'melon') splat(x, y, '#ff4d5e', 90, 16); remove(e); explode(x, y, r, p); if (wasFire) for (const b of bodiesOf()) if (Math.hypot(b.position.x - x, b.position.y - y) < r * .8) ignite(b); }
function ignite(b, t = 380) { if (b.e.type === 'chili' && b.hp > 0 && isVeg(b.e)) { b.fire = Math.max(b.fire, 90); return; } if (b.ice) { b.ice = false; return; } if (!b.fire && (isVeg(b.e) || MAT[b.e.def.m]?.burn || b.e.def.boom)) b.fire = t; }
function chill(b) { b.fire = 0; if (!b.ice) { b.ice = true; tone(1800, 2600, .05, 'sine', .04); if (isVeg(b.e)) for (const l of b.e.limbs) if (l.k === b || l.p === b) l.rel = wrap(l.k.angle - l.p.angle); } }
function zap(b, n) { if (isVeg(b.e)) { b.shock = 14; if (b.e.type === 'potato') { b.e.hp = Math.min(100, b.e.hp + (b.e.hp > 0 ? n : 0)); b.hp = Math.min(100, b.hp + n); } else { hurt(b, n, null, false); b.e.ko = Math.max(b.e.ko, 40); b.e.up = 0; } } if (b.e.def.boom && !b.e.fuse) b.e.fuse = 20; }
function dose(e, v) {
  if (e.used) return; e.used = true; const k = e.def.dose; tone(700, 1100, .12, 'sine', .15);
  if (k === 'heal' || k === 'revive') { if (k === 'revive' || v.hp > 0) { if (whole(v).has(part(v, 'head'))) { v.hp = 100; v.dead = false; v.throes = 0; v.ko = 20; v.mode = 'stand'; v.blood = 100; v.pain = 0; v.flinch = 0; } } v.poison = 0; for (const b of v.b) { b.hp = 100; b.broken = false; b.bleed = 0; b.fire = 0; b.ice = false; b.spots = []; b.char = 0; } }
  if (k === 'poison') v.poison = 1; if (k === 'frost') v.b.forEach(chill); if (k === 'hot') v.b.forEach(b => { b.ice = false; b.fire = 420; }); if (k === 'fizz') v.fizz = !v.fizz;
  for (let i = 0; i < 14; i++) puff(v.b[6]?.position.x ?? v.b[0].position.x, v.b[0].position.y, rnd(-2, 2), rnd(-2, 1), rnd(2, 5), { heal: '#6fe07a', revive: '#ffe27a', poison: '#a860dc', frost: '#bdeaff', hot: '#ff7a3c', fizz: '#ffb3da' }[k], 45);
  later.push(() => remove(e)); if (sel?.e === v) refresh();
}

/* ---------- Using things ---------- */
const tipOf = e => { const b = e.b[0], r = rot((e.def.tip || 0) * e.flip, -3, b.angle), d = rot(e.flip, 0, b.angle); return { x: b.position.x + r.x, y: b.position.y + r.y, dx: d.x, dy: d.y }; };
function use(e, held) {
  if (!e || !ents.includes(e)) return; const d = e.def;
  if (isVeg(e)) {
    const h = holds(e); if (h.length && alive(e)) { h.forEach(j => use(j.a.e, held)); return; }
    if (!held && alive(e)) { pose(e); } return;
  }
  if (held && !d.auto) return;
  const v = holder(e);
  if (d.gun) { if (e.cd <= 0) shoot(e, v); }
  else if (d.launch) { if (e.cd <= 0) { e.cd = 50; const t = tipOf(e), r = make('rocket', t.x + t.dx * 20, t.y + t.dy * 20, { flip: e.flip }); r.owner = v?.id || e.id; r.on = true; r.age = 0; r.b[0].collisionFilter.own = 1; Body.setAngle(r.b[0], e.b[0].angle); Body.setVelocity(r.b[0], { x: t.dx * 15, y: t.dy * 15 }); push(e.b[0], -t.dx * 4, -t.dy * 4); noise(.4, 700, .4); } }
  else if (d.on) { e.on = !e.on; tone(e.on ? 260 : 420, e.on ? 420 : 240, .08, 'square', .06); if (e.type === 'cart' && e.on) e.b.forEach(b => Body.setStatic(b, false)); }
  else if (d.fuse) { e.fuse = e.fuse || d.fuse; tone(900, 900, .05, 'square', .08); }
  else if (d.dose) { const b = bodiesOf().find(b => isVeg(b.e) && b.e !== v && Math.hypot(b.position.x - e.b[0].position.x, b.position.y - e.b[0].position.y) < 60); if (b) dose(e, b.e); else if (v) v.swing = WINDUP; }
  else if (d.grip !== undefined && v) { v.swing = WINDUP; noise(.1, 1500, .08); }
  refresh();
}
function pose(e) { if (e.rage) return setRage(e, false); const m = ['stand', 'walk', 'sit', 'limp']; e.mode = m[(m.indexOf(e.mode) + 1) % 4]; e.stuck = 0; tone(400, 600, .06, 'triangle', .1); refresh(); }
const push = (b, x, y) => { if (!b.isStatic) Body.setVelocity(b, { x: b.velocity.x + x, y: b.velocity.y + y }); };
function ray(x, y, dx, dy, len, skip) {
  const out = [], x2 = x + dx * len, y2 = y + dy * len;
  for (const b of Composite.allBodies(world)) {
    if (b.e && skip.has(b.e)) continue; let best = 2; const v = b.vertices;
    for (let i = 0; i < v.length; i++) { const p = v[i], q = v[(i + 1) % v.length], ex = q.x - p.x, ey = q.y - p.y, den = (x2 - x) * ey - (y2 - y) * ex; if (Math.abs(den) < 1e-9) continue; const t = ((p.x - x) * ey - (p.y - y) * ex) / den, u = ((p.x - x) * (y2 - y) - (p.y - y) * (x2 - x)) / den; if (t >= 0 && t < best && t <= 1 && u >= 0 && u <= 1) best = t; }
    if (best <= 1) out.push({ b, t: best, x: x + dx * len * best, y: y + dy * len * best });
  }
  return out.sort((a, b) => a.t - b.t);
}
function shoot(e, v) {
  const g = e.def.gun, t = tipOf(e), skip = new Set([e]); if (v) { skip.add(v); holds(v).forEach(j => skip.add(j.a.e)); }
  e.cd = g.cd; push(e.b[0], -t.dx * g.kick, -t.dy * g.kick);
  noise(g.n > 1 ? .3 : .14, g.n > 1 ? 900 : 1700, .35); puff(t.x, t.y, t.dx * 2, t.dy * 2, 11, '#ffe27a', 5, 'fire', 0);
  for (let i = 0; i < g.n; i++) {
    const a = Math.atan2(t.dy, t.dx) + rnd(-g.sp, g.sp), dx = Math.cos(a), dy = Math.sin(a); let left = 1, end = { x: t.x + dx * 2400, y: t.y + dy * 2400 };
    for (const h of ray(t.x, t.y, dx, dy, 2400, skip)) {
      if (!h.b.e) { end = h; spark(h.x, h.y, 4); left = 0; }
      else {
        push(h.b, dx * 3.2 * left / Math.max(.8, h.b.mass), dy * 3.2 * left / Math.max(.8, h.b.mass));
        if (isVeg(h.b.e)) { if (h.b.ice) { const b = h.b; later.push(() => shatter(b)); } hurt(h.b, g.dmg * left * (h.b.k === 'head' ? 5 : 1), h, true); splat(h.x + dx * 12, h.y, h.b.e.def.veg.juice, 9, 1.2, dx * 11, dy * 11 - 1); if (h.b.spots.length) h.b.spots[h.b.spots.length - 1].hole = 1; left -= .4; }
        else if (h.b.e.def.hp || h.b.e.def.boom) { const o = h.b.e; o.hp -= g.dmg; if (o.hp <= 0) later.push(() => o.def.boom ? detonate(o) : smash(o)); left -= o.def.m === 'glass' ? .1 : .6; spark(h.x, h.y, 3); }
        else { spark(h.x, h.y, 5); left -= h.b.e.def.m === 'rubber' ? .3 : 1; }
      }
      if (left <= 0) { end = h; break; }
    }
    bolts.push({ x: t.x, y: t.y, x2: end.x, y2: end.y, life: 5, t: 'shot' });
  }
}
function shatter(b) { if (!b.e?.b.includes(b)) return; for (let i = 0; i < 12; i++) parts.push({ x: b.position.x, y: b.position.y, vx: rnd(-5, 5), vy: rnd(-7, 1), r: rnd(2, 6), c: i % 2 ? '#c9efff' : isVeg(b.e) ? b.e.def.veg.skin : '#9bd9f5', life: 130, max: 130, g: .3, t: 'chunk', a: 0, va: .1 }); noise(.2, 5000, .3); if (isVeg(b.e) && (b.k === 'head' || b.k === 'torso')) kill(b.e); dropPart(b); }
function spark(x, y, n) { for (let i = 0; i < n; i++) parts.push({ x, y, vx: rnd(-4, 4), vy: rnd(-4, 2), r: 1.6, c: '#ffd86b', life: 16, max: 16, g: .2, t: 'spark' }); }
function cone(e, len, half, fn) { const t = tipOf(e), v = holder(e); for (const b of bodiesOf()) { if (b.e === e || b.e === v) continue; const dx = b.position.x - t.x, dy = b.position.y - t.y, d = Math.hypot(dx, dy); if (d < len && (dx * t.dx + dy * t.dy) / (d || 1) > half) fn(b, t, 1 - d / len); } return t; }

/* ---------- Collisions ---------- */
Events.on(engine, 'collisionStart', ev => { for (const p of ev.pairs) contact(p, true); });
Events.on(engine, 'collisionActive', ev => { for (const p of ev.pairs) contact(p, false); });
function contact(p, start) {
  const a = p.bodyA, b = p.bodyB, q = p.collision.supports[0] || a.position;
  for (const [m, o] of [[a, b], [b, a]]) {
    if (!m.e) continue;
    if (isVeg(m.e)) m.e.touch = tick;
    if (!o.e && prop && o === prop.body && m.position.y < prop.top + 6) { if (map === 'kitchen' && m.e) ignite(m); if (map === 'garden' && start && !m.isStatic) later.push(() => { Body.setVelocity(m, { x: m.velocity.x, y: -Math.min(20, 9 + Math.abs(m.speed) * .6) }); if (isVeg(m.e)) m.e.up = 0; tone(140, 320, .15, 'sine', .12); }); }
    if (o.e?.type === 'saw' && o.e.on && isVeg(m.e)) { hurt(m, 7, q, true); if (tick % 4 === 0) noise(.08, 2600, .1); }
    if (m.fire && o.e && !o.fire && Math.random() < .03) ignite(o);
    if (o.e?.def.dose && isVeg(m.e) && !holder(o.e)) dose(o.e, m.e);
  }
  if (!start) return;
  const vel = b => { const rx = q.x - b.position.x, ry = q.y - b.position.y; return { x: b.velocity.x - b.angularVelocity * ry, y: b.velocity.y + b.angularVelocity * rx }; };
  const va = vel(a), vb = vel(b), n = p.collision.normal, v = Math.abs((va.x - vb.x) * n.x + (va.y - vb.y) * n.y), full = Math.hypot(va.x - vb.x, va.y - vb.y);
  if (v > 4 && tick - lastThud > 4) { lastThud = tick; const m = a.e?.def.m === 'metal' || b.e?.def.m === 'metal'; m ? tone(rnd(500, 900), 300, .08, 'triangle', Math.min(.12, v / 120)) : noise(.07, 260, Math.min(.35, v / 40)); }
  hit(a, b, v, full, q); hit(b, a, v, full, q);
}
let lastThud = 0;
function hit(b, o, v, full, q) {
  const e = b.e; if (!e) return; const d = e.def, od = o.e?.def, w = o.isStatic ? 1 : clamp(o.mass / 1.3, .15, 2.4);
  if (d.boom) { if (e.type === 'rocket' && (e.age > 2 || !o.e)) return void later.push(() => detonate(e)); if (d.mine && e.on && o.e) return void later.push(() => detonate(e)); }
  if (b.ice && v * Math.min(1, w) > 7.5) return void later.push(() => shatter(b));
  if (isVeg(e)) {
    const gz = isVeg(o.e) ? .4 : 1; let amt = Math.max(0, v - 12) * 3.2 * w * gz * (od?.blunt || 1);
    if (od?.blunt && full > 5) amt = Math.max(amt, (full - 3) * 3 * od.blunt);
    if (od?.sharp && full > 4) {
      amt += full * 2.1 * od.sharp;
      const l = e.limbs.find(l => (l.k === b || l.p === b) && Math.hypot(ends(l.c)[0].x - q.x, ends(l.c)[0].y - q.y) < 15);
      if (l && full * od.sharp > 30 && !od.stab || l && full * od.sharp > 45) later.push(() => cut(l));
      else if (od.stab && full > 7 && !joints.some(j => j.a === o)) { const ax = rot(o.e.flip, 0, o.angle), rx = o.velocity.x - b.velocity.x, ry = o.velocity.y - b.velocity.y; if (rx * ax.x + ry * ax.y > 5) later.push(() => { if (ents.includes(o.e) && e.b.includes(b)) { Body.setPosition(o, { x: o.position.x + ax.x * 9, y: o.position.y + ax.y * 9 }); if (!holder(o.e)) join('stick', o, b, q); } }); }
    }
    hurt(b, Math.min(amt, 160), q, od?.sharp || amt > 30);
  } else if (d.hp) { const amt = Math.max(0, v - (d.m === 'glass' ? 3 : 8)) * 4 * w; e.hp -= amt; if (amt && e.hp <= 0) later.push(() => d.boom ? detonate(e) : smash(e)); }
}

/* ---------- One tick ---------- */
function turn(b, target, k, max) { if (!b || b.isStatic) return; const w = clamp(-wrap(b.angle - target) * .24, -max, max); Body.setAngularVelocity(b, b.angularVelocity + (w - b.angularVelocity) * k); }
// Flailing: each arm windmills from overhead (-2.8) to below the waist (+.2), the two arms half a turn apart.
// Berserk arms have no rhythm: each shoulder jerks to a random high or low angle at random times and the elbow just whips along.
function jerk(e, n) {
  const s = e['arm' + n] || (e['arm' + n] = { t: 0, up: false, a: -1, hit: 0 });
  if (tick >= s.t) { s.up = !s.up; s.a = s.up ? rnd(-2.6, -1.7) : rnd(-1.4, .4); s.t = tick + (rnd(5, 12) | 0); if (!s.up) s.hit = tick + 3; }
  return s;
}
const BEAT = 26, WINDUP = 36, arc = ph => -1.3 - 1.5 * Math.cos(ph), flail = (e, n) => Math.max(0, BEAT - e.swing) * TAU / BEAT + (n === '1' ? Math.PI : 0);
const slams = (e, n) => e['arm' + n]?.hit === tick;
function drive(b, now, next) { if (!b || b.isStatic || b.ice || b.broken) return; const w = clamp(next - now - wrap(b.angle - now) * .35, -.6, .6); Body.setAngularVelocity(b, b.angularVelocity + (w - b.angularVelocity) * .9); }
const wobble = e => { if (tick >= (e.wobT || 0)) { e.wobT = tick + (rnd(6, 16) | 0); e.wobA = rnd(-.16, .42); } return e.wob = (e.wob || 0) + ((e.wobA - (e.wob || 0)) * .25); };
function relTurn(l, want, k) { const { p, k: c } = l; if (p.isStatic && c.isStatic) return; const err = wrap(c.angle - p.angle - want), dv = (clamp(-err * .25, -.3, .3) - (c.angularVelocity - p.angularVelocity)) * k, ip = p.isStatic ? 1e9 : p.inertia, ic = c.isStatic ? 1e9 : c.inertia; if (!c.isStatic) Body.setAngularVelocity(c, c.angularVelocity + dv * ip / (ip + ic)); if (!p.isStatic) Body.setAngularVelocity(p, p.angularVelocity - dv * ic / (ip + ic)); }
const RANGE = { head: [-.6, .6], uarm: [-3, 1.4], larm: [-2.4, .1], uleg: [-2.1, 1], lleg: [-.05, 2.3] };
// Weapons within reach on the floor (or stuck in somebody) can be picked up.
const openHand = e => { const w = whole(e); return ['larm2', 'larm1'].map(n => part(e, n)).find(b => b && w.has(b) && !b.broken && !joints.some(j => j.kind === 'hold' && j.b === b)); };
function loose(e, reach, any) {
  if (!openHand(e)) return null; const p = torsoOf(e).position; let best = null;
  for (const i of ents) { const b = i.b[0], d = Math.abs(b.position.x - p.x); if (i.def.grip === undefined || holder(i) || b.isStatic || i.fuse || i.used || drag?.b === b || b.position.y < p.y - 90 || !any && (i.type === 'hose' || i.def.dose)) continue; if (d < reach) { reach = d; best = i; } }
  return best && { i: best, d: reach };
}
// Taking control: walk, jump, grab and fight by hand.
let ctl = null; const keys = { left: 0, right: 0, jump: 0, use: 0, grab: 0 };
function setCtl(e) {
  if (ctl === e) e = null; if (e && !alive(e)) return; ctl = e; for (const k in keys) keys[k] = 0; $('pad').hidden = !e; document.body.classList.toggle('ctl', !!e);
  if (e) { if (e.rage) setRage(e, false); e.mode = 'stand'; for (const b of e.b) if (b.isStatic) Body.setStatic(b, false); select(null); say('You are the ' + e.def.name.toLowerCase() + (matchMedia('(pointer: coarse)').matches ? '.' : '. A and D walk, W jumps, F attacks, E grabs, Esc lets go.')); } else refresh();
}
function control(e, torso) {
  const dir = keys.right - keys.left; if (dir) faceTo(e, dir); e.run = !!dir && e.face === dir; e.aim = null; e.stuck = 0;
  if (keys.jump && tick - e.touch < 4 && e.up > .5 && tick > (e.jumped || 0)) { e.jumped = tick + 40; for (const b of e.b) push(b, dir * 1.5, -8.5); noise(.08, 700, .1); }
  if (keys.use) { const n = keys.use++, armed = holds(e).length; if (armed) use(e, n > 1 && !(e.swing <= 0 && holds(e).some(j => j.a.e.def.cat === 'melee'))); if (!armed && e.swing <= 0) { e.swing = WINDUP; noise(.1, 1500, .08); } }
  if (keys.grab === 1) { keys.grab = 2; const l = loose(e, 75, true), h = holds(e); if (l) grab(l.i, openHand(e)); else h.forEach(unjoin); }
  if (e.swing === 19 && !holds(e).length) { const p = torso.position, t = ents.filter(o => o !== e && (alive(o) || o.def.hp && !o.def.boom)).map(o => ({ o, d: (torsoOf(o).position.x - p.x) * e.face, y: Math.abs(torsoOf(o).position.y - p.y) })).filter(t => t.d > -10 && t.d < 80 && t.y < 130).sort((a, b) => a.d - b.d)[0]; if (t) punch(e, t.o); }
}
function punch(e, t, dmg = 20) {
  noise(.08, 420, .3);
  if (isVeg(t)) { const b = e.rage && Math.random() < .45 && part(t, 'head') || t.b[Math.random() * t.b.length | 0]; if (b.ice) later.push(() => shatter(b)); else hurt(b, dmg, b.position, false); push(torsoOf(t), e.face * 5, -2); } else { t.hp -= 24; push(t.b[0], e.face * 3, -1); if (t.hp <= 0) later.push(() => smash(t)); }
}
// Berserk: hunt the nearest living vegetable, or failing that something breakable.
function setRage(e, on) {
  if (on && ctl === e) setCtl(null);
  e.rage = on; e.run = false; e.aim = null; e.mode = 'stand'; e.stuck = 0;
  if (on) { e.ko = 0; tone(180, 520, .3, 'sawtooth', .12); } else { for (const j of holds(e)) if (j.a.e.def.cone) j.a.e.on = false; tone(420, 240, .15, 'triangle', .1); }
  refresh();
}
function faceTo(e, f) {
  if (e.face === f || tick - (e.turned || -99) < 25) return; e.turned = tick;
  const held = holds(e).map(j => [j.a.e, j.b]); holds(e).forEach(unjoin); e.face = f; for (const [i, arm] of held) grab(i, arm);
}
function berserk(e, torso) {
  const p = torso.position, mid = o => (part(o, 'torso') || o.b[0]).position, near = l => l.sort((a, b) => Math.hypot(mid(a).x - p.x, mid(a).y - p.y) - Math.hypot(mid(b).x - p.x, mid(b).y - p.y))[0];
  const t = near(ents.filter(o => o !== e && alive(o))) || near(ents.filter(o => o.def.hp && !o.def.boom)), hs = holds(e);
  if (tick % 9 === 0) puff(p.x + rnd(-10, 10), p.y - 58, rnd(-.6, .6), -1.6, 5, '#ff5a3c', 28);
  // Unarmed? Grab a weapon first if one is handy.
  const far = t ? Math.abs(mid(t).x - p.x) : 600, l = !hs.length && far > 60 && loose(e, Math.min(450, far + 160));
  if (l) { const gx = l.i.b[0].position.x - p.x; if (l.d < 55) { if (e.up > .5) grab(l.i, openHand(e)); e.run = false; } else { faceTo(e, Math.sign(gx)); e.run = true; } return; }
  if (!t) { e.run = true; e.aim = null; for (const j of hs) if (j.a.e.def.cone) j.a.e.on = false; return; }
  const q = mid(t), dx = q.x - p.x, d = Math.abs(dx), lvl = Math.abs(q.y - p.y) < 130, w = hs[0]?.a.e, k = w?.def;
  if (d > 14) faceTo(e, Math.sign(dx));
  e.aim = clamp(Math.atan2(q.y - (p.y - 12), Math.max(d, 20)), -1, 1);
  const iced = k?.cone === 'ice' && isVeg(t) && t.b.filter(b => b.ice).length > t.b.length / 2, bare = !w || iced;
  const reach = iced ? 38 + k.w * .5 : bare ? 38 : k.gun || k.launch ? 330 : k.cone ? 130 : k.fuse ? 300 : 34 + k.w * .5;
  e.run = d > reach && tick > (e.wait || 0);
  if (iced) w.on = false; else if (k?.cone) { w.on = d < 210; return; }
  if (e.up < .5 || d > reach + (bare || k.cat === 'melee' || k.dose ? 34 : 0)) return; // bodies touch before `reach`, so swing on contact
  if (k?.fuse) { w.fuse = 60; e.wait = tick + 80; const f = e.face; hs.forEach(j => j.a.e === w && unjoin(j)); Body.setPosition(w.b[0], { x: p.x + f * 34, y: p.y - 40 }); Body.setVelocity(w.b[0], { x: f * clamp(d / 28, 3, 13), y: -7 }); return; }
  if (k?.gun || k?.launch) { if (lvl && Math.abs(wrap(w.b[0].angle - e.aim * e.face)) < .3) use(e); return; } // wait until the gun is level
  if (k?.dose) { use(w); return; }
  if (k?.stab && lvl) for (const j of hs) if (slams(e, j.b.k.slice(-1))) {
    const c = part(t, Math.random() < .4 ? 'head' : 'torso') || t.b[0], q = { x: c.position.x + rnd(-6, 6), y: c.position.y + rnd(-10, 10) };
    if (isVeg(t)) { if (c.ice) later.push(() => shatter(c)); else { hurt(c, 13 * k.sharp, q, true); splat(q.x, q.y, t.def.veg.juice, 8, 2, -e.face * 6, -2); } } else { t.hp -= 24; if (t.hp <= 0) later.push(() => smash(t)); }
    noise(.09, 2600, .18);
  }
  if (bare && lvl) for (const n of ['1', '2']) if (slams(e, n) && part(e, 'larm' + n) && !part(e, 'larm' + n).broken) punch(e, t, 10);
}
const torsoOf = e => part(e, 'torso') || e.b[0];
function vitals(e, live, w) {
  if (e.flinch > 0) e.flinch--; if (e.throes > 0) e.throes--;
  const bpm = !live ? 0 : 68 + e.pain * .7 + (100 - e.blood) * .7 + (e.rage ? 65 : 0) + (e.run || e.mode === 'walk' ? 18 : 0) - (e.ko > 0 ? 14 : 0) - (e.poison ? 25 : 0);
  e.pulse += (bpm - e.pulse) * (live ? .02 : .012); e.beat = (e.beat || 0) + e.pulse / 3600;
  if (!live) return;
  e.pain = Math.max(e.b.some(b => b.broken) ? 22 : 0, e.pain - .035);
  if (![...w].some(b => b.bleed > 0)) e.blood = Math.min(100, e.blood + .006);
  if (e.blood < 40 && !e.rage || e.blood < 22) e.ko = Math.max(e.ko, 40);
  if (e.blood < 12) { e.hp = 0; kill(e); }
}
const aware = e => e.hp <= 0 || e.ko > 0 ? 0 : clamp((e.blood - 25) / 45, 0, 1) * (1 - e.pain * .006) * 100;
function veg(e) {
  const f = e.face || (e.face = 1), w = whole(e), torso = part(e, 'torso'), live = e.hp > 0 && torso;
  if (e.ko > 0) e.ko--; if (e.tears > 0) e.tears--; if (e.swing > 0) e.swing--;
  if (e.poison && e.hp > 0) { e.hp -= .08; if (tick % 12 === 0 && torso) puff(torso.position.x, torso.position.y - 40, 0, -.6, 3, '#a860dc', 40); if (e.hp <= 0) kill(e); }
  vitals(e, live, w);
  const sound2 = n => { const u = part(e, 'uleg' + n), l = part(e, 'lleg' + n); return u && l && w.has(l) && !u.broken && !l.broken; }, legs = sound2(1) + sound2(2), limp = legs < 2;
  const awake = live && e.ko <= 0, up = awake && legs > 0 && e.mode !== 'limp' && tick - e.touch < 6 && !e.fizz;
  if (e.rage && awake) berserk(e, torso); else if (ctl === e && awake) control(e, torso); else e.run = false;
  const act = e.rage || ctl === e;
  e.up = clamp(e.up + (up ? act ? .05 : .02 : awake && legs > 0 && tick - e.touch < 30 ? 0 : -.05), 0, 1);
  for (const l of e.limbs) {
    if (l.p.ice || l.k.ice) { relTurn(l, l.rel, .9); continue; }
    if (e.throes > 0 && !l.k.isStatic) Body.setAngularVelocity(l.k, l.k.angularVelocity + rnd(-.09, .09) * e.throes / 170);
    const r = RANGE[l.k.k.replace(/\d/, '')], lo = f > 0 ? r[0] : -r[1], hi0 = f > 0 ? r[1] : -r[0], loose = e.rage && l.k.k[1] === 'a' && l.k.k[0] === 'l', hi = loose && f > 0 ? 1 : hi0, a = wrap(l.k.angle - l.p.angle);
    if (a < (loose && f < 0 ? -1 : lo) || a > hi) relTurn(l, a > hi ? hi : loose && f < 0 ? -1 : lo, .5); else if (!loose && awake && e.mode !== 'limp' && !l.k.broken) relTurn(l, 0, .05);
  }
  if (awake && e.mode !== 'limp' && torso) {
    const k = e.up * .55, pace = act ? .24 : .13, st = Math.sin(tick * pace), walk = act ? e.run : e.mode === 'walk', sit = e.mode === 'sit', set = (n, a, kk = k, m = .2) => { const b = part(e, n); if (w.has(b) && !b.ice && !b.broken) turn(b, a, kk, m); };
    if (e.up > .02) {
      // Legs carry the load: lift the body until they are straight.
      const feet = ['lleg1', 'lleg2'].map(n => part(e, n)).filter(b => w.has(b));
      if (feet.length && !sit && !torso.isStatic && !torso.ice && tick > (e.jumped || 0) - 15) { const low = torso.position.y - (Math.max(...feet.map(b => b.position.y)) - 67); if (low > 1) Body.setVelocity(torso, { x: torso.velocity.x, y: torso.velocity.y + (-Math.min(3.5, low * .14) - torso.velocity.y) * .7 * e.up }); }
      const sway = e.flinch > 0 ? Math.sin(tick * .09 + e.id) * .16 * Math.min(1, e.flinch / 60) : 0, lean = (walk ? .06 * f : 0) + (limp ? .14 * f : 0) + e.pain * .0022 * f + sway + (e.rage ? wobble(e) * f : 0); set('torso', lean); set('head', e.rage ? lean + (e.wob - .1) * 1.6 : Math.sin(tick * .03 + e.id) * .04);
      for (const [n, s] of [['1', 1], ['2', -1]]) { const u = walk ? st * s * .5 : sit ? -1.5 * f : s * .07; set('uleg' + n, u); set('lleg' + n, walk ? u + Math.max(0, Math.cos(tick * pace) * s) * .8 * f : sit ? 0 : u * -.6); }
      if (walk && e.up > .6) { if (Math.abs(torso.velocity.x) < .35) e.stuck++; else e.stuck = 0; Body.setVelocity(torso, { x: torso.velocity.x + (f * (e.rage ? 4.6 : act ? 3.8 : 2.3) * (limp ? .45 : 1) * (1 - e.pain * .004) - torso.velocity.x) * .22, y: torso.velocity.y }); if (e.stuck > 70) { e.stuck = 0; if (e.rage) { if (Math.abs(torso.position.x) > WORLD - 80) faceTo(e, -f); else push(torso, 0, -9); } else if (holds(e).length) { e.mode = 'stand'; refresh(); } else e.face = -f; } }
    }
    if (!legs && (walk || act && e.run) && tick - e.touch < 6 && !torso.isStatic) { Body.setVelocity(torso, { x: torso.velocity.x + (f * 1.3 - torso.velocity.x) * .25, y: torso.velocity.y }); turn(torso, 1.35 * f, .12, .05); }
    for (const n of ['1', '2']) {
      const arm = part(e, 'larm' + n), h = arm && joints.find(j => j.kind === 'hold' && j.b === arm);
      const melee = h?.a.e.def.cat === 'melee', gun = h && /gun|launch/.test(Object.keys(h.a.e.def).join());
      if (awake && (e.rage ? e.up > .02 && (!h || melee || gun && e.run) : e.swing > 0 && (melee || !h && ctl === e))) {
        if (e.rage) {
          const s = jerk(e, n), up = part(e, 'uarm' + n), ok = b => b && w.has(b) && !b.ice && !b.broken;
          if (h?.a.e.def.stab) { // blades stab: elbow back, then thrust
            if (ok(up)) turn(up, (s.up ? .5 : -1.45) * f, .8, .5); if (ok(arm)) { const a = (s.up ? -1.7 : -1.5 + s.a * .15) * f; turn(arm, a, .8, .5); turn(h.a, a + Math.PI / 2 * f, .8, .5); }
          } else { if (ok(up)) turn(up, s.a * f, .85, .6); if (h && ok(arm)) { turn(arm, s.a * f, .4, .55); turn(h.a, s.a * f + Math.PI / 2 * f, .3, .55); } }
          if (slams(e, n)) noise(.07, 1500, .05);
        } else {
        const ph = flail(e, n), now = arc(ph) * f, next = arc(ph + TAU / BEAT) * f, el = p => (arc(p) - .45 - .45 * Math.sin(p)) * f;
        if (w.has(arm)) { drive(part(e, 'uarm' + n), now, next); drive(arm, h ? now : el(ph), h ? next : el(ph + TAU / BEAT)); if (h) drive(h.a, now + Math.PI / 2 * f, next + Math.PI / 2 * f); }
        }
      }
      else if (h) { let a = -1.5; const s = e.swing; if (h.a.e.def.cat === 'melee') a = s > 15 ? -2.7 : s > 0 ? -.5 : -1.2; else if (e.rage && e.aim != null) a = e.aim - Math.PI / 2; a *= f; const kk = s ? .8 : .45, m = s ? .42 : .2; set('uarm' + n, a, kk, m); set('larm' + n, a, kk, m); turn(h.a, a + Math.PI / 2 * f, kk, m); }
      else if (n === '2' && !e.rage && !e.swing && (e.flinch > 0 || e.pain > 45)) { set('uarm2', .35 * f, .4); set('larm2', -1.75 * f, .4); }
      else if (e.up > .02) { const s = n === '1' ? -1 : 1, a = walk ? st * s * .5 : s * .1; set('uarm' + n, a, k * .5); set('larm' + n, a - .15 * f, k * .5); }
    }
  }
  for (const b of [...e.b]) if (b.bleed > 0) { b.bleed--; if (live && w.has(b)) e.blood -= .035; if (juice && Math.random() < .16) parts.push({ x: b.position.x + rnd(-3, 3), y: b.position.y + rnd(-6, 6), vx: b.velocity.x * .4 + rnd(-.6, .6), vy: rnd(-1, .5), r: rnd(1.4, 2.8), c: e.def.veg.juice, life: 90, max: 90, g: .3, t: 'juice' }); }
}
function item(e) {
  const b = e.b[0], p = b.position, d = e.def; if (e.cd > 0) e.cd--; if (d.stab) b.collisionFilter.ghost = !!holder(e)?.rage;
  if (e.fuse > 0) { e.fuse--; const q = rot(d.h > d.w ? 0 : 16 * e.flip, -14, b.angle); if (tick % 2) puff(p.x + q.x, p.y + q.y, rnd(-1, 1), rnd(-2, 0), rnd(1, 3), '#ffd86b', 12, 'fire'); if (e.fuse % (e.fuse < 60 ? 8 : 30) === 0) tone(1200, 1200, .03, 'square', .05); if (!e.fuse) return detonate(e); }
  if (e.type === 'rocket') { e.age++; const t = tipOf(e); puff(p.x - t.dx * 18, p.y - t.dy * 18, -t.dx, -t.dy, 6, tick % 2 ? '#ffb52e' : '#6b6470', 22); if (b.speed > 1) Body.setVelocity(b, { x: t.dx * 17, y: t.dy * 17 }); if (e.age > 260) return detonate(e); }
  if (!e.on) return;
  if (d.cone) {
    const len = d.cone === 'wind' ? 340 : 210, t = cone(e, len, d.cone === 'wind' ? .85 : .93, (o, t, k) => {
      if (d.cone === 'fire') { if (Math.random() < .12) ignite(o); if (o.ice && Math.random() < .05) o.ice = false; if (isVeg(o.e)) o.e.type !== 'chili' && hurt(o, 1.1, null); }
      if (d.cone === 'ice' && Math.random() < .06) chill(o); if (d.cone === 'wet') { o.fire = 0; push(o, t.dx * .15, t.dy * .15); }
      if (d.cone === 'wind') push(o, t.dx * k * 1.5 / Math.max(.6, o.mass), t.dy * k * 1.5 / Math.max(.6, o.mass));
    });
    const s = d.cone === 'wind' ? 9 : 8, c = { fire: ['#fff0a0', '#ffb52e', '#ff6a1c'], ice: ['#e6f9ff', '#9fe0fa', '#fff'], wet: ['#fff', '#eef3f5', '#dfe8ec'], wind: ['#fff', '#e8f7ff', '#fff'] }[d.cone];
    for (let i = 0; i < (d.cone === 'wind' ? 1 : 2); i++) puff(t.x, t.y + (d.cone === 'wind' ? rnd(-14, 14) : 0), t.dx * s + rnd(-1, 1), t.dy * s + rnd(-1, 1), d.cone === 'wind' ? 2 : rnd(4, 9), c[tick % 3], d.cone === 'wind' ? 34 : 25, d.cone === 'fire' ? 'fire' : 'smoke', 0);
    if (tick % 9 === 0) noise(.16, d.cone === 'fire' ? 500 : 2200, .06);
  }
  if (e.type === 'thruster') { const t = tipOf(e); push(b, t.dx * .75, t.dy * .75); puff(t.x, t.y, -t.dx * 5 + rnd(-.8, .8), -t.dy * 5 + rnd(-.8, .8), rnd(4, 8), tick % 2 ? '#ffb52e' : '#7fd4ff', 14, 'fire', 0); if (tick % 9 === 0) noise(.16, 380, .08); }
  if (e.type === 'motor' || e.type === 'saw') { const w = (e.type === 'saw' ? .55 : .3) * e.flip; if (!b.isStatic) Body.setAngularVelocity(b, b.angularVelocity + (w - b.angularVelocity) * .2); else Body.setAngle(b, b.angle + w * .7); }
  if (e.type === 'cart') for (const o of e.b) if (o.k === 'wheel' && !o.isStatic) Body.setAngularVelocity(o, o.angularVelocity + (.42 * e.flip - o.angularVelocity) * .14);
  if (e.type === 'magnet') { const t = tipOf(e); for (const o of bodiesOf()) if (o !== b && /metal|heavy/.test(o.e.def.m || '')) { const dx = t.x - o.position.x, dy = t.y - o.position.y, r = Math.hypot(dx, dy); if (r < 330 && r > 18) push(o, dx / r * (1 - r / 330) * 2.2, dy / r * (1 - r / 330) * 2.2); } }
  if (e.type === 'tesla' && tick % 9 === 0) { const q = rot(0, -24, b.angle), x = p.x + q.x, y = p.y + q.y, near = bodiesOf().filter(o => o.e !== e && (isVeg(o.e) || /metal|heavy/.test(o.e.def.m || ''))).map(o => ({ o, d: Math.hypot(o.position.x - x, o.position.y - y) })).filter(o => o.d < 230).sort((a, b) => a.d - b.d).slice(0, 3); for (const { o } of near) { zap(o, 6); bolts.push({ x, y, x2: o.position.x, y2: o.position.y, life: 7, t: 'zap' }); } if (near.length) noise(.06, 4200, .12); else bolts.push({ x, y, x2: x + rnd(-50, 50), y2: y + rnd(-50, 10), life: 5, t: 'zap' }); }
}
function step() {
  tick++;
  for (const b of bodiesOf()) { b.px = b.position.x; b.py = b.position.y; b.pa = b.angle; }
  for (const e of [...ents]) if (ents.includes(e)) isVeg(e) ? veg(e) : item(e);
  const g = engine.gravity.y * engine.gravity.scale;
  for (const e of [...ents]) for (const b of [...e.b]) {
    if (e.fizz && !b.isStatic) { b.force.y -= b.mass * g * 1.12; if (b.speed > 3) Body.setVelocity(b, { x: b.velocity.x * .95, y: b.velocity.y * .95 }); }
    if (b.shock > 0) { b.shock--; if (!b.isStatic) Body.setAngularVelocity(b, rnd(-.16, .16)); }
    if (b.fire > 0) {
      b.fire--; if (tick % 3 === 0) puff(b.position.x + rnd(-9, 9), b.position.y + rnd(-9, 9), rnd(-.4, .4), rnd(-2, -.8), rnd(4, 9), ['#fff0a0', '#ffb52e', '#ff6a1c'][tick / 3 % 3 | 0], 24, 'fire');
      if (e.type === 'chili') continue; b.char = Math.min(.8, b.char + .0016);
      if (isVeg(e)) { hurt(b, .28 * e.def.veg.tough * 3.6 / 1, null); if (e.type === 'corn' && Math.random() < .05) { parts.push({ x: b.position.x, y: b.position.y, vx: rnd(-4, 4), vy: rnd(-8, -3), r: 5, c: '#fff8dc', life: 220, max: 220, g: .22, t: 'pop', a: 0, va: .1 }); tone(900, 300, .04, 'square', .07); } }
      else if (e.def.boom) { if (!e.fuse && b.fire < 300) e.fuse = 40; } else if (b.char > .55) later.push(() => { for (let i = 0; i < 8; i++) puff(b.position.x + rnd(-20, 20), b.position.y, rnd(-1, 1), -1, 7, '#3b343e', 50); remove(e); });
    }
    if (b.speed > 42 && !b.isStatic) Body.setSpeed(b, 42);
    if (Math.abs(b.position.x) > WORLD + 200 || b.position.y > 120 || !(b.position.y > -3200)) { Body.setPosition(b, { x: clamp(b.position.x || 0, -WORLD + 60, WORLD - 60), y: clamp(b.position.y || -100, -2800, -40) }); Body.setVelocity(b, { x: 0, y: 0 }); }
  }
  for (const j of joints) if (j.kind === 'rope') { const [p, q] = ends(j.cs[0]); j.cs[0].stiffness = Math.hypot(p.x - q.x, p.y - q.y) > j.cs[0].length ? .5 : 1e-7; }
  const carried = drag?.b; gentle = carried && carried.e.def.grip !== undefined && (pull || carried.speed < 10) ? carried.e.id : 0;
  Engine.update(engine, STEP);
  const q = later; later = []; q.forEach(f => f());
  if (held) { held.n++; if (held.n > 8 && tool === 'use') use(held.e, true); }
  for (const p of parts) {
    p.vy += p.g; if (p.t === 'smoke' || p.t === 'fire') { p.vx *= .95; p.vy *= .97; }
    p.x += p.vx; p.y += p.vy; p.life--; if (p.va) p.a += p.va;
    if (p.y > -1 && p.t === 'juice') { p.life = 0; const pool = decals.find(d => d.c === p.c && Math.abs(d.x - p.x) < d.r); if (pool) pool.r = Math.min(34, pool.r + .35); else decals.push({ x: p.x, r: p.r * rnd(1.3, 2.6), c: p.c, a: .9 }); }
    if (p.y > -p.r && (p.t === 'chunk' || p.t === 'pop')) { p.y = -p.r; p.vy *= -.3; p.vx *= .6; p.va *= .5; }
  }
  parts = parts.filter(p => p.life > 0); if (parts.length > 700) parts.splice(0, parts.length - 700); if (decals.length > 260) decals.splice(0, decals.length - 260);
  bolts = bolts.filter(b => --b.life > 0); shake *= .88; flash *= .85;
  if (sel && tick % 12 === 0) meter();
}

/* ---------- Drawing ---------- */
let xray = false, W = 0, H = 0, dpr = 1, first = true;
function resize() { dpr = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; if (first) { cam.z = clamp(Math.min(W / 640, H / 640), .55, 1.35); first = false; } limit(); }
const dock = () => $('dock').offsetHeight || 150;
function limit() { cam.z = clamp(cam.z, .3, 3); const hw = W / 2 / cam.z; cam.x = hw > WORLD ? 0 : clamp(cam.x, -WORLD + hw, WORLD - hw); const floor = (H / 2 - dock() - 56) / cam.z; cam.y = clamp(cam.y, -2800, -floor); }
const toWorld = (x, y) => ({ x: (x - W / 2) / cam.z + cam.x, y: (y - H / 2) / cam.z + cam.y }), toScreen = (x, y) => ({ x: (x - cam.x) * cam.z + W / 2, y: (y - cam.y) * cam.z + H / 2 });
const icon = t => sprite(t, 150, 90, DRAW[t]);
function drawBody(b, e, al) {
  const x = b.px + (b.position.x - b.px) * al, y = b.py + (b.position.y - b.py) * al, a = b.pa + (b.angle - b.pa) * al;
  ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  const f = isVeg(e) ? e.face || 1 : e.flip; ctx.scale(f, 1);
  const s = isVeg(e) ? vegSprite(e.type, b.k.replace(/\d/, '')) : b.k === 'wheel' ? icon('tire') : icon(e.type);
  if (b.char || b.ice) ctx.filter = b.ice ? 'saturate(.35) brightness(1.25) hue-rotate(-8deg)' : `brightness(${1 - b.char})`;
  if (b.k === 'wheel') ctx.scale(.82, .82); const xr = xray && isVeg(e); if (xr) ctx.globalAlpha = .28; stamp(ctx, s); ctx.filter = 'none'; ctx.globalAlpha = 1;
  if (xr) bones(ctx, b, e); else if (b.k === 'head') face(ctx, e, tick);
  for (const q of b.spots) { ctx.fillStyle = q.c; ctx.globalAlpha = .85; ctx.beginPath(); ctx.ellipse(q.x * f, q.y, q.r, q.r * .8, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = q.hole ? .85 : .3; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(q.x * f, q.y, q.r * .45, q.r * .35, 0, 0, TAU); ctx.fill(); } ctx.globalAlpha = 1;
  if (b.ice) { ctx.strokeStyle = '#dff7ff'; ctx.lineWidth = 3; ctx.globalAlpha = .65; const r = b.circleRadius || 0; ctx.stroke(r ? el(0, 0, r + 1) : rr(-(e.def.w || 11) / 2, -(e.def.h || 30) / 2, e.def.w || 11, e.def.h || 30, 4)); ctx.globalAlpha = 1; }
  if (e.on && (e.type === 'mine' && tick % 40 < 20)) { ctx.fillStyle = '#fff'; ctx.fill(el(0, -6, 3)); }
  if (b.isStatic) { ctx.scale(f, 1); ctx.rotate(-a); ctx.fillStyle = '#fff'; ctx.strokeStyle = '#1b1c20'; ctx.lineWidth = 2; const p = el(0, 0, 4.5); ctx.fill(p); ctx.stroke(p); }
  ctx.restore();
}
const back = document.createElement('canvas');
function draw(al) {
  const x = ctx, z = cam.z; x.setTransform(dpr, 0, 0, dpr, 0, 0);
  const sx = rnd(-shake, shake), sy = rnd(-shake, shake), gy = toScreen(0, 0).y + sy, M = MAPS[map];
  M.back(x, W, H, gy, z, k => -cam.x * z * k + sx, tick);
  x.fillStyle = M.floor; x.fillRect(0, gy, W, H - gy + 40);
  x.fillStyle = 'rgba(0,0,0,.13)'; const o = toScreen(0, 0).x + sx; if (map !== 'chamber') for (let i = -40; i < 40; i++) { x.beginPath(); x.ellipse(o + (i * 97 + (i * i * 13) % 40) * z, gy + (34 + (i * i * 29) % 90) * z, 11 * z, 5 * z, 0, 0, TAU); x.fill(); }
  x.fillStyle = M.top; x.fillRect(0, gy, W, 13 * z); x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(0, gy + 13 * z, W, 4 * z);
  x.save(); x.translate(W / 2 + sx, H / 2 + sy); x.scale(z, z); x.translate(-cam.x, -cam.y);
  if (map === 'garden') { x.strokeStyle = '#3f8f2b'; x.lineWidth = 2; x.beginPath(); for (let i = Math.floor((cam.x - W / z / 2) / 17) * 17; i < cam.x + W / z / 2 + 17; i += 17) { const h = 4 + Math.abs(i * 7 % 8); x.moveTo(i, 1); x.lineTo(i - 3, -h); x.moveTo(i + 3, 1); x.lineTo(i + 6, -h * .8); } x.stroke(); }
  for (const d of decals) { x.fillStyle = d.c; x.globalAlpha = d.a; x.beginPath(); x.ellipse(d.x, 1.5, d.r * 1.5, d.c === '#1d1518' ? 5 : Math.min(4.5, 2 + d.r * .08), 0, 0, TAU); x.fill(); } x.globalAlpha = 1;
  if (prop) { x.save(); x.translate(prop.x, 0); if (map === 'garden') { line(x, 'M-88 0V-26M88 0V-26M-60 0L-88-26M60 0L88-26', '#4a5060', 5); form(x, rr(-100, -34, 200, 9, 4), '#2f9bdc', 1); x.fillStyle = '#21303f'; x.fill(rr(-80, -34, 160, 4, 2)); } else { form(x, rr(-110, -80, 220, 80, 4), '#eef1f3', 5); form(x, rr(-84, -54, 168, 44, 4), '#33343f', 2); line(x, 'M-70-46H70', '#c3ccd5', 4); for (const a of [-60, 0, 60]) { x.fillStyle = tick % 8 < 4 ? '#ff7a1c' : '#ffb52e'; for (let i = -18; i < 20; i += 9) x.fill(P(`M${a + i - 4}-80Q${a + i}-${96 + (tick + i & 7)} ${a + i + 4}-80Z`)); } } x.restore(); }
  // Soft contact shadows
  x.fillStyle = 'rgba(20,10,25,.2)'; for (const b of bodiesOf()) { const h = -b.position.y; if (h < 220) { const r = (b.bounds.max.x - b.bounds.min.x) / 2; x.beginPath(); x.ellipse(b.position.x, 3, r * (1 - h / 400), 3.4 * (1 - h / 260), 0, 0, TAU); x.fill(); } }
  for (const e of ents) if (!isVeg(e)) for (const b of e.b) b.k === 'wheel' || drawBody(b, e, al);
  for (const e of ents) if (!isVeg(e)) for (const b of e.b) b.k === 'wheel' && drawBody(b, e, al);
  for (const e of ents) if (isVeg(e)) for (const b of e.b) drawBody(b, e, al);
  for (const j of joints) if (j.kind === 'hold' && j.b.k === 'larm2') { drawBody(j.a, j.a.e, al); drawBody(j.b, j.b.e, al); }
  for (const j of joints) if (j.kind === 'rope' || j.kind === 'spring') { const [p, q] = ends(j.cs[0]), d = Math.hypot(p.x - q.x, p.y - q.y); x.beginPath(); x.moveTo(p.x, p.y); if (j.kind === 'rope') { const s = Math.max(0, j.cs[0].length - d) * .6; x.quadraticCurveTo((p.x + q.x) / 2, (p.y + q.y) / 2 + s, q.x, q.y); x.strokeStyle = '#6b4526'; x.lineWidth = 5; x.stroke(); x.strokeStyle = '#d9b77e'; x.lineWidth = 2.6; x.stroke(); } else { const nx = -(q.y - p.y) / (d || 1), ny = (q.x - p.x) / (d || 1); for (let i = 1; i < 16; i++) { const t = i / 16, s = i % 2 ? 7 : -7; x.lineTo(p.x + (q.x - p.x) * t + nx * s, p.y + (q.y - p.y) * t + ny * s); } x.lineTo(q.x, q.y); x.strokeStyle = '#3a3d4a'; x.lineWidth = 4; x.stroke(); x.strokeStyle = '#dfe6ec'; x.lineWidth = 2; x.stroke(); } }
    else if (j.kind === 'weld') { const [p, q] = [ends(j.cs[0])[0], ends(j.cs[1])[0]]; x.fillStyle = '#ffd23c'; x.strokeStyle = '#1b1c20'; x.lineWidth = 1.5; const c = el((p.x + q.x) / 2, (p.y + q.y) / 2, 4); x.fill(c); x.stroke(c); }
  for (const p of parts) {
    const k = p.life / p.max; x.fillStyle = p.c;
    if (p.t === 'smoke' || p.t === 'fire') { x.globalAlpha = Math.min(1, k * 1.4) * (p.t === 'fire' ? .9 : .55); x.beginPath(); x.arc(p.x, p.y, Math.max(.5, p.t === 'fire' ? p.r * (.3 + k * .7) : p.r * (1.6 - k * .6)), 0, TAU); x.fill(); }
    else if (p.t === 'ring') { x.globalAlpha = k; x.beginPath(); x.arc(p.x, p.y, p.r * (1.5 - k), 0, TAU); x.fill(); }
    else if (p.t === 'chunk') { x.globalAlpha = Math.min(1, k * 4); x.save(); x.translate(p.x, p.y); x.rotate(p.a); x.beginPath(); x.moveTo(-p.r, -p.r * .5); x.lineTo(p.r * .5, -p.r); x.lineTo(p.r, p.r * .5); x.lineTo(-p.r * .4, p.r); x.fill(); x.restore(); }
    else if (p.t === 'pop') { x.globalAlpha = Math.min(1, k * 4); for (const [a, b] of [[-3, 0], [3, 0], [0, -3], [0, 3]]) { x.beginPath(); x.arc(p.x + a, p.y + b, 3.6, 0, TAU); x.fill(); } x.fillStyle = '#e8b93c'; x.beginPath(); x.arc(p.x, p.y, 2, 0, TAU); x.fill(); }
    else { x.globalAlpha = 1; x.beginPath(); x.arc(p.x, p.y, p.r, 0, TAU); x.fill(); }
  } x.globalAlpha = 1;
  for (const b of bolts) { x.beginPath(); x.moveTo(b.x, b.y); if (b.t === 'zap') for (let i = 1; i < 6; i++) x.lineTo(b.x + (b.x2 - b.x) * i / 6 + rnd(-9, 9), b.y + (b.y2 - b.y) * i / 6 + rnd(-9, 9)); x.lineTo(b.x2, b.y2); x.strokeStyle = b.t === 'zap' ? '#7fd4ff' : '#fff3b0'; x.globalAlpha = b.life / 7; x.lineWidth = b.t === 'zap' ? 5 : 2.4; x.stroke(); if (b.t === 'zap') { x.strokeStyle = '#fff'; x.lineWidth = 2; x.stroke(); } } x.globalAlpha = 1;
  if (sel) { x.strokeStyle = '#fff'; x.lineWidth = 2.4 / z; x.setLineDash([6 / z, 4 / z]); x.beginPath(); for (const b of isVeg(sel.e) ? [sel] : sel.e.b) { b.vertices.forEach((v, i) => i ? x.lineTo(v.x, v.y) : x.moveTo(v.x, v.y)); x.closePath(); } x.stroke(); x.setLineDash([]); }
  if (drag?.wire) { x.beginPath(); x.moveTo(drag.from.x, drag.from.y); x.lineTo(drag.at.x, drag.at.y); x.strokeStyle = '#fff'; x.lineWidth = 3 / z; x.setLineDash([9 / z, 6 / z]); x.stroke(); x.setLineDash([]); }
  if (drag?.b) { const h = freeHand(drag.b.e, drag.at, 46); if (h) { const p = handOf(h); x.strokeStyle = '#ffd23c'; x.lineWidth = 3; x.beginPath(); x.arc(p.x, p.y, 13 + Math.sin(tick * .2) * 2, 0, TAU); x.stroke(); } }
  x.restore();
  if (flash > .02) { x.fillStyle = `rgba(255,244,214,${flash})`; x.fillRect(0, 0, W, H); }
}

/* ---------- Sound ---------- */
let ac = null, nb = null, voices = 0;
function wake() { if (!ac) try { ac = new AudioContext(); nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } catch { } if (ac?.state === 'suspended') ac.resume().catch(() => { }); }
function voice(src, node, dur, vol) { const g = ac.createGain(), t = ac.currentTime; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur); node.connect(g).connect(ac.destination); src.start(t, 0); src.stop(t + dur); voices++; src.onended = () => voices--; }
function noise(dur, f, vol) { if (!sound || !ac || voices > 14) return; const s = ac.createBufferSource(), l = ac.createBiquadFilter(); s.buffer = nb; l.type = 'lowpass'; l.frequency.value = f; s.connect(l); voice(s, l, dur, vol); }
function tone(a, b, dur, type, vol) { if (!sound || !ac || voices > 14) return; const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(a, ac.currentTime); o.frequency.exponentialRampToValueAtTime(Math.max(20, b), ac.currentTime + dur); const s = { start: t => o.start(t), stop: t => o.stop(t), set onended(f) { o.onended = f; } }; voice(s, o, dur, vol); }

/* ---------- Saving ---------- */
const R = n => Math.round(n * 1e3) / 1e3;
function snap() {
  const idx = b => [ents.indexOf(b.e), b.e.b.indexOf(b)];
  return { v: 1, map, gravity, cam: { ...cam }, ents: ents.map(e => ({ id: e.id, t: e.type, f: e.flip, face: e.face, on: e.on, fuse: e.fuse, hp: R(e.hp), mode: e.mode, ko: e.ko, blood: R(e.blood || 0), pain: R(e.pain || 0), dead: e.dead, rage: e.rage, poison: e.poison, fizz: e.fizz, limbs: isVeg(e) ? e.limbs.map(l => l.k.k) : 0, b: e.b.map(b => ({ k: b.k, p: [R(b.position.x), R(b.position.y), R(b.angle), R(b.velocity.x), R(b.velocity.y), R(b.angularVelocity)], s: b.isStatic, br: b.broken, hp: R(b.hp), fire: b.fire, char: R(b.char), ice: b.ice, bleed: R(b.bleed), spots: b.spots })) })),
    joints: joints.map(j => ({ id: j.id, k: j.kind, a: idx(j.a), b: j.b && idx(j.b), len: j.len, c: j.cs.map(c => ({ p: ends(c).map(p => [R(p.x), R(p.y)]), s: c.stiffness, l: c.length, d: c.damping })) })) };
}
function load(s) {
  clearAll(); nextId = Math.max(nextId, ...s.ents.map(e => e.id + 1), ...s.joints.map(j => j.id + 1)); setMap(MAPS[s.map] ? s.map : 'garden'); setGravity(s.gravity ?? 1);
  const made = s.ents.map(o => {
    const e = make(o.t, 0, -500, { flip: o.f, id: o.id }); if (!e) return null;
    if (isVeg(e)) { for (const l of e.limbs.filter(l => !o.limbs.includes(l.k.k))) { Composite.remove(world, l.c); e.limbs = e.limbs.filter(x => x !== l); } for (const b of e.b.filter(b => !o.b.some(q => q.k === b.k))) { Composite.remove(world, b); e.b = e.b.filter(x => x !== b); } Object.assign(e, { face: o.face || 1, mode: o.mode, ko: o.ko, poison: o.poison, fizz: o.fizz, rage: !!o.rage, blood: o.blood ?? 100, pain: o.pain ?? 0, dead: o.dead ?? o.hp <= 0, pulse: o.hp > 0 ? 72 : 0 }); }
    e.hp = o.hp; e.on = o.on; e.fuse = o.fuse; e.age = 0;
    e.b.forEach((b, i) => { const q = o.b[i]; if (!q) return; const [x, y, a, vx, vy, va] = q.p; Body.setPosition(b, { x, y }); Body.setAngle(b, a); Body.setVelocity(b, { x: vx, y: vy }); Body.setAngularVelocity(b, va); Object.assign(b, { hp: q.hp, broken: !!q.br, fire: q.fire, char: q.char, ice: q.ice, bleed: q.bleed, spots: q.spots, px: x, py: y, pa: a }); if (q.s) Body.setStatic(b, true); });
    if (isVeg(e)) for (const l of e.limbs) l.rel = wrap(l.k.angle - l.p.angle); return e;
  });
  for (const j of s.joints) { const a = made[j.a[0]]?.b[j.a[1]], b = j.b ? made[j.b[0]]?.b[j.b[1]] : null; if (!a || j.b && !b) continue; joints.push({ id: j.id, kind: j.k, a, b, len: j.len, cs: j.c.map(c => link(a, b, { x: c.p[0][0], y: c.p[0][1] }, { x: c.p[1][0], y: c.p[1][1] }, c.s, c.l, c.d)) }); }
  reindex(); if (s.cam) Object.assign(cam, s.cam); limit();
}
function clearAll() { select(null); endDrag(); held = null; for (const e of [...ents]) remove(e); joints.slice().forEach(unjoin); parts = []; decals = []; bolts = []; later = []; }
function setGravity(g) { gravity = g; engine.gravity.y = g * MAPS[map].g; document.querySelectorAll('[name=grav]').forEach(r => r.checked = +r.value === g); }
function setMap(m) { map = m; if (prop) Composite.remove(world, prop.body); prop = null; if (PROP[m]) { const p = PROP[m]; prop = { ...p, top: -p.h, body: Bodies.rectangle(p.x, -p.h / 2, p.w, p.h, { isStatic: true, friction: .7 }) }; Composite.add(world, prop.body); } decals = []; setGravity(gravity); document.querySelectorAll('[name=map]').forEach(r => r.checked = r.value === m); }

/* ---------- Pointer ---------- */
let drag = null, held = null, pinch = null; const ptr = new Map();
function pick(p, slop = 0) {
  const all = [...ents.filter(e => !isVeg(e)), ...ents.filter(isVeg)].flatMap(e => e.b), h = Query.point(all, p); if (h.length) { const i = h.filter(b => !isVeg(b.e) && holder(b.e)); return i.pop() || h[h.length - 1]; }
  let best = null; for (const b of all) { const d = Math.hypot(b.position.x - p.x, b.position.y - p.y) - (b.circleRadius || 14); if (d < slop) { slop = d; best = b; } } return best;
}
function endDrag() { if (drag?.c) Composite.remove(world, drag.c); drag = null; }
function startDrag(b, p) {
  if (drag) endDrag(); for (const j of joints.filter(j => j.kind === 'stick' && j.a === b)) unjoin(j);
  const wasPinned = b.isStatic; if (wasPinned) Body.setStatic(b, false);
  const c = link(b, null, p, p, .16, 0, .12); drag = { b, c, at: p, wasPinned };
}
cv.addEventListener('pointerdown', ev => {
  shutCtx(); clearTimeout(press); wake(); cv.setPointerCapture(ev.pointerId); ptr.set(ev.pointerId, { x: ev.clientX, y: ev.clientY }); $('menu').hidden = true; $('more').ariaExpanded = 'false';
  if (ptr.size === 2) { endDrag(); held = null; const [a, b] = [...ptr.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: cam.z, w: toWorld((a.x + b.x) / 2, (a.y + b.y) / 2) }; return; } if (ptr.size > 2) return;
  const p = toWorld(ev.clientX, ev.clientY), b = pick(p, (ev.pointerType === 'mouse' ? 3 : 16) / cam.z);
  down = { x: ev.clientX, y: ev.clientY, cx: cam.x, cy: cam.y, t: performance.now(), b, moved: false };
  if (ev.button === 2) { down.b = null; if (b) openCtx(b, ev.clientX, ev.clientY); return; } if (ev.button === 1) { down.b = null; down.pan = true; return; }
  if (!b) { down.pan = tool !== 'erase'; return; }
  if (tool === 'hand') { startDrag(b, p); const d = down; press = setTimeout(() => { if (down === d && !d.moved && ents.includes(b.e)) { down = null; openCtx(b, d.x, d.y); } }, 480); }
  else if (tool === 'use') { held = { e: b.e, n: 0 }; use(b.e); }
  else if (tool === 'pin') pin(b);
  else if (tool === 'erase') { pushUndo(); eraseAt(b); }
  else drag = { wire: tool, a: b, from: p, at: p };
});
let down = null, lastTap = null, press = 0;
cv.addEventListener('pointermove', ev => {
  mouse = { x: ev.clientX, y: ev.clientY }; if (!ptr.has(ev.pointerId)) return; ptr.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
  if (pinch && ptr.size === 2) { const [a, b] = [...ptr.values()]; cam.z = clamp(pinch.z * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d, .3, 3); cam.x = pinch.w.x - ((a.x + b.x) / 2 - W / 2) / cam.z; cam.y = pinch.w.y - ((a.y + b.y) / 2 - H / 2) / cam.z; limit(); return; }
  if (!down) return; if (Math.hypot(ev.clientX - down.x, ev.clientY - down.y) > 7) down.moved = true;
  const p = toWorld(ev.clientX, ev.clientY);
  if (drag) { drag.at = p; if (drag.c) drag.c.pointB = { x: p.x, y: Math.min(p.y, -2) }; }
  else if (down.pan) { cam.x = down.cx - (ev.clientX - down.x) / cam.z; cam.y = down.cy - (ev.clientY - down.y) / cam.z; limit(); }
  else if (tool === 'erase') { const b = pick(p); if (b) eraseAt(b); }
});
let mouse = { x: 0, y: 0 };
function up(ev) {
  if (!ptr.delete(ev.pointerId)) return; if (pinch) { if (!ptr.size) pinch = null; down = null; return; } held = null; if (!down) return;
  const tap = !down.moved && performance.now() - down.t < 350, b = down.b;
  if (drag?.wire) { const o = pick(drag.at, 6 / cam.z); if (Math.hypot(drag.at.x - drag.from.x, drag.at.y - drag.from.y) > 6 / cam.z || o && o !== drag.a) wire(drag.wire, drag.a, o, drag.from, drag.at); else if (drag.wire === 'weld') { const under = Query.point(bodiesOf(), drag.from).find(x => x.e !== drag.a.e); if (under) wire('weld', drag.a, under, drag.from, drag.from); } drag = null; }
  else if (drag) { const { b: d, at, wasPinned } = drag, h = down.moved && freeHand(d.e, at, 46); endDrag(); if (h) grab(d.e, h); else if (wasPinned) Body.setStatic(d, true); }
  if (tap && ev.button === 0 && tool === 'hand') { if (b && ents.includes(b.e)) { if (lastTap && lastTap.e === b.e && performance.now() - lastTap.t < 380) { use(b.e); lastTap = null; } else lastTap = { e: b.e, t: performance.now() }; select(b); } else select(null); }
  else if (tap && down.pan) select(null);
  down = null;
}
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('wheel', ev => { ev.preventDefault(); zoom(Math.exp(-ev.deltaY * .0013), ev.clientX, ev.clientY); }, { passive: false });
function zoom(k, sx = W / 2, sy = H / 2) { const p = toWorld(sx, sy); cam.z = clamp(cam.z * k, .3, 3); cam.x = p.x - (sx - W / 2) / cam.z; cam.y = p.y - (sy - H / 2) / cam.z; limit(); }
function pin(b) { const s = !b.isStatic; Body.setStatic(b, s); if (!s) Body.setVelocity(b, { x: 0, y: 0 }); tone(s ? 500 : 700, s ? 250 : 900, .07, 'square', .06); refresh(); }
function eraseAt(b) { noise(.08, 1200, .1); for (let i = 0; i < 6; i++) puff(b.position.x, b.position.y, rnd(-2, 2), rnd(-2, 1), 6, '#fff', 20); remove(b.e); }
function wire(k, a, b, p, q) { if (b && b.e === a.e && k !== 'rope' && k !== 'spring') return; if (b === a) return; if (k === 'weld') { if (!b) return say('Drag from one thing onto another to weld them'); join('weld', a, b, { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }); spark(q.x, q.y, 8); } else join(k, a, b, p, q); const { id } = joints[joints.length - 1]; undo.push(() => { const j = joints.find(j => j.id === id); if (j) unjoin(j); }); tone(420, 760, .09, 'triangle', .12); }

/* ---------- Interface ---------- */
function pushUndo() { const s = snap(); s.cam = null; undo.push(() => load(s)); if (undo.length > 40) undo.shift(); }
let sayT = 0; function say(t) { $('say').textContent = t; $('say').classList.add('on'); clearTimeout(sayT); sayT = setTimeout(() => $('say').classList.remove('on'), 2600); }
function spawn(t, x, y) {
  if (ents.length >= MAXE) return say('The playground is full. Erase a few things first.'), null;
  wake(); const s = x === undefined ? { x: cam.x + rnd(-60, 60), y: Math.min(-90, toWorld(0, H * .32).y) } : { x, y };
  const e = make(t, clamp(s.x, -WORLD + 60, WORLD - 60), Math.min(s.y, isVeg({ def: DEF[t] }) ? -74 : -30)); if (isVeg(e)) e.face = 1;
  undo.push(() => remove(ents.find(o => o.id === e.id))); if (undo.length > 40) undo.shift(); tone(380, 620, .08, 'triangle', .14);
  const h = x !== undefined && freeHand(e, s, 40); if (h) grab(e, h); return e;
}
$('cats').innerHTML = CATS.map(([k, n]) => `<button data-c="${k}">${n}</button>`).join('');
function shelf() {
  document.querySelectorAll('#cats button').forEach(b => b.setAttribute('aria-pressed', b.dataset.c === cat));
  $('shelf').replaceChildren(...Object.keys(DEF).filter(k => DEF[k].cat === cat).map(k => {
    const b = document.createElement('button'), c = document.createElement('canvas'), d = DEF[k]; c.width = 176; c.height = 132; const x = c.getContext('2d'); x.translate(88, 66);
    if (d.veg) { x.scale(1.3, 1.3); x.translate(0, 62); for (const n of ['uarm1', 'torso', 'head', 'uarm2']) { const l = LIMBS.find(l => l[0] === n); x.save(); x.translate(n === 'uarm1' ? -13 : n === 'uarm2' ? 13 : 0, l[3] + 58); x.rotate(n === 'uarm1' ? .5 : n === 'uarm2' ? -.5 : 0); stamp(x, vegSprite(k, n.replace(/\d/, ''))); if (n === 'head') face(x, { hp: 100, id: 2, type: k }, 100); x.restore(); } }
    else { const w = Math.max(d.w || d.r * 2, 30), h = Math.max(d.h || d.r * 2, 20), s = Math.min(150 / w, 104 / h, 2.4); x.scale(s, s); if (k === 'cart') for (const q of [-42, 44]) { x.save(); x.translate(q, 17); x.scale(.82, .82); stamp(x, icon('tire')); x.restore(); } stamp(x, icon(k)); }
    b.title = d.veg ? d.veg.note : d.name; b.dataset.t = k; b.append(c, d.name); return b;
  })); $('shelf').scrollLeft = 0;
}
$('cats').onclick = e => { const c = e.target.dataset.c; if (!c) return; const same = c === cat && !$('dock').classList.contains('shut'); $('dock').classList.toggle('shut', same); cat = c; shelf(); limit(); };
// Tap a tile to drop one in, or drag it out onto the world.
let ghostUsed = false;
$('shelf').addEventListener('pointerdown', ev => { const b = ev.target.closest('button'); if (b && ev.button === 0) { pull = { t: b.dataset.t, x: ev.clientX, y: ev.clientY, e: null, id: ev.pointerId }; ghostUsed = false; } });
addEventListener('pointermove', ev => {
  if (!pull || ev.pointerId !== pull.id) return; const p = toWorld(ev.clientX, ev.clientY);
  if (!pull.e && pull.y - ev.clientY > 24 && ev.clientY < H - dock() + 10) { const e = spawn(pull.t, p.x, p.y); if (!e) return void (pull = null); ghostUsed = true; pull.e = e; if (!holder(e)) { const b = part(e, 'torso') || e.b[0]; startDrag(b, { ...b.position }); } }
  if (pull?.e && drag?.c) { drag.at = p; drag.c.pointB = { x: p.x, y: Math.min(p.y, -2) }; }
});
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, ev => { if (!pull || ev.pointerId !== pull.id) return; const { e } = pull; pull = null; if (e && drag?.c) { const at = drag.at; endDrag(); const h = freeHand(e, at, 46); if (h) grab(e, h); } });
$('shelf').onclick = e => { const b = e.target.closest('button'); if (b && !ghostUsed) { const n = spawn(b.dataset.t); if (n) select(part(n, 'torso') || n.b[0]); } ghostUsed = false; };
const HINT = { hand: 'Drag things around. Drop a weapon on a hand to equip it.', use: 'Tap to use. Hold down for automatic fire.', pin: 'Tap something to pin it in mid-air.', weld: 'Drag from one thing onto another to weld them.', rope: 'Drag between two things, or to empty space.', spring: 'Drag between two things, or to empty space.', erase: 'Tap or swipe to erase.' };
function setTool(t) { tool = t; endDrag(); held = null; document.querySelectorAll('#tools button').forEach(b => b.setAttribute('aria-pressed', b.dataset.tool === t)); say(HINT[t]); }
$('tools').onclick = e => { const b = e.target.closest('button'); if (b) setTool(b.dataset.tool); };
let actsHtml = '';
function select(b) { if (sel?.e !== b?.e) trace.length = 0; sel = b; refresh(); }
function refresh() {
  const p = $('panel'), e = sel?.e; p.hidden = !e; if (!e) return; const v = isVeg(e), h = holder(e);
  $('pname').textContent = e.def.name; $('pstate').textContent = v ? e.hp <= 0 ? 'Squashed' : e.rage ? 'Berserk!' : { stand: 'Standing', walk: 'Walking', sit: 'Sitting', limp: 'Relaxed' }[e.mode] : e.fuse ? 'Fuse lit' : e.def.on ? e.on ? 'On' : 'Off' : h ? 'Held by ' + h.def.name : '';
  $('vit').hidden = $('hp').hidden = !v; meter();
  const acts = actions(sel);
  const html = buttons(acts) + '<button data-a="more">More</button>';
  if (html !== actsHtml) $('acts').innerHTML = actsHtml = html; // rebuilding mid-press would swallow the tap
}
const buttons = l => l.map(([k, n]) => `<button data-a="${k}"${k === 'rage' ? ` aria-pressed="${!!sel.e.rage}"` : ''}>${n}</button>`).join('');
function actions(sel) {
  const e = sel.e, v = isVeg(e), h = holder(e);
  const usable = !v && (e.def.gun || e.def.launch || e.def.on || e.def.fuse || e.def.dose || h) || v && alive(e) && holds(e).length;
  return [usable && ['use', e.def.on ? e.on ? 'Turn off' : 'Turn on' : e.def.fuse ? 'Light' : e.def.gun || e.def.launch ? 'Fire' : e.def.dose ? 'Inject' : 'Use item'], v && alive(e) && ['rage', e.rage ? 'Calm down' : 'Go berserk'], v && alive(e) && ['ctl', ctl === e ? 'Let go' : 'Control'], v && alive(e) && ['pose', 'Pose'], (h || v && holds(e).length) && ['drop', 'Drop'], !h && !(v && holds(e).length) && ['flip', 'Flip'], ['pin', sel.isStatic ? 'Unpin' : 'Pin'], !e.def.boom && !(e.def.m && !MAT[e.def.m].burn) && ['burn', sel.fire ? 'Put out' : 'Burn'], v && ['heal', e.hp > 0 ? 'Heal' : 'Revive'], v && ['rip', 'Break limb'], ['copy', 'Copy'], ['del', 'Delete']].filter(Boolean);
}
function meter() {
  const e = sel?.e; if (!isVeg(e)) return; const n = clamp(e.hp, 0, 100), row = (k, v, t, hot) => { $(k).textContent = t; $(k).className = hot ? 'bad' : ''; };
  $('hpb').style.width = n + '%'; $('hp').setAttribute('aria-valuenow', Math.round(n));
  const p = Math.round(e.pulse), a = Math.round(aware(e)); row('vp', p, p > 3 ? p + ' bpm' : 'None', p > 125 || p < 45); row('vb', 0, Math.round(Math.max(0, e.blood)) + '%', e.blood < 50); row('vn', 0, Math.round(e.hp > 0 ? e.pain : 0) + '%', e.pain > 50 && e.hp > 0); row('va', 0, a + '%', a < 40);
}
// Heart trace and a limb chart, redrawn every frame while something is selected.
const trace = [];
function monitor() {
  const e = sel?.e; if (!isVeg(e) || $('vit').hidden) return;
  if (!paused) { const q = (e.beat || 0) % 1, y = e.pulse < 4 ? 0 : q < .06 ? -.25 : q < .1 ? 1 : q < .15 ? -.5 : q > .32 && q < .45 ? .22 : 0; trace.push(y); if (trace.length > 96) trace.shift(); }
  const x = $('ecg').getContext('2d'); x.clearRect(0, 0, 192, 72); x.beginPath(); trace.forEach((y, i) => x.lineTo(i * 2, 40 - y * 28)); x.strokeStyle = e.pulse < 4 ? '#ff5a4a' : '#74e06a'; x.lineWidth = 3; x.lineJoin = 'round'; x.stroke();
  const c = $('chart').getContext('2d'), w = whole(e); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 120, 168); c.scale(1.15, 1.15); c.translate(52, 145);
  for (const [k, lw, lh, oy] of LIMBS) {
    const b = part(e, k), off = /1/.test(k) ? -1 : /2/.test(k) ? 1 : 0, px = off * (/arm/.test(k) ? 22 : 8), on = b && w.has(b);
    const r = k === 'head' ? el(0, oy + 2, 14) : rr(px - (k === 'torso' ? 14 : 5), oy - lh / 2 + 1, k === 'torso' ? 28 : 10, lh - 2, 4);
    if (on) { const h = clamp(b.hp, 0, 100); c.fillStyle = b.ice ? '#9fe0fa' : `hsl(${h * 1.1} 60% ${30 + h * .18}%)`; c.fill(r); if (b.bleed > 0 && tick % 30 < 18) { c.fillStyle = e.def.veg.juice; c.fill(el(px, oy, 3.5)); } if (b.broken) line(c, `M${px - 6} ${oy - 5}L${px + 2} ${oy - 1} ${px - 2} ${oy + 1} ${px + 6} ${oy + 5}`, '#fff', 2.6); }
    else { c.strokeStyle = '#77797f'; c.lineWidth = 1.4; c.setLineDash([3, 3]); c.stroke(r); c.setLineDash([]); }
  }
}
function openCtx(b, x, y) {
  select(b); endDrag(); held = null; const c = $('ctx'); c.innerHTML = `<p>${b.e.def.name}</p>` + buttons(actions(b)); c.hidden = false;
  c.style.left = clamp(x + 6, 8, W - c.offsetWidth - 8) + 'px'; c.style.top = clamp(y + 6, 8, Math.max(8, H - c.offsetHeight - 8)) + 'px';
}
const shutCtx = () => { $('ctx').hidden = true; };
$('acts').onclick = $('ctx').onclick = ev => {
  const a = ev.target.dataset.a; if (a === 'more') { const q = ev.target.getBoundingClientRect(); return openCtx(sel, q.left, q.top); } if (a) shutCtx(); if (!a || !sel) return; const b = sel, e = b.e; wake();
  if (a === 'use') use(e); if (a === 'pose') pose(e); if (a === 'rage') setRage(e, !e.rage); if (a === 'ctl') return setCtl(e); if (a === 'pin') pin(b); if (a === 'drop') joints.filter(j => j.kind === 'hold' && (j.a.e === e || j.b.e === e)).forEach(unjoin);
  if (a === 'flip') isVeg(e) ? e.face *= -1 : e.flip *= -1; if (a === 'burn') { const f = b.fire; for (const o of e.b) f ? o.fire = 0 : ignite(o); }
  if (a === 'heal') { const lost = !whole(e).has(part(e, 'head')); if (lost) say('No head, no healing. Spawn a fresh one.'); else dose({ def: { dose: 'revive' }, b: [] }, e); }
  if (a === 'copy') { const n = spawn(e.type, b.position.x + 90, b.position.y - 20); if (n) { if (isVeg(e)) n.face = e.face; else { n.flip = e.flip; Body.setAngle(n.b[0], e.type === 'cart' ? 0 : e.b[0].angle); } } }
  if (a === 'rip') { const t = /arm|leg/.test(b.k) ? b : e.b.find(o => /leg/.test(o.k) && !o.broken); if (t && !t.broken) { t.broken = true; e.pain = Math.min(100, e.pain + 30); reel(e, t, 25); noise(.05, 3800, .4); tone(240, 90, .06, 'square', .14); } }
  if (a === 'del') { pushUndo(); remove(e); } refresh();
};
const setPause = v => { paused = v; $('pause').setAttribute('aria-pressed', v); $('pause').ariaLabel = v ? 'Play' : 'Pause'; $('pause').innerHTML = v ? '<svg viewBox="0 0 24 24"><path d="M7 4l13 8-13 8z"/></svg>' : '<svg viewBox="0 0 24 24"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>'; };
const setSlow = v => { slow = v; $('slow').setAttribute('aria-pressed', v); }, doUndo = () => { const f = undo.pop(); f ? f() : say('Nothing left to undo'); }, wipe = () => { if (!ents.length) return; pushUndo(); clearAll(); say('Cleared. Undo brings it all back.'); };
$('pause').onclick = () => setPause(!paused); $('slow').onclick = () => setSlow(!slow); $('undo').onclick = doUndo; $('clear').onclick = wipe;
$('more').onclick = () => { $('menu').hidden = !$('menu').hidden; $('more').ariaExpanded = String(!$('menu').hidden); };
$('menu').addEventListener('change', e => { const t = e.target; if (t.name === 'map') setMap(t.value); if (t.name === 'grav') setGravity(+t.value); if (t.id === 'juice') { juice = t.checked; if (!juice) { decals = decals.filter(d => d.c === '#1d1518'); parts = parts.filter(p => p.t !== 'juice'); for (const b of bodiesOf()) b.spots = []; } } if (t.id === 'xray') xray = t.checked; if (t.id === 'sound') { sound = t.checked; wake(); } });
const KEY = 'vegetable-playground:'; const store = { get(k) { try { return JSON.parse(localStorage.getItem(KEY + k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(KEY + k, JSON.stringify(v)); return true; } catch { return false; } } };
function slots() { $('slots').innerHTML = [1, 2, 3].map(n => { const s = store.get(n); return `<div><span>Slot ${n}<small>${s ? s.ents.length + (s.ents.length === 1 ? ' thing, ' : ' things, ') + MAPS[s.map]?.name : 'Empty'}</small></span><button data-s="${n}">Save</button><button data-l="${n}" ${s ? '' : 'disabled'}>Load</button></div>`; }).join(''); }
$('slots').onclick = e => { const { s, l } = e.target.dataset; if (s) { say(store.set(s, snap()) ? 'Saved to slot ' + s : 'This browser blocked saving'); slots(); } if (l) { const d = store.get(l); if (d) { pushUndo(); load(d); say('Loaded slot ' + l); } } };
addEventListener('keydown', ev => {
  if (/INPUT|SELECT/.test(ev.target.tagName) || ev.metaKey) return; const k = ev.key.toLowerCase();
  const game = ctl && { a: 'left', arrowleft: 'left', d: 'right', arrowright: 'right', w: 'jump', arrowup: 'jump', f: 'use', e: 'grab' }[k];
  if (game && !ev.ctrlKey) { ev.preventDefault(); if (!ev.repeat) keys[game] = 1; return; } if (ctl && k === 'escape') return setCtl(null);
  if (ev.ctrlKey) { if (k === 'z') { ev.preventDefault(); doUndo(); } return; }
  const over = () => pick(toWorld(mouse.x, mouse.y), 6) || sel;
  if (k === ' ' && ev.target.tagName !== 'BUTTON') { ev.preventDefault(); if (!ev.repeat) setPause(!paused); }
  else if (k === 'f') { const b = over(); if (b) use(b.e, ev.repeat); }
  else if (k === 'delete' || k === 'backspace' || k === 'x') { const b = over(); if (b) { pushUndo(); eraseAt(b); } }
  else if (k === 'v') { xray = !xray; $('xray').checked = xray; }
  else if (k === 'g') setSlow(!slow); else if (k === 'p') { const b = over(); if (b) pin(b); }
  else if (k === '=' || k === '+') zoom(1.2); else if (k === '-') zoom(1 / 1.2);
  else if (k === 'a' || k === 'arrowleft') { cam.x -= 50 / cam.z; limit(); } else if (k === 'd' || k === 'arrowright') { cam.x += 50 / cam.z; limit(); }
  else if (k === 'q' || k === 'e') { if (drag?.b) Body.setAngularVelocity(drag.b, k === 'q' ? -.15 : .15); }
  else if (k === 'escape') { $('menu').hidden = true; shutCtx(); select(null); }
  else { const t = Object.keys(HINT)[+k - 1]; if (t) setTool(t); }
});

addEventListener('keyup', ev => { const g = { a: 'left', arrowleft: 'left', d: 'right', arrowright: 'right', w: 'jump', arrowup: 'jump', f: 'use', e: 'grab' }[ev.key.toLowerCase()]; if (g) keys[g] = 0; });
addEventListener('blur', () => { for (const k in keys) keys[k] = 0; });
$('pad').addEventListener('pointerdown', ev => { const b = ev.target.closest('button'); if (!b) return; wake(); if (b.dataset.k === 'exit') return setCtl(null); b.setPointerCapture(ev.pointerId); keys[b.dataset.k] = 1; });
for (const n of ['pointerup', 'pointercancel']) $('pad').addEventListener(n, ev => { const k = ev.target.closest('button')?.dataset.k; if (k in keys) keys[k] = 0; });
$('pad').addEventListener('click', ev => { if (!ev.detail && ev.target.closest('button')?.dataset.k === 'exit') setCtl(null); });

/* ---------- Start ---------- */
function scene() {
  setMap('chamber'); make('crate', 175, -25); make('crate', 227, -25); make('crate', 201, -76); make('melon', 201, -130);
  const t = make('tomato', -150, -73), c = make('carrot', -30, -73), p = make('pumpkin', 80, -73); t.face = 1; c.face = -1; p.face = -1;
  const b = make('bat', -150, -200), g = make('pan', 80, -200); grab(b, part(t, 'larm2')); grab(g, part(p, 'larm2'));
}
let acc = 0, prev = 0;
function loop(now) {
  const dt = Math.min(60, now - prev || 0); prev = now; if (!paused) acc += dt * (slow ? .22 : 1);
  let n = 0; while (acc >= STEP && n++ < 4) { step(); acc -= STEP; } if (acc > STEP) acc = 0;
  if (paused && drag?.b) { const b = drag.b, r = ends(drag.c)[0], dx = drag.c.pointB.x - r.x, dy = drag.c.pointB.y - r.y, group = b.e.b; for (const o of group) { Body.translate(o, { x: dx, y: dy }); o.px = o.position.x; o.py = o.position.y; } for (const j of joints) if (j.kind === 'hold' && j.b.e === b.e) { Body.translate(j.a, { x: dx, y: dy }); j.a.px = j.a.position.x; j.a.py = j.a.position.y; } }
  if (ctl) { if (!ents.includes(ctl) || !alive(ctl)) { say('Your ' + ctl.def.name.toLowerCase() + ' is gone'); setCtl(null); } else { cam.x += (torsoOf(ctl).position.x - cam.x) * .09; limit(); } }
  draw(paused ? 1 : acc / STEP); monitor(); requestAnimationFrame(loop);
}
function start(d) {
  shelf(); slots(); setPause(false); resize(); addEventListener('resize', resize);
  if (d?.ents) try { load(d); } catch { clearAll(); scene(); } else { scene(); cam.y = 1e4; }
  limit(); requestAnimationFrame(loop);
}
window.VP = { get ents() { return ents; }, join, get joints() { return joints; }, get parts() { return parts; }, make, spawn, use, step, snap, load, clearAll, setMap, explode, grab, part, pose, cam, toScreen, select, setTool, setPause, hurt, aware, setCtl, setRage, keys, get ctl() { return ctl; }, scene, DEF, tick: () => tick };
const hot = window.claude?.hot; hot?.snapshot?.(snap);
hot?.ready ? hot.ready(start) : start(hot?.data);
}
