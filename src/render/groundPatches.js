// The six hexes around the throne wear their king's own ground, so you can see where his power lives.
// Each patch is painted on a canvas (no image files).
import * as THREE from 'three';
import * as H from '../sim/hex.js?v=6143b76';

const S = 256, C = S / 2, R = 124;
const rnd = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

function hexPath(g, r) { g.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 2 + i * Math.PI / 3; const x = C + Math.cos(a) * r, y = C - Math.sin(a) * r; if (i) g.lineTo(x, y); else g.moveTo(x, y); } g.closePath(); }
function fill(g, inner, outer) { const gr = g.createRadialGradient(C, C, 10, C, C, R); gr.addColorStop(0, inner); gr.addColorStop(1, outer); g.fillStyle = gr; g.fillRect(0, 0, S, S); }
function speckle(g, rand, colors, n, size) { for (let i = 0; i < n; i++) { g.fillStyle = colors[i % colors.length]; g.beginPath(); g.arc(rand() * S, rand() * S, 1 + rand() * size, 0, 7); g.fill(); } }
function line(g, pts, color, width) { g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); }
/** n spots near the rim, where a piece standing on the hex does not hide them. */
const rim = (rand, n, from = 66, to = 98) => Array.from({ length: n }, (_, i) => { const a = (i / n) * 6.283 + rand() * 0.7, d = from + rand() * (to - from); return [C + Math.cos(a) * d, C + Math.sin(a) * d, a]; });

const PAINT = {
  // trampled red battlefield with crossed blades
  warlord(g, rand) {
    fill(g, '#7a2a24', '#4a1614'); speckle(g, rand, ['#8f3a30', '#3a1010', '#a0523a'], 140, 5);
    for (const [x, y, a] of rim(rand, 4)) { g.save(); g.translate(x, y); g.rotate(a + 1.2); for (const s of [-1, 1]) { g.save(); g.rotate(s * 0.6); line(g, [[0, -24], [0, 14]], '#e8dcc8', 7); line(g, [[-10, 14], [10, 14]], '#d89a30', 7); line(g, [[0, 14], [0, 24]], '#6a4424', 7); g.restore(); } g.restore(); }
  },
  // mossy soil with briar vines and leaves
  thorn(g, rand) {
    fill(g, '#4a7a2a', '#23461a'); speckle(g, rand, ['#5c9434', '#1c3612', '#7ab040'], 220, 4);
    for (const [x, y, a] of rim(rand, 7, 55, 90)) {
      const tx = -Math.sin(a), ty = Math.cos(a); line(g, [[x - tx * 34, y - ty * 34], [x + Math.cos(a) * 12, y + Math.sin(a) * 12], [x + tx * 34, y + ty * 34]], '#6a4a22', 6);
      for (const s of [-1, 1]) { g.fillStyle = '#9ede4a'; g.beginPath(); g.ellipse(x + tx * 20 * s, y + ty * 20 * s, 14, 7, a + s, 0, 7); g.fill(); }
    }
  },
  // dark slate with glowing lightning runes
  storm(g, rand) {
    fill(g, '#2c3c78', '#121a40'); speckle(g, rand, ['#3a4c90', '#0c1230'], 120, 4);
    g.shadowColor = '#fff27a'; g.shadowBlur = 14;
    for (const [x, y, a] of rim(rand, 6, 50, 82)) { const c = Math.cos(a), s = Math.sin(a); line(g, [[x - c * 22, y - s * 22], [x - s * 11, y + c * 11], [x + s * 9, y - c * 9], [x + c * 28, y + s * 28]], '#fff59a', 6); }
    g.strokeStyle = '#8fb4ff'; g.lineWidth = 4; hexPath(g, 80); g.stroke(); g.shadowBlur = 0;
  },
  // bubbling sludge
  plague(g, rand) {
    fill(g, '#718a1c', '#33440a'); speckle(g, rand, ['#92b020', '#28360a', '#5c7014'], 120, 11);
    for (const [x, y] of rim(rand, 11, 40, 100)) { const r = 8 + rand() * 12; g.fillStyle = '#b8e02e'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.strokeStyle = '#33440a'; g.lineWidth = 3; g.stroke(); g.fillStyle = '#f0ffa0'; g.beginPath(); g.arc(x - r * 0.3, y - r * 0.35, r * 0.25, 0, 7); g.fill(); }
  },
  // green card-table felt with suits
  gambler(g, rand) {
    fill(g, '#1f8a52', '#0c4a2c'); speckle(g, rand, ['#25995c', '#0f5232'], 300, 1.6);
    g.strokeStyle = '#ffd34d'; g.lineWidth = 5; hexPath(g, 98); g.stroke(); g.lineWidth = 2; hexPath(g, 86); g.stroke();
    g.font = 'bold 44px serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    ['♠', '♥', '♣', '♦', '♠', '♥'].forEach((s, i) => { const a = (i / 6) * 6.283 + 0.52; g.fillStyle = i % 2 ? '#ff6a5a' : '#06140c'; g.fillText(s, C + Math.cos(a) * 66, C + Math.sin(a) * 66); });
  },
  // grave dirt with bones and a teal glow
  necro(g, rand) {
    fill(g, '#3e3048', '#1a1222'); speckle(g, rand, ['#54405e', '#0e0814', '#4a3830'], 200, 5);
    for (const [x, y, a] of rim(rand, 6, 56, 94)) { const c = Math.cos(a + 1.9) * 17, s = Math.sin(a + 1.9) * 17; line(g, [[x - c, y - s], [x + c, y + s]], '#e4dcc4', 7); g.fillStyle = '#e4dcc4'; for (const e of [-1, 1]) for (const o of [-1, 1]) { g.beginPath(); g.arc(x + e * c + o * s * 0.28, y + e * s - o * c * 0.28, 5.5, 0, 7); g.fill(); } }
    g.shadowColor = '#7fffd4'; g.shadowBlur = 16; g.strokeStyle = 'rgba(127,255,212,.65)'; g.lineWidth = 3; hexPath(g, 96); g.stroke(); g.shadowBlur = 0;
  },
  // checkered tablecloth with a place setting
  hungry(g) {
    const n = 8, w = S / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { g.fillStyle = (i + j) % 2 ? '#c8402e' : '#f0e4cc'; g.fillRect(i * w, j * w, w + 1, w + 1); }
    g.fillStyle = '#fffaf0'; g.beginPath(); g.arc(C, C, 64, 0, 7); g.fill(); g.strokeStyle = '#d8a020'; g.lineWidth = 6; g.stroke(); g.lineWidth = 2; g.beginPath(); g.arc(C, C, 46, 0, 7); g.stroke();
    for (const t of [-8, 0, 8]) line(g, [[34 + t, 78], [34 + t, 108]], '#b8bcc8', 5);
    line(g, [[34, 105], [34, 180]], '#b8bcc8', 9); line(g, [[222, 80], [222, 180]], '#b8bcc8', 9); g.fillStyle = '#d8dce8'; g.beginPath(); g.ellipse(222, 100, 10, 30, 0, 0, 7); g.fill();
  },
};

function texture(id, i) {
  const cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d'); hexPath(g, R); g.clip();
  PAINT[id](g, rnd(1009 + i * 7919));
  g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 9; hexPath(g, R - 3); g.stroke();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

export function makeGroundPatches() {
  const group = new THREE.Group();
  const geo = new THREE.CircleGeometry(0.9, 6, Math.PI / 2).rotateX(-Math.PI / 2);
  const meshes = H.DIRS.map(([q, r]) => {
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0, transparent: true, alphaTest: 0.1, emissive: 0xffffff, emissiveIntensity: 0.28, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    m.position.set(H.cellX(q, r), 0.006, H.cellZ(q, r)); m.receiveShadow = true; group.add(m); return m;
  });
  let current = null;
  group.visible = false;
  return {
    group,
    set(id) {
      if (id === current) return; current = id; group.visible = !!PAINT[id];
      if (!group.visible) return;
      meshes.forEach((m, i) => { m.material.map?.dispose(); const t = texture(id, i); m.material.map = t; m.material.emissiveMap = t; m.material.needsUpdate = true; });
    },
  };
}
