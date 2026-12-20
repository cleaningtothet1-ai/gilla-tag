// AI Test Room: one big closed arena far away from the map (only reachable with the owner panel's teleport).
// There is no start or finish: the AI moves around the whole room freely (turning, dodging, climbing) and each
// lesson is judged in timed rounds. The room changes with the lesson:
//   1 Running (empty floor)   2 Obstacles (blocks all over)   3 Monsters (empty, something hunts it)   4 Monsters + Obstacles
export const ROOM_X = 400, ROOM_Z = 0, ROOM_W = 32, ROOM_D = 32, WALL_H = 5;
export const ROOM_CX = ROOM_X + ROOM_W / 2, ROOM_CZ = ROOM_Z + ROOM_D / 2;
export const ROOM_SPAWN = [ROOM_CX, 0, ROOM_Z + 2]; // where the teleport puts you: by the south wall, facing the room
export const LESSONS = ['', 'Running', 'Obstacles', 'Monsters', 'Monsters + Obstacles'];
export const hasObstacles = k => k === 2 || k === 4;
export const hasMonster = k => k === 3 || k === 4;
// each round: how long it lasts and, for the movement lessons, the average speed it must keep up
export const ROUND_SECS = [0, 20, 25, 30, 30];
export const NEED_SPEED = [0, 2.5, 1.6, 0, 0];
export const inTestRoom = p => p.x > ROOM_X - 1 && p.x < ROOM_X + ROOM_W + 1 && p.z > ROOM_Z - 1 && p.z < ROOM_Z + ROOM_D + 1 && p.y > -2 && p.y < 8;

// obstacles scattered over the arena: [x, z (from the room's corner), width, depth, height]
export const OBST = [
  [5, 8, 3, 3, 0.5], [12, 9, 2, 4, 0.9], [22, 7, 4, 2, 0.7], [27, 12, 2, 2, 1.1], [6, 15, 4, 1.5, 1.0],
  [15, 15, 3, 3, 0.45], [20, 17, 1.5, 5, 0.8], [27, 20, 3, 2, 0.6], [4, 23, 2, 2, 0.8], [10, 22, 5, 1.5, 0.6],
  [17, 24, 2, 2, 1.05], [24, 26, 4, 2, 0.9], [8, 28, 3, 2, 0.45], [14, 29, 1.5, 1.5, 0.75], [28, 28, 2, 3, 1.0],
];
// is (x, z) a clear floor spot (not in an obstacle, not by a wall)?
export function clearSpot(x, z, obstacles, margin = 0.8) {
  if (x < ROOM_X + 1.2 || x > ROOM_X + ROOM_W - 1.2 || z < ROOM_Z + 1.2 || z > ROOM_Z + ROOM_D - 1.2) return false;
  if (!obstacles) return true;
  return !OBST.some(([ox, oz, w, d]) => x > ROOM_X + ox - margin && x < ROOM_X + ox + w + margin && z > ROOM_Z + oz - margin && z < ROOM_Z + oz + d + margin);
}
// a random clear spot, as far as possible from `away` (if given)
export function randomSpot(obstacles, away = null, tries = 16) {
  let best = null, bd = -1;
  for (let i = 0; i < tries * 4 && (!best || i < tries); i++) {
    const x = ROOM_X + 1.5 + Math.random() * (ROOM_W - 3), z = ROOM_Z + 1.5 + Math.random() * (ROOM_D - 3);
    if (!clearSpot(x, z, obstacles)) continue;
    const d = away ? Math.hypot(x - away.x, z - away.z) : Math.random();
    if (d > bd) { bd = d; best = [x, z]; }
    if (!away) break;
  }
  return best || [ROOM_CX, ROOM_CZ];
}

// every box of the room: {min:[x,y,z], max:[x,y,z], kind}. Obstacles come last.
export function roomBoxes() {
  const B = [], add = (x0, y0, z0, x1, y1, z1, kind) => B.push({ min: [x0, y0, z0], max: [x1, y1, z1], kind });
  const X0 = ROOM_X - 0.5, X1 = ROOM_X + ROOM_W + 0.5, Z0 = ROOM_Z - 0.5, Z1 = ROOM_Z + ROOM_D + 0.5;
  add(X0, -0.5, Z0, X1, 0, Z1, 'floor');
  add(X0, 0, Z0, ROOM_X, WALL_H, Z1, 'wall');
  add(ROOM_X + ROOM_W, 0, Z0, X1, WALL_H, Z1, 'wall');
  add(X0, 0, Z0, X1, WALL_H, ROOM_Z, 'wall');
  add(X0, 0, ROOM_Z + ROOM_D, X1, WALL_H, Z1, 'wall');
  add(X0, WALL_H, Z0, X1, WALL_H + 0.3, Z1, 'ceiling');
  for (const [x, z, w, d, h] of OBST) add(ROOM_X + x, 0, ROOM_Z + z, ROOM_X + x + w, h, ROOM_Z + z + d, 'obst');
  return B;
}
// triangles for the collision world. obstFirst/obstVerts: the obstacles' vertices, so the game can sink them
// under the floor when a lesson has no obstacles.
export function roomTriangles() {
  const boxes = roomBoxes(), pos = new Float32Array(boxes.length * 24), idx = new Uint32Array(boxes.length * 36);
  const F = [[0, 2, 3, 0, 3, 1], [4, 5, 7, 4, 7, 6], [0, 1, 5, 0, 5, 4], [2, 6, 7, 2, 7, 3], [0, 4, 6, 0, 6, 2], [1, 3, 7, 1, 7, 5]];
  boxes.forEach((b, n) => {
    for (let c = 0; c < 8; c++) { pos[n * 24 + c * 3] = c & 4 ? b.max[0] : b.min[0]; pos[n * 24 + c * 3 + 1] = c & 2 ? b.max[1] : b.min[1]; pos[n * 24 + c * 3 + 2] = c & 1 ? b.max[2] : b.min[2]; }
    let k = n * 36; for (const f of F) for (const v of f) idx[k++] = n * 8 + v;
  });
  const first = boxes.findIndex(b => b.kind === 'obst');
  return { pos, idx, obstFirst: first * 8, obstVerts: (boxes.length - first) * 8 };
}
// walking grid for the Grinner (it climbs over obstacles, slowly)
export function roomNav(withObstacles) {
  const S = 0.5, X0 = ROOM_X + 0.25, Z0 = ROOM_Z + 0.25, NX = Math.round((ROOM_W - 0.5) / S) + 1, NZ = Math.round((ROOM_D - 0.5) / S) + 1;
  const boxes = roomBoxes(), walls = boxes.filter(b => b.kind === 'wall'), obst = withObstacles ? boxes.filter(b => b.kind === 'obst') : [];
  const C = NX * NZ, node = new Int32Array(C).fill(-1), H = [], col = [];
  for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) {
    const x = X0 + i * S, z = Z0 + j * S, m = 0.4;
    if (walls.some(b => x > b.min[0] - m && x < b.max[0] + m && z > b.min[2] - m && z < b.max[2] + m)) continue;
    let h = 0; for (const b of obst) if (x > b.min[0] - 0.05 && x < b.max[0] + 0.05 && z > b.min[2] - 0.05 && z < b.max[2] + 0.05) h = Math.max(h, b.max[1]);
    node[i * NZ + j] = H.length; H.push(h); col.push(i * NZ + j);
  }
  const N = H.length, start = new Uint32Array(C + 1);
  for (let c = 0; c < C; c++) start[c + 1] = start[c] + (node[c] >= 0 ? 1 : 0);
  const nb = new Int32Array(N * 4).fill(-1), D = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (let n = 0; n < N; n++) {
    const i = Math.floor(col[n] / NZ), j = col[n] % NZ;
    for (let d = 0; d < 4; d++) { const a = i + D[d][0], b = j + D[d][1]; if (a < 0 || b < 0 || a >= NX || b >= NZ) continue; const m = node[a * NZ + b]; if (m >= 0 && Math.abs(H[m] - H[n]) < 1.2) nb[n * 4 + d] = m; }
  }
  return { X0, Z0, S, NX, NZ, N, start, col: Int32Array.from(col), H: Float32Array.from(H), nb, seen: new Uint32Array(N), prev: new Int32Array(N), stamp: 0, q: new Int32Array(N), climbSlow: withObstacles };
}
