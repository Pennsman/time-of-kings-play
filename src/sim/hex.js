// Pointy-top axial hex grid. Cell size 1 (centre to corner). Rotation index 0..5 = 60deg steps, 0 faces +x.
export const SQ3 = Math.sqrt(3);
export const DIRS = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]];
export const BOARD_R = 4;
export const cellX = (q, r) => SQ3 * (q + r / 2);
export const cellZ = (q, r) => 1.5 * r;
export function xzToCell(x, z) {
  const r = z / 1.5, q = x / SQ3 - r / 2, s = -q - r;
  let rq = Math.round(q), rr = Math.round(r), rs = Math.round(s);
  const dq = Math.abs(rq - q), dr = Math.abs(rr - r), ds = Math.abs(rs - s);
  if (dq > dr && dq > ds) rq = -rr - rs; else if (dr > ds) rr = -rq - rs;
  return { q: rq, r: rr };
}
export const hexDist = (q, r) => Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r));
export const inBoard = (q, r, R = BOARD_R) => hexDist(q, r) <= R;
export const dirAngle = (rot) => { const [dq, dr] = DIRS[((rot % 6) + 6) % 6]; return Math.atan2(cellZ(dq, dr), cellX(dq, dr)); };
export function allCells(R = BOARD_R) { const out = []; for (let q = -R; q <= R; q++) for (let r = -R; r <= R; r++) if (inBoard(q, r, R)) out.push({ q, r }); return out; }
export const key = (q, r) => q + ',' + r;
