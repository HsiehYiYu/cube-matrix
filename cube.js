// Pure cube math: sticker slots, move matrices, determinants.
// Coordinates: x → R, y → U, z → F. Cubie centers in {-1,0,1}^3.

export const FACE_ORDER = ['U', 'L', 'F', 'R', 'B', 'D'];

export const FACE_INFO = {
  U: { n: [0, 1, 0], right: [1, 0, 0], up: [0, 0, -1], color: '#f4f4f2' },
  L: { n: [-1, 0, 0], right: [0, 0, 1], up: [0, 1, 0], color: '#ff7a1a' },
  F: { n: [0, 0, 1], right: [1, 0, 0], up: [0, 1, 0], color: '#16a952' },
  R: { n: [1, 0, 0], right: [0, 0, -1], up: [0, 1, 0], color: '#e0262f' },
  B: { n: [0, 0, -1], right: [-1, 0, 0], up: [0, 1, 0], color: '#1f63d8' },
  D: { n: [0, -1, 0], right: [1, 0, 0], up: [0, 0, 1], color: '#ffd21a' },
};

const add = (a, b) => a.map((v, i) => v + b[i]);
const scale = (a, s) => a.map((v) => v * s);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const key = (p, n) => p.join(',') + '|' + n.join(',');

// 48 non-center sticker slots, 8 per face, in face order U L F R B D.
export const SLOTS = [];
const slotIndex = new Map();
for (const f of FACE_ORDER) {
  const { n, right, up } = FACE_INFO[f];
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      if (row === 1 && col === 1) continue;
      const pos = add(add(n, scale(right, col - 1)), scale(up, 1 - row));
      const slot = { face: f, label: f + (row * 3 + col + 1), pos, n };
      slotIndex.set(key(pos, n), SLOTS.length);
      SLOTS.push(slot);
    }
  }
}

export const AXES = ['x', 'y', 'z'];

// +90° (counter-clockwise looking from +axis toward origin)
const BASE = [
  [[1, 0, 0], [0, 0, -1], [0, 1, 0]],
  [[0, 0, 1], [0, 1, 0], [-1, 0, 0]],
  [[0, -1, 0], [1, 0, 0], [0, 0, 1]],
];

export function identity(n) {
  return Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)));
}

export function transpose(M) {
  return M[0].map((_, j) => M.map((row) => row[j]));
}

export function rotationMatrix(axis, q) {
  const M = BASE[axis].map((r) => r.slice());
  return q > 0 ? M : transpose(M);
}

export function applyM(M, v) {
  return M.map((row) => row[0] * v[0] + row[1] * v[1] + row[2] * v[2]);
}

// axis: 0/1/2, layer: -1/0/1, q: +1 (=+90° about +axis) or -1
export function moveSpec(axis, layer, q) {
  const R = rotationMatrix(axis, q);
  const perm = SLOTS.map((s, i) => {
    if (s.pos[axis] !== layer) return i;
    const j = slotIndex.get(key(applyM(R, s.pos), applyM(R, s.n)));
    if (j === undefined) throw new Error('slot not found');
    return j;
  });
  // P[j][i] = 1  ⇔  sticker in slot i moves to slot j
  const P = identity(SLOTS.length).map((r) => r.fill(0));
  perm.forEach((j, i) => { P[j][i] = 1; });
  return { axis, layer, q, R, perm, P, name: moveName(axis, layer, q) };
}

// Gaussian elimination with partial pivoting (exact for 0/±1 permutation & rotation matrices)
export function det(M) {
  const A = M.map((r) => r.slice());
  const n = A.length;
  let d = 1;
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    if (A[p][c] === 0) return 0;
    if (p !== c) { [A[p], A[c]] = [A[c], A[p]]; d = -d; }
    d *= A[c][c];
    for (let r = c + 1; r < n; r++) {
      const f = A[r][c] / A[c][c];
      if (f === 0) continue;
      for (let k = c; k < n; k++) A[r][k] -= f * A[c][k];
    }
  }
  return Math.round(d);
}

// Sign of permutation from cycle structure (used to cross-check det)
export function permSign(perm) {
  const seen = new Array(perm.length).fill(false);
  let s = 1;
  for (let i = 0; i < perm.length; i++) {
    if (seen[i]) continue;
    let len = 0, j = i;
    while (!seen[j]) { seen[j] = true; j = perm[j]; len++; }
    if (len % 2 === 0) s = -s;
  }
  return s;
}

// Standard notation. base = q that gives the clockwise (unprimed) turn.
const NAMES = {
  0: { '1': ['R', -1], '-1': ['L', 1], '0': ['M', 1] },
  1: { '1': ['U', -1], '-1': ['D', 1], '0': ['E', 1] },
  2: { '1': ['F', -1], '-1': ['B', 1], '0': ['S', -1] },
};
export function moveName(axis, layer, q) {
  const [letter, base] = NAMES[axis][String(layer)];
  return letter + (q === base ? '' : "'");
}

export { dot };
