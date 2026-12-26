// All artwork is drawn in code and cached as sprites. Light comes from the top left.
const TAU = Math.PI * 2, SPR = 4, cache = {};
function sprite(key, w, h, fn) {
  if (cache[key]) return cache[key];
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * SPR); c.height = Math.ceil(h * SPR);
  const x = c.getContext('2d');
  x.scale(SPR, SPR); x.translate(w / 2, h / 2); x.lineJoin = x.lineCap = 'round';
  fn(x);
  return cache[key] = { c, w, h };
}
function stamp(ctx, s) { ctx.drawImage(s.c, -s.w / 2, -s.h / 2, s.w, s.h); }
function dark(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  return 'rgb(' + [n >> 16, n >> 8 & 255, n & 255].map(v => Math.round(Math.min(255, v * k))).join() + ')';
}
// A shaded form: base colour, a shadow plane on the lower right, a light edge, a dark outline.
function form(x, p, col, d = 3) {
  x.save(); x.clip(p);
  x.fillStyle = dark(col, .74); x.fill(p);
  x.translate(-d, -d); x.fillStyle = col; x.fill(p);
  x.translate(d * 1.45, d * 1.45); x.strokeStyle = 'rgba(255,255,255,.28)'; x.lineWidth = 1.6; x.stroke(p);
  x.restore();
  x.strokeStyle = dark(col, .45); x.lineWidth = 1.3; x.stroke(p);
}
const P = d => new Path2D(d);
const rr = (a, b, w, h, r = 3) => { const p = new Path2D(); p.roundRect(a, b, w, h, r); return p; };
const el = (a, b, rx, ry = rx, t = 0) => { const p = new Path2D(); p.ellipse(a, b, rx, ry, t, 0, TAU); return p; };
const line = (x, d, col, w = 1.5) => { x.strokeStyle = col; x.lineWidth = w; x.stroke(P(d)); };
const LEAF = '#4fae3a';

const VEG = {
  tomato: { name: 'Tomato', skin: '#e8392b', limb: '#4fae3a', juice: '#d81f16', tough: .8, note: 'Soft and very juicy',
    head(x) { form(x, el(0, 1, 22, 19), '#e8392b'); form(x, P('M0-19C5-24 14-22 17-15 10-17 7-14 5-10 2-13-1-13-4-9-6-14-11-16-17-14-13-22-5-23 0-19Z'), LEAF, 1); line(x, 'M0-18Q0-24 4-27', '#2f7a22', 3); } },
  carrot: { name: 'Carrot', skin: '#f5821f', limb: '#f59a3f', juice: '#ff8a1c', tough: 1, note: 'A reliable all-rounder',
    head(x) { for (const d of ['M-2-16C-14-24-13-34-9-38-4-32-1-26 0-16Z', 'M2-16C14-24 14-33 11-37 5-32 1-26 0-16Z', 'M0-15C-6-26-3-38 1-42 5-36 6-26 0-15Z']) form(x, P(d), LEAF, 1); form(x, P('M-18-9C-18-19 18-19 18-9 18 6 8 23 0 25-8 23-18 6-18-9Z'), '#f5821f'); line(x, 'M-17-3Q-12-1-9-2M16 5Q12 7 9 6M-9 14Q-6 15-4 14', '#c45a0c'); } },
  broccoli: { name: 'Broccoli', skin: '#9ccf5a', limb: '#8cc24c', juice: '#7fc241', tough: 1.1, note: 'Sturdy, with a good head of hair',
    head(x) { form(x, P('M-13-8L-11 15Q0 23 11 15L13-8Z'), '#a9d865'); for (const [a, b, r] of [[-17, -9, 10], [17, -9, 10], [-10, -19, 11], [10, -20, 11], [0, -12, 12]]) form(x, el(a, b, r), '#2f8f3c'); x.fillStyle = '#6cc25a'; for (let i = 0; i < 16; i++) x.fill(el(-20 + (i * 17) % 40, -25 + (i * 7) % 17, 1.1)); } },
  eggplant: { name: 'Eggplant', skin: '#6a2c91', limb: '#8448ab', juice: '#a34fd0', tough: 1.2, note: 'Smooth and tough-skinned',
    head(x) { form(x, P('M0-27C12-26 14-12 18-1 23 14 11 22 0 22-11 22-23 14-18-1-14-12-12-26 0-27Z'), '#6a2c91'); form(x, P('M-13-19C-9-30 9-30 13-19 9-20 7-16 6-13 3-17-1-17-3-13-6-18-9-19-13-19Z'), LEAF, 1); line(x, 'M0-27Q0-33 4-35', '#2f7a22', 4); line(x, 'M-13 0Q-11-8-8-11', '#c78be8', 2.5); } },
  pumpkin: { name: 'Pumpkin', skin: '#f08a1d', limb: '#5f9e35', juice: '#ffab2e', tough: 2, note: 'Takes twice the punishment',
    head(x) { form(x, el(-13, 1, 12, 18), '#e27912'); form(x, el(13, 1, 12, 18), '#e27912'); form(x, el(0, 1, 13, 20), '#f7962a'); form(x, P('M-4-18Q-3-26-8-30L-1-31Q4-26 5-18Z'), '#5f8a2c', 1); } },
  corn: { name: 'Corn', skin: '#ffd23c', limb: '#6fb53c', juice: '#ffe27a', tough: 1, note: 'Turns to popcorn when it burns',
    head(x) { const p = P('M0-34C13-33 16-14 16 2 16 16 8 22 0 22-8 22-16 16-16 2-16-14-13-33 0-34Z'); form(x, p, '#ffd23c'); x.save(); x.clip(p); x.strokeStyle = '#dc9d14'; x.lineWidth = 1; for (let i = -30; i < 24; i += 7) for (let j = -18; j < 20; j += 7) x.stroke(rr(j, i, 6.4, 6.4, 2.5)); x.restore(); form(x, P('M-6 23C-24 18-26 2-23-11-15-4-10 10-6 23Z'), LEAF, 1); form(x, P('M6 23C24 18 26 2 23-11 15-4 10 10 6 23Z'), LEAF, 1); } },
  onion: { name: 'Onion', skin: '#d873a8', limb: '#eebad4', juice: '#f3c6de', tough: .9, note: 'Makes everyone nearby cry',
    head(x) { form(x, P('M0-32C2-20 21-16 22 1 22 15 10 21 0 21-10 21-22 15-22 1-21-16-2-20 0-32Z'), '#d873a8'); line(x, 'M0-24C-9-13-13 4-7 19M0-24C9-13 13 4 7 19M-3-19C-17-10-20 4-15 14M3-19C17-10 20 4 15 14', '#ad4c80', 1.1); line(x, 'M-3 21L-5 25M0 21V26M3 21L5 25', '#8f6a4d'); } },
  potato: { name: 'Potato', skin: '#c79a5b', limb: '#b58646', juice: '#ecd9a0', tough: 1.4, note: 'Electricity heals it',
    head(x) { form(x, P('M-6-23C8-28 20-15 19-2 18 12 14 23 0 22-15 22-22 10-19-3-17-13-15-20-6-23Z'), '#c79a5b'); x.fillStyle = '#8f6632'; for (const [a, b] of [[-11, -12], [12, -9], [-12, 9], [9, 15], [2, -17]]) x.fill(el(a, b, 1.9, 1.2, .4)); } },
  chili: { name: 'Chili', skin: '#c9141c', limb: '#e0403a', juice: '#ff4a1c', tough: .9, note: 'Fireproof, and bursts into flame when hurt',
    head(x) { form(x, P('M-15-13C-15-24 15-24 16-12 17 4 12 17-2 26-7 28-9 25-6 22-11 14-15 2-15-13Z'), '#d8161e'); form(x, P('M-16-12C-15-25 15-25 17-11 11-15 6-14 1-11-5-15-11-15-16-12Z'), '#3f8f2e', 1); line(x, 'M0-22Q-1-32 7-35', '#3f8f2e', 4); line(x, 'M-10-5Q-10 5-6 12', '#ff8d7a', 2.5); } }
};
function vegSprite(t, kind) {
  const v = VEG[t];
  if (kind === 'head') return sprite(t + 'head', 60, 90, v.head);
  if (kind === 'torso') return sprite(t + 'torso', 40, 60, x => {
    const p = P('M-12-22Q0-28 12-22Q16-4 13 20Q0 28-13 20Q-16-4-12-22Z'); form(x, p, v.skin);
    x.save(); x.clip(p);
    if (t === 'corn') { x.strokeStyle = '#dc9d14'; x.lineWidth = 1; for (let i = -25; i < 26; i += 7) for (let j = -18; j < 18; j += 7) x.stroke(rr(j, i, 6.4, 6.4, 2.5)); }
    if (t === 'onion') line(x, 'M-6-26Q-11 0-5 26M6-26Q11 0 5 26', '#ad4c80', 1.1);
    if (t === 'pumpkin') line(x, 'M-6-26Q-11 0-5 26M6-26Q11 0 5 26', '#b85d08', 1.4);
    if (t === 'carrot') line(x, 'M-15-10H-7M15 0H7M-15 11H-9', '#c45a0c', 1.4);
    if (t === 'potato') { x.fillStyle = '#8f6632'; x.fill(el(-6, -8, 2, 1.2)); x.fill(el(5, 7, 2, 1.2)); }
    x.restore();
  });
  const leg = kind.includes('leg'), low = kind[0] === 'l', w = leg ? 12 : 9.5, h = (leg ? (low ? 32 : 30) : 26) + 5;
  return sprite(t + (low ? 'l' : 'u') + (leg ? 'leg' : 'arm'), 34, 50, x => {
    form(x, rr(-w / 2, -h / 2, w, h - (low && leg ? 3 : 0), w / 2), v.limb, 2);
    if (low && leg) form(x, P(`M-6 ${h / 2 - 9}Q2 ${h / 2 - 12} 11 ${h / 2 - 5}Q13 ${h / 2 - 2} 10 ${h / 2 - 2}H-6Z`), v.skin, 1.5);
    if (low && !leg) form(x, el(0, h / 2 - 4, 6), v.skin, 1.5);
  });
}
function face(ctx, e, t) {
  const cute = e.hp > 0, hurt = cute && (e.ko > 0 || e.hp < 35 || e.pain > 35 || e.flinch > 0), y = e.type === 'broccoli' ? 6 : 1;
  ctx.lineCap = 'round'; ctx.lineWidth = 2; ctx.strokeStyle = ctx.fillStyle = '#21101c';
  for (const s of [-3, 9]) {
    ctx.beginPath();
    if (!cute) { ctx.moveTo(s - 3, y - 3); ctx.lineTo(s + 3, y + 3); ctx.moveTo(s + 3, y - 3); ctx.lineTo(s - 3, y + 3); ctx.stroke(); }
    else if (e.rage) { const k = s < 0 ? 1 : -1; ctx.fillStyle = '#fff'; ctx.ellipse(s, y, 4.6, 5, 0, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.fillStyle = '#e0141c'; ctx.arc(s + 1, y + .8, 2.6, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.lineWidth = 3; ctx.moveTo(s - 5 * k, y - 7); ctx.lineTo(s + 4 * k, y - 3); ctx.stroke(); ctx.lineWidth = 2; }
    else if (hurt) { const k = s < 0 ? 1 : -1; ctx.moveTo(s - 3 * k, y - 3); ctx.lineTo(s + 2 * k, y); ctx.lineTo(s - 3 * k, y + 3); ctx.stroke(); }
    else if ((t + e.id * 37) % 210 < 7) { ctx.moveTo(s - 3, y); ctx.lineTo(s + 3, y); ctx.stroke(); }
    else { ctx.fillStyle = '#fff'; ctx.ellipse(s, y, 4.2, 5, 0, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.fillStyle = '#21101c'; ctx.ellipse(s + 1.2, y + .6, 2.3, 3, 0, 0, TAU); ctx.fill(); }
  }
  ctx.beginPath();
  if (!cute) { ctx.moveTo(0, y + 10); ctx.lineTo(7, y + 10); }
  else if (e.rage) { ctx.fillStyle = '#21101c'; ctx.ellipse(3.5, y + 10, 5, 3.4, 0, 0, TAU); ctx.fill(); }
  else if (hurt) ctx.arc(3.5, y + 13, 3.5, Math.PI, TAU);
  else ctx.arc(3.5, y + 7, 4, .3, Math.PI - .3);
  ctx.stroke();
  if (e.tears > 0) { ctx.fillStyle = '#7fd4ff'; for (const s of [-5, 11]) { ctx.beginPath(); ctx.ellipse(s, y + 6 + (t + s * 4 & 15) * .6, 1.6, 2.6, 0, 0, TAU); ctx.fill(); } }
}

// Item artwork, drawn pointing right.
const WOOD = '#b9783f', STEEL = '#aeb8c4', INK = '#3a3d4a';
const plankMarks = (x, w, h) => { x.fillStyle = '#6b3f1b'; for (const a of [-1, 1]) for (const b of [-1, 1]) x.fill(el(a * (w / 2 - 5), b * (h / 2 - 5), 1.4)); };
const syringe = col => x => { form(x, rr(-13, -5, 24, 10, 2), '#e9f3f7', 1.5); x.fillStyle = col; x.fill(rr(-7, -3.4, 16, 6.8, 1)); line(x, 'M11 0H22', '#7b8794', 1.4); line(x, 'M-13 0H-20M-20-5V5', '#56606c', 2.4); };
const DRAW = {
  knife(x) { form(x, P('M-6-5H18Q28-3 30 3L-6 5Z'), '#d5dde4', 2); form(x, rr(-28, -4.5, 23, 9, 4), INK, 2); },
  cleaver(x) { form(x, rr(-6, -13, 34, 26, 3), '#c9d2da', 3); form(x, rr(-30, -10, 25, 8, 4), WOOD, 2); x.fillStyle = '#5b6673'; x.fill(el(22, -8, 2.4)); },
  sword(x) { form(x, P('M-26-4H38L48 0 38 4H-26Z'), '#dce5ec', 2); line(x, 'M-22 0H36', '#8e9aa6', 1.2); form(x, rr(-29, -11, 5, 22, 2), '#e2b33c', 1); form(x, rr(-47, -3.5, 19, 7, 3), '#7a2f2a', 1.5); },
  fork(x) { line(x, 'M-54 0H24', '#6b3f1b', 6); line(x, 'M-54-1H24', '#c98a4d', 3.4); line(x, 'M24-10V10M24-10H52M24 0H55M24 10H52', '#56606c', 4); line(x, 'M25-11H51M25-1H54M25 9H51', '#c3ccd5', 1.6); },
  axe(x) { form(x, rr(-36, -3.5, 66, 7, 3), WOOD, 1.5); form(x, P('M16-7H30V8Q36 15 34 21 20 22 10 17 15 9 16-7Z'), '#c0c9d2', 2.5); },
  bat(x) { form(x, P('M-36-3Q-10-3 8-8 34-11 36 0 34 11 8 8-10 3-36 3Z'), '#d99b55', 2.5); form(x, rr(-39, -5, 6, 10, 2), INK, 1); },
  pan(x) { form(x, rr(-34, -4, 34, 7, 3), INK, 1.5); form(x, el(16, 0, 17, 14), '#4a4f5e', 3); x.fillStyle = '#2c2f3a'; x.fill(el(16, 0, 12, 9.5)); },
  pistol(x) { form(x, P('M-14-2H-4L-7 14H-17Z'), '#6a4028', 2); form(x, rr(-17, -10, 36, 10, 2), '#565c6d', 2); line(x, 'M-3 1Q3 7 5 0', '#2c2f3a', 2); },
  shotgun(x) { form(x, P('M-44 0L-20-7H-10V4H-20L-42 10Z'), WOOD, 2); form(x, rr(-14, -7, 58, 7, 2), '#565c6d', 1.5); form(x, rr(8, 0, 22, 6, 2), WOOD, 1.5); },
  rifle(x) { form(x, P('M-42-5H-22V5L-42 9Z'), INK, 2); form(x, P('M-18 2H-9L-12 14H-20Z'), INK, 1); form(x, P('M0 2H9Q9 11 14 16L6 18Q0 11 0 2Z'), '#565c6d', 1); form(x, rr(-24, -8, 44, 11, 2), '#6c8a45', 2); form(x, rr(20, -5, 24, 4, 1), '#454a59', 1); },
  bazooka(x) { form(x, P('M-6 6H4L2 19H-7Z'), INK, 1); form(x, rr(-42, -9, 80, 17, 3), '#5b7c3c', 3); form(x, rr(34, -12, 10, 23, 2), '#4a6530', 2); form(x, rr(-47, -11, 8, 21, 2), '#4a6530', 2); form(x, rr(-4, -16, 14, 7, 2), INK, 1); },
  flamer(x) { form(x, rr(-34, -2, 30, 15, 6), '#e04a2a', 2.5); form(x, rr(-30, -10, 48, 9, 3), '#6b7282', 2); form(x, P('M18-9L36-11V1L18-2Z'), '#e2b33c', 1.5); },
  freezer(x) { form(x, rr(-32, -2, 28, 15, 6), '#3aa9e0', 2.5); form(x, rr(-28, -10, 44, 9, 3), '#dfe9f0', 2); form(x, P('M16-11H26L34-7V-2L26 1H16Z'), '#78d2f5', 1.5); },
  hose(x) { form(x, rr(-32, -10, 34, 20, 8), '#d8302c', 3); form(x, rr(2, -5, 12, 8, 2), INK, 1); form(x, P('M14-4L32-9V7L14 2Z'), '#454a59', 1.5); x.fillStyle = '#fff'; x.fill(rr(-24, -4, 16, 8, 2)); },
  grenade(x) { form(x, el(0, 3, 11, 13), '#4f7d38', 3); line(x, 'M-9-2H9M-10 6H10M-3-9V15M4-9V15', '#2f5120', 1.1); form(x, rr(-5, -15, 10, 6, 1), STEEL, 1); line(x, 'M4-13Q13-10 11 0', '#7b8794', 2.4); },
  dynamite(x) { for (const b of [-8, 0]) form(x, rr(-19, b, 36, 9, 2), '#db2f27', 2); form(x, rr(-6, -9.5, 10, 20, 1), INK, 1); line(x, 'M17-1Q25-3 23-12', '#d9c08a', 2); },
  mine(x) { form(x, P('M-23 7Q-20-4 0-4T23 7Z'), '#6a7050', 2.5); form(x, rr(-8, -8, 16, 5, 2), '#e8392b', 1); },
  melon(x) { const p = el(0, 0, 27); form(x, p, '#49a63b', 5); x.save(); x.clip(p); for (const a of [-18, -6, 7, 19]) line(x, `M${a * .6}-28Q${a * 1.9} -10 ${a * 1.3} 0T${a * .6} 28`, '#1f6a28', 4.5); x.restore(); line(x, 'M4-27Q6-36 14-36', '#8a6a3c', 3); x.fillStyle = '#ffe27a'; x.fill(el(15, -36, 3)); },
  barrel(x) { form(x, rr(-19, -28, 38, 56, 5), '#df3d2b', 4); line(x, 'M-19-11H19M-19 11H19', '#8d1c12', 3); form(x, P('M0-9L9 7H-9Z'), '#ffd23c', 1); line(x, 'M0-3V2M0 4.6V4.7', '#21101c', 2); },
  crate(x) { form(x, rr(-25, -25, 50, 50, 2), '#c98a4d', 0); line(x, 'M-19 19L19-19', '#7a4a22', 11); line(x, 'M-19 19L19-19', '#d99b5c', 8.5); x.strokeStyle = '#7a4a22'; x.lineWidth = 9; x.strokeRect(-20.5, -20.5, 41, 41); x.strokeStyle = '#d99b5c'; x.lineWidth = 6.8; x.strokeRect(-20.5, -20.5, 41, 41); plankMarks(x, 48, 48); },
  plank(x) { form(x, rr(-65, -7, 130, 14, 2), '#c98a4d', 3); line(x, 'M-54-2H-10M4 1H50', '#96602f', 1.1); plankMarks(x, 128, 13); },
  stone(x) { form(x, rr(-26, -26, 52, 52, 5), '#9a9da6', 5); line(x, 'M-12-14L-4-6-8 3M10 9L17 14', '#6b6e78', 1.4); },
  girder(x) { form(x, rr(-70, -9, 140, 18, 1), '#c85a35', 0); x.fillStyle = '#8d3519'; x.fill(rr(-68, -4.5, 136, 9, 0)); for (let i = -60; i < 65; i += 24) line(x, `M${i}-4L${i + 12} 4L${i + 24}-4`, '#d9724d', 2.2); },
  glass(x) { x.fillStyle = 'rgba(170,228,245,.5)'; const p = rr(-6, -42, 12, 84, 1); x.fill(p); x.strokeStyle = '#e9fbff'; x.lineWidth = 1.6; x.stroke(p); line(x, 'M-3-28V-4M2 6V20', '#fff', 1.6); },
  ball(x) { const p = el(0, 0, 19); form(x, p, '#f7f3ea', 4); x.save(); x.clip(p); for (let i = 0; i < 3; i++) { x.fillStyle = ['#e8392b', '#2f9bdc', '#ffd23c'][i]; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, 20, i * TAU / 3, i * TAU / 3 + TAU / 6); x.fill(); } x.restore(); x.fillStyle = '#fff'; x.fill(el(0, 0, 4)); },
  anvil(x) { form(x, P('M-34-17H28V-7Q14-3 11 5L18 17H-18L-11 5Q-14-2-22-4-32-7-34-17Z'), '#5a6070', 3.5); },
  tire(x) { form(x, el(0, 0, 22), '#33343f', 4); form(x, el(0, 0, 11), '#c3ccd5', 2); x.fillStyle = '#56606c'; for (let i = 0; i < 5; i++) x.fill(el(Math.cos(i * TAU / 5) * 6.5, Math.sin(i * TAU / 5) * 6.5, 1.7)); x.strokeStyle = '#1b1b22'; x.lineWidth = 2; for (let i = 0; i < 16; i++) { const a = i * TAU / 16; x.beginPath(); x.moveTo(Math.cos(a) * 18, Math.sin(a) * 18); x.lineTo(Math.cos(a) * 21.5, Math.sin(a) * 21.5); x.stroke(); } },
  shard(x) { x.fillStyle = 'rgba(190,236,250,.75)'; const p = P('M-9 7L-3-9 9 4Z'); x.fill(p); x.strokeStyle = '#fff'; x.lineWidth = 1; x.stroke(p); },
  splinter(x) { form(x, P('M-20-5H14L21-1 16 5H-17L-21 1Z'), '#c98a4d', 1.5); },
  rocket(x) { form(x, P('M-15-5H6Q14-4 17 0 14 4 6 5H-15Z'), '#d8302c', 1.5); form(x, P('M-15-9L-7-4V4L-15 9Z'), INK, 1); },
  thruster(x) { form(x, P('M-26-13L-10-9V9L-26 13Z'), '#454a59', 2); form(x, P('M-12-12H12Q24-9 26 0 24 9 12 12H-12Z'), '#f0f2f4', 3); x.fillStyle = '#e8392b'; x.fill(rr(-6, -12, 7, 24, 0)); },
  motor(x) { form(x, el(0, 0, 25), '#454a59', 4); x.fillStyle = '#ffd23c'; for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, 18, i * TAU / 4, i * TAU / 4 + TAU / 8); x.fill(); } form(x, el(0, 0, 8), STEEL, 2); },
  saw(x) { let d = ''; for (let i = 0; i < 32; i++) { const a = i * TAU / 32, r = i % 2 ? 22 : 29; d += (i ? 'L' : 'M') + (Math.cos(a) * r).toFixed(1) + ' ' + (Math.sin(a) * r).toFixed(1); } form(x, P(d + 'Z'), '#cbd4dc', 4); form(x, el(0, 0, 9), '#e8392b', 2); line(x, 'M-15-6Q-13-12-7-15M15 6Q13 12 7 15', '#8e9aa6', 1.6); },
  magnet(x) { form(x, P('M20-23H-2A23 23 0 0 0-2 23H20V10H-1A10 10 0 0 1-1-10H20Z'), '#e02f2f', 3); form(x, rr(12, -23, 11, 13, 1), '#e3e9ee', 1); form(x, rr(12, 10, 11, 13, 1), '#e3e9ee', 1); },
  tesla(x) { form(x, P('M-20 30L-13 16H13L20 30Z'), INK, 2); form(x, rr(-6, -16, 12, 34, 2), '#c9682f', 1); for (let i = -13; i < 16; i += 5) line(x, `M-7 ${i}L7 ${i + 2}`, '#f0a060', 2); form(x, el(0, -21, 19, 9), '#cbd4dc', 3); },
  fan(x) { form(x, rr(-22, 10, 36, 14, 3), INK, 2); form(x, P('M-20-20H4Q16-20 20-24V10Q12 6 4 8H-20Z'), '#3fa7a0', 3); line(x, 'M20-22V9M14-19V7', '#dff5f1', 2); },
  cart(x) { form(x, P('M-68-6H28L36-24H58L70-4V13H-68Z'), '#2f9bdc', 4); x.fillStyle = '#d5f1fb'; x.fill(P('M37-8L42-19H55L62-8Z')); form(x, rr(-70, -14, 6, 26, 2), '#1f6fa3', 1); x.fillStyle = '#ffe27a'; x.fill(el(67, 3, 3, 4)); },
  heal: syringe('#4fce5a'), revive: syringe('#ffd23c'), poison: syringe('#8a3fc0'), frost: syringe('#5cc9f5'), hot: syringe('#ff4a1c'), fizz: syringe('#ff8fc7')
};

// Backdrops. Each paints in screen space; `far(k)` gives a parallax x offset.
const MAPS = {
  chamber: { name: 'Chamber', g: 1, floor: '#2a2b30', top: '#8d9097', back(x, W, H, gy, z, far) {
    x.fillStyle = '#5d6068'; x.fillRect(0, 0, W, H);
    // Concrete panels that move with the floor, so they double as a measuring grid
    const k = 150 * z, o = (W / 2 + far(1)) % k; x.lineWidth = Math.max(1, 2 * z);
    for (const [d, c] of [[0, '#4b4e55'], [1.6 * z, '#6d7079']]) { x.strokeStyle = c; x.beginPath(); for (let i = o - k; i < W + k; i += k) { x.moveTo(i + d, 0); x.lineTo(i + d, H); } for (let j = gy; j > -k; j -= k) { x.moveTo(0, j + d); x.lineTo(W, j + d); } x.stroke(); }
    x.fillStyle = '#4b4e55'; for (let i = o - k; i < W + k; i += k) for (let j = gy; j > -k; j -= k) for (const [a, b] of [[16, -16], [-16, -16], [16, 16], [-16, 16]]) x.fillRect(i + a * z - 1.5 * z, j + b * z - 1.5 * z, 3 * z, 3 * z);
    // Hanging lamps
    const L = 600 * z, l0 = (W / 2 + far(1) + 75 * z) % L, top = gy - 520 * z;
    for (let i = l0 - L; i < W + L; i += L) { const g = x.createLinearGradient(0, top, 0, gy); g.addColorStop(0, 'rgba(255,246,214,.34)'); g.addColorStop(1, 'rgba(255,246,214,.03)'); x.fillStyle = g; x.beginPath(); x.moveTo(i - 34 * z, top); x.lineTo(i + 34 * z, top); x.lineTo(i + 250 * z, gy); x.lineTo(i - 250 * z, gy); x.fill(); x.fillStyle = '#26272b'; x.fillRect(i - 1.5 * z, 0, 3 * z, Math.max(0, top - 18 * z)); x.beginPath(); x.moveTo(i - 14 * z, top - 20 * z); x.lineTo(i + 14 * z, top - 20 * z); x.lineTo(i + 40 * z, top); x.lineTo(i - 40 * z, top); x.fill(); x.fillStyle = '#fff6d6'; x.fillRect(i - 34 * z, top, 68 * z, 5 * z); }
    const s = x.createLinearGradient(0, gy - 130 * z, 0, gy); s.addColorStop(0, 'rgba(20,21,25,0)'); s.addColorStop(1, 'rgba(20,21,25,.38)'); x.fillStyle = s; x.fillRect(0, gy - 130 * z, W, 130 * z);
  } },
  garden: { name: 'Garden', g: 1, floor: '#6b4226', top: '#58a83c', back(x, W, H, gy, z, far, t) {
    const s = x.createLinearGradient(0, 0, 0, gy); s.addColorStop(0, '#45b3e8'); s.addColorStop(1, '#d3f1ec'); x.fillStyle = s; x.fillRect(0, 0, W, H);
    x.fillStyle = '#fff3b8'; x.beginPath(); x.arc(W * .78 + far(.02), Math.max(120, gy * .25), 38, 0, TAU); x.fill();
    x.fillStyle = 'rgba(255,255,255,.85)'; for (let i = -3; i < 6; i++) { const a = i * 430 + far(.08) + t * .06 % 430, b = gy * .3 + (i & 1) * 60; x.beginPath(); x.ellipse(a, b, 70, 17, 0, 0, TAU); x.ellipse(a - 18, b - 14, 32, 22, 0, 0, TAU); x.ellipse(a + 22, b - 9, 26, 16, 0, 0, TAU); x.fill(); }
    hills(x, W, H, gy, z, far(.15), 210, '#a5d9b0', 330); hills(x, W, H, gy, z, far(.3), 130, '#74c07c', 240);
    // Greenhouse
    x.save(); x.translate(W / 2 + far(.5) + 270 * z, gy); x.scale(z, z); x.fillStyle = 'rgba(226,250,247,.75)'; const p = P('M-130 0V-110Q-130-190 0-215 130-190 130-110V0Z'); x.fill(p); x.strokeStyle = '#fff'; x.lineWidth = 6; x.stroke(p); x.lineWidth = 3.5; x.stroke(P('M-65 0V-195M0 0V-215M65 0V-195M-130-110H130M-130-55H130')); x.fillStyle = '#4b9d47'; for (let i = -110; i < 120; i += 28) x.fill(el(i, -12, 17, 22 + (i & 12))); x.restore();
    // Fence
    x.save(); x.translate(far(.75) % (46 * z) - 46 * z, gy); x.scale(z, z); x.fillStyle = '#e9d9b8'; x.fillRect(0, -58, W / z + 100, 8); x.fillRect(0, -26, W / z + 100, 8); for (let i = 0; i < W / z + 100; i += 46) { x.fillStyle = '#f8eed8'; x.fill(P(`M${i} 0V-74L${i + 13}-88 ${i + 26}-74V0Z`)); x.fillStyle = '#d3bf98'; x.fillRect(i + 20, -78, 6, 78); } x.restore();
  } },
  kitchen: { name: 'Kitchen', g: 1, floor: '#7a4a2c', top: '#d99a5c', back(x, W, H, gy, z, far) {
    x.fillStyle = '#f2c14e'; x.fillRect(0, 0, W, H); const k = 60 * z, o = far(.6) % k;
    x.save(); x.beginPath(); x.rect(0, gy - 250 * z, W, 250 * z); x.clip(); x.fillStyle = '#e7f3ef'; x.fillRect(0, 0, W, H); x.strokeStyle = '#a9cfc7'; x.lineWidth = 2.5 * z; x.beginPath(); for (let i = o - k; i < W + k; i += k) { x.moveTo(i, 0); x.lineTo(i, H); } for (let j = gy; j > gy - 260 * z; j -= k) { x.moveTo(0, j); x.lineTo(W, j); } x.stroke(); x.restore();
    x.fillStyle = '#2d7a74'; x.fillRect(0, gy - 262 * z, W, 14 * z);
    x.save(); x.translate(W / 2 + far(.6), gy); x.scale(z, z);
    form(x, rr(-90, -520, 250, 220, 6), '#ffffff', 5); x.fillStyle = '#8fd6ee'; x.fillRect(-76, -506, 104, 192); x.fillRect(42, -506, 104, 192); x.fillStyle = '#7cc16b'; x.fill(P('M-76-350Q-30-395 28-352V-314H-76ZM42-352Q100-392 146-345V-314H42Z'));
    for (const s of [-420, 420]) { form(x, rr(s - 120, -400, 240, 14, 3), WOOD, 3); for (let i = 0; i < 5; i++) { const c = ['#e8392b', '#2f9bdc', '#4fae3a', '#f5821f', '#8448ab'][i]; form(x, rr(s - 105 + i * 44, -446, 32, 46, 6), c, 4); form(x, rr(s - 102 + i * 44, -455, 26, 10, 2), '#e3e9ee', 1); } }
    x.restore();
  } },
  moon: { name: 'Moon', g: .17, floor: '#77757f', top: '#d5d2da', back(x, W, H, gy, z, far) {
    x.fillStyle = '#17131f'; x.fillRect(0, 0, W, H); x.fillStyle = '#fff'; for (let i = 0; i < 130; i++) { const a = ((i * 397.3 + far(.03)) % W + W) % W; x.globalAlpha = .35 + (i % 7) / 10; x.fillRect(a, (i * 211.7) % Math.max(1, gy), 1 + i % 3 * .7, 1 + i % 3 * .7); } x.globalAlpha = 1;
    x.save(); x.translate(W * .72 + far(.04), Math.max(130, gy * .3)); const p = el(0, 0, 62); x.clip(p); x.fillStyle = '#2f9bdc'; x.fill(p); x.fillStyle = '#5cbf5c'; x.fill(P('M-50-30Q-20-56 2-34T-6 4-34 16-50-30ZM14 4Q40-12 58 10T36 48 14 4Z')); x.fillStyle = '#fffa'; x.fill(el(-10, -46, 34, 6)); x.fillStyle = '#0a0a1a99'; x.fill(P('M20-66A66 66 0 0 1 20 66 110 110 0 0 0 20-66Z')); x.restore();
    hills(x, W, H, gy, z, far(.2), 130, '#403c4a', 300); hills(x, W, H, gy, z, far(.45), 60, '#5f5b69', 190);
  } }
};
function hills(x, W, H, gy, z, o, h, col, w) {
  x.fillStyle = col; x.beginPath(); x.moveTo(0, H); w *= z; h *= z;
  for (let i = 0; i <= W + 12; i += 12) { const u = (i - o - W / 2) / w; x.lineTo(i, gy - h * (.62 + .25 * Math.sin(u) + .13 * Math.sin(u * 2.3 + 1))); }
  x.lineTo(W + 12, H); x.fill();
}

// X-ray view
function bones(x, b, e) {
  const c = b.broken ? '#ff6a5a' : '#f3efe2', k = b.k; x.lineCap = 'round';
  if (k === 'head') { x.fillStyle = c; x.fill(el(1, -2, 13, 12)); x.fill(rr(-5, 6, 13, 9, 3)); x.fillStyle = '#1b1c20'; x.fill(el(-2, -1, 3.2, 4)); x.fill(el(8, -1, 3, 4)); return; }
  if (k === 'torso') { line(x, 'M0-22V22', c, 4); line(x, 'M-9-14Q0-19 9-14M-10-6Q0-11 10-6M-9 2Q0-3 9 2M-9 19Q0 13 9 19', c, 2.6); const s = 1 + ((e.beat || 0) % 1 < .15 && e.pulse > 4 ? .3 : 0); x.fillStyle = e.pulse > 4 ? '#ff4a5a' : '#6b4148'; x.fill(el(3, -9, 4.6 * s, 5.2 * s)); return; }
  const h = k.includes('leg') ? 12 : 10;
  if (b.broken) line(x, `M-1 ${-h}L1-2M4 1L-1 ${h}`, c, 4); else line(x, `M0 ${-h}V${h}`, c, 4);
  x.fillStyle = c; for (const y of [-h, h]) { x.fill(el(-2, y, 2.6)); x.fill(el(2, y, 2.6)); }
}
