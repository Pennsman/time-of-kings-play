// Time of Kings: 3D scene. See CONTRACT.md "Render API".
import * as THREE from 'three';
import * as H from '../sim/hex.js?v=2649e76';
import { FX } from './fx.js?v=2649e76';
import { buildEnemyGeometry, buildKing, buildPiece, enemyTopY, enemyHover, pieceTop, MAT_SOLID, MAT_GLOW } from './models.js?v=2649e76';
import { installCombined } from './pieceModels.js?v=2649e76';

const SIDES = { all: [0, 1, 2, 3, 4, 5], front: [5, 0, 1], back: [2, 3, 4], sides: [1, 2, 4, 5], tip: [0], rear: [3] };
const ENEMY_CAP = 320, PROJ_CAP = 400, BAR_CAP = 480;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const _o = new THREE.Object3D(), _c = new THREE.Color(), _c2 = new THREE.Color(), _v = new THREE.Vector3(), _v2 = new THREE.Vector3();

const FILL = (color, opacity, extra = {}) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, ...extra });
const hexRingGeo = (inner, outer) => new THREE.RingGeometry(inner, outer, 6, 1, Math.PI / 6).rotateX(-Math.PI / 2);
const hexFillGeo = (r) => new THREE.CircleGeometry(r, 6, Math.PI / 6).rotateX(-Math.PI / 2);

function groundTexture() {
  const s = 512, cv = document.createElement('canvas'); cv.width = cv.height = s; const g = cv.getContext('2d');
  const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  gr.addColorStop(0.0, '#5a4660'); gr.addColorStop(0.16, '#43344f'); gr.addColorStop(0.28, '#2a2036'); gr.addColorStop(0.38, '#150f1e'); gr.addColorStop(0.55, '#0a0710'); gr.addColorStop(1, '#07050b');
  g.fillStyle = gr; g.fillRect(0, 0, s, s);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** Wedge/disc showing an attack arc and range. */
class RangeViz {
  constructor(parent) {
    this.group = new THREE.Group(); this.group.visible = false; parent.add(this.group);
    this.fillMat = FILL(0xffdd88, 0.14); this.edgeMat = FILL(0xffe8a8, 0.7);
    this.cache = new Map(); this.fill = new THREE.Mesh(new THREE.BufferGeometry(), this.fillMat); this.edge = new THREE.Mesh(new THREE.BufferGeometry(), this.edgeMat);
    this.fill.renderOrder = 3; this.edge.renderOrder = 3; this.group.add(this.fill, this.edge);
  }
  geo(arc) {
    const key = arc >= 360 ? 360 : Math.round(arc); let g = this.cache.get(key);
    if (!g) {
      const a = key >= 360 ? Math.PI * 2 : key * Math.PI / 180, start = -a / 2;
      const fill = new THREE.CircleGeometry(1, 64, start, a).rotateX(-Math.PI / 2);
      const edge = new THREE.RingGeometry(0.975, 1, 64, 1, start, a).rotateX(-Math.PI / 2);
      g = { fill, edge }; this.cache.set(key, g);
    }
    return g;
  }
  set(x, z, rot, range, arc, color = 0xffdd88) {
    if (!(range > 0)) { this.group.visible = false; return; }
    const g = this.geo(arc || 360); this.fill.geometry = g.fill; this.edge.geometry = g.edge;
    this.fillMat.color.set(color); this.edgeMat.color.set(color);
    this.group.position.set(x, 0.1, z); this.group.rotation.y = -H.dirAngle(rot || 0); this.group.scale.set(range, 1, range); this.group.visible = true;
  }
  hide() { this.group.visible = false; }
}

export class Scene3D {
  constructor(canvas, game) {
    this.canvas = canvas; this.game = game; this.time = 0;
    const R = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
    R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.15; R.outputColorSpace = THREE.SRGBColorSpace;
    const sc = this.scene = new THREE.Scene();
    sc.fog = new THREE.Fog(0x0b0812, 28, 70);
    this.cam = new THREE.PerspectiveCamera(36, 1, 0.1, 220);
    this.view = { az: 0, el: 50 * Math.PI / 180, zoom: 1, shake: 0 };
    this.aspect = 1; this.cw = 0; this.ch = 0;
    installCombined(game.data.pieces);

    this._buildSky(); this._buildLights(); this._buildBoard(); this._buildKing();
    this.fx = new FX(sc);
    this.pieceGroups = new Map(); this.proxies = []; this.firstSync = true; this.lastCell = new Map();
    this.etypes = new Map(); this.ehp = new Map(); this.projMeshes = new Map(); this.prevProjs = []; this.projHead = [];
    this._buildShadowsAndBars(); this._buildOverlays();
    this.ghost = null; this.ghostId = null; this.ghostCache = new Map();
    this.hover = null; this.selected = null; this.highlights = []; this.hlMeshes = [];
    this.kingFlash = 0; this.shieldFlash = 0; this.lastZap = null; this.kingDead = false;
    this.raycaster = new THREE.Raycaster(); this.plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this.resize();
  }

  // ------------------------------------------------------------------ construction
  _buildSky() {
    const geo = new THREE.SphereGeometry(100, 24, 16), n = geo.attributes.position.count, col = new Float32Array(n * 3);
    const top = new THREE.Color(0x1a1432), mid = new THREE.Color(0x5b3a72), hor = new THREE.Color(0xe0764a);
    for (let i = 0; i < n; i++) { const y = geo.attributes.position.getY(i) / 100; const c = y > 0 ? (y < 0.35 ? hor.clone().lerp(mid, y / 0.35) : mid.clone().lerp(top, (y - 0.35) / 0.65)) : hor.clone().multiplyScalar(0.25); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.sky = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
    this.sky.renderOrder = -10; this.scene.add(this.sky);
  }
  _buildLights() {
    const sc = this.scene;
    this.hemi = new THREE.HemisphereLight(0xffd8bc, 0x4a3a6a, 1.15); sc.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffc592, 2.3); this.sun.position.set(-7, 11, 6);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048);
    const sh = this.sun.shadow.camera; sh.left = -10; sh.right = 10; sh.top = 10; sh.bottom = -10; sh.near = 1; sh.far = 40; this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.03; this.sun.shadow.radius = 3;
    sc.add(this.sun, this.sun.target);
    this.rim = new THREE.DirectionalLight(0x7a8cff, 0.7); this.rim.position.set(8, 5, -9); sc.add(this.rim);
    this.kingLight = new THREE.PointLight(0xffcc77, 14, 9, 2); this.kingLight.position.set(0, 2.2, 0); sc.add(this.kingLight);
    this.base = { hemi: this.hemi.color.clone(), sun: this.sun.color.clone(), fog: this.scene.fog.color.clone() };
  }
  _buildBoard() {
    const sc = this.scene;
    const ground = new THREE.Mesh(new THREE.CircleGeometry(60, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: groundTexture(), fog: false }));
    ground.position.y = -0.42; sc.add(ground);
    // tiles
    const cells = H.allCells().filter(c => !(c.q === 0 && c.r === 0));
    const tg = new THREE.CylinderGeometry(0.93, 0.98, 0.4, 6); tg.deleteAttribute('uv');
    this.tiles = new THREE.InstancedMesh(tg, new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0.05, flatShading: true }), cells.length);
    const tones = [0x6d6a80, 0x77748c, 0x646178];
    cells.forEach((c, i) => {
      _o.position.set(H.cellX(c.q, c.r), -0.2, H.cellZ(c.q, c.r)); _o.rotation.set(0, 0, 0); _o.scale.set(1, 1, 1); _o.updateMatrix(); this.tiles.setMatrixAt(i, _o.matrix);
      const d = H.hexDist(c.q, c.r), edge = d === 4 ? 0.78 : 1; _c.set(tones[((c.q - c.r) % 3 + 3) % 3]).multiplyScalar(edge); this.tiles.setColorAt(i, _c);
    });
    this.tiles.receiveShadow = true; sc.add(this.tiles);
    // king platform
    const plat = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 1.0, 0.5, 6), new THREE.MeshStandardMaterial({ color: 0x9a7a3a, roughness: 0.5, metalness: 0.5, emissive: 0x4a3010, flatShading: true }));
    plat.position.y = -0.13; plat.receiveShadow = true; sc.add(plat);
    this.platGlow = new THREE.Mesh(hexRingGeo(0.7, 0.92), FILL(0xffd34d, 0.9, { blending: THREE.AdditiveBlending })); this.platGlow.position.y = 0.125; sc.add(this.platGlow);
    const runes = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.35, 48).rotateX(-Math.PI / 2), FILL(0xffd34d, 0.18, { blending: THREE.AdditiveBlending })); runes.position.y = 0.02; sc.add(runes); this.runes = runes;
    // spawn edge
    const spawn = new THREE.Mesh(new THREE.RingGeometry(14.2, 15.4, 96).rotateX(-Math.PI / 2), FILL(0xc2452c, 0.16, { blending: THREE.AdditiveBlending })); spawn.position.y = -0.4; sc.add(spawn);
    const spawn2 = new THREE.Mesh(new THREE.RingGeometry(14.85, 15.0, 96).rotateX(-Math.PI / 2), FILL(0xff7a4a, 0.4, { blending: THREE.AdditiveBlending })); spawn2.position.y = -0.38; sc.add(spawn2);
    // board outline
    const out = new THREE.Mesh(new THREE.RingGeometry(0.0, 0.0, 6), FILL(0, 0)); out.visible = false; sc.add(out);
  }
  _buildKing() {
    this.king = buildKing(); this.king.position.set(0, 0.12, 0); this.king.rotation.y = -Math.PI / 2; this.scene.add(this.king);
    this.shieldMat = new THREE.MeshBasicMaterial({ color: 0x66ccff, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    this.shield = new THREE.Mesh(new THREE.IcosahedronGeometry(1.15, 2), this.shieldMat); this.shield.position.y = 0.95; this.scene.add(this.shield);
    this.shieldWire = new THREE.Mesh(new THREE.IcosahedronGeometry(1.17, 1), new THREE.MeshBasicMaterial({ color: 0xaaeeff, wireframe: true, transparent: true, opacity: 0.35, toneMapped: false })); this.shieldWire.position.y = 0.95; this.scene.add(this.shieldWire);
    this.shield.visible = this.shieldWire.visible = false;
  }
  _buildShadowsAndBars() {
    const sg = new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2);
    this.blobs = new THREE.InstancedMesh(sg, new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), ENEMY_CAP * 2);
    this.blobs.frustumCulled = false; this.blobs.count = 0; this.blobs.renderOrder = 1; this.scene.add(this.blobs);
    const bg = new THREE.PlaneGeometry(1, 1);
    const mk = (opacity) => { const m = new THREE.InstancedMesh(bg, new THREE.MeshBasicMaterial({ transparent: true, opacity, depthTest: false, depthWrite: false, toneMapped: false }), BAR_CAP); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(BAR_CAP * 3), 3); m.frustumCulled = false; m.count = 0; m.renderOrder = 20; this.scene.add(m); return m; };
    this.barBg = mk(0.75); this.barFg = mk(1); this.bars = [];
  }
  _buildOverlays() {
    const sc = this.scene;
    this.hoverRing = new THREE.Mesh(hexRingGeo(0.84, 0.97), FILL(0xffffff, 0.8)); this.hoverFill = new THREE.Mesh(hexFillGeo(0.95), FILL(0xffffff, 0.12));
    this.selRing = new THREE.Mesh(hexRingGeo(0.82, 0.98), FILL(0xffd34d, 0.95)); this.selRing2 = new THREE.Mesh(hexFillGeo(0.95), FILL(0xffd34d, 0.12));
    for (const m of [this.hoverRing, this.hoverFill, this.selRing, this.selRing2]) { m.visible = false; m.position.y = 0.02; m.renderOrder = 2; sc.add(m); }
    this.rangeSel = new RangeViz(sc); this.rangeGhost = new RangeViz(sc);
    this.footprint = []; // adjacency footprint cells for the selected piece
    // rewind streaks live in fx; low-hp warning ring
    this.dangerRing = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.62, 48).rotateX(-Math.PI / 2), FILL(0xff3344, 0, { blending: THREE.AdditiveBlending })); this.dangerRing.position.y = 0.05; sc.add(this.dangerRing);
  }

  // ------------------------------------------------------------------ sizing / camera
  resize() {
    const w = Math.max(2, this.canvas.clientWidth), h = Math.max(2, this.canvas.clientHeight);
    this.cw = w; this.ch = h; this.aspect = w / h;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); this.renderer.setSize(w, h, false);
    this.cam.aspect = this.aspect; this.cam.updateProjectionMatrix();
  }
  fitDist() {
    const vf = this.cam.fov * Math.PI / 180, tv = Math.tan(vf / 2), th = tv * this.aspect, el = this.view.el;
    const dH = 7.9 / th, dV = (6.4 * Math.sin(el) + 1.4) / tv;
    return Math.max(dH, dV, 9) * 1.04;
  }
  cameraNudge(dx, dy) { this.view.az += dx * 0.006; this.view.el = clamp(this.view.el + dy * 0.004, 0.45, 1.3); }
  /** f > 1 moves the camera away, f < 1 closer. */
  zoom(f) { this.view.zoom = clamp(this.view.zoom * f, 0.45, 1.5); }
  resetCamera() { this.view.az = 0; this.view.el = 50 * Math.PI / 180; this.view.zoom = 1; }
  shake(amount = 0.3) { this.view.shake = Math.min(1.2, this.view.shake + amount); }
  _updateCamera(dt) {
    const v = this.view, d = this.fitDist() * v.zoom, el = v.el, az = v.az;
    v.shake *= Math.exp(-dt * 7);
    const s = v.shake * 0.35, sx = (Math.random() - 0.5) * s, sy = (Math.random() - 0.5) * s;
    this.cam.position.set(Math.sin(az) * Math.cos(el) * d + sx, Math.sin(el) * d + sy, Math.cos(az) * Math.cos(el) * d);
    this.cam.lookAt(0, 0.1, 0.0); this.cam.updateMatrixWorld();
  }

  // ------------------------------------------------------------------ picking
  _ray(clientX, clientY) {
    const r = this.canvas.getBoundingClientRect(); this.cam.updateMatrixWorld();
    this.raycaster.setFromCamera(new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -(((clientY - r.top) / r.height) * 2 - 1)), this.cam);
    return this.raycaster.ray;
  }
  _planeCell(clientX, clientY) {
    const ray = this._ray(clientX, clientY), p = ray.intersectPlane(this.plane, _v);
    if (!p) return null;
    const c = H.xzToCell(p.x, p.z); return H.inBoard(c.q, c.r) ? c : null;
  }
  groundPoint(clientX, clientY) { const ray = this._ray(clientX, clientY), p = ray.intersectPlane(this.plane, _v); return p ? { x: p.x, z: p.z } : null; }
  cellAt(clientX, clientY) { const c = this._planeCell(clientX, clientY); return c && !(c.q === 0 && c.r === 0) ? { q: c.q, r: c.r } : null; }
  pieceAt(clientX, clientY) {
    this._ray(clientX, clientY);
    const hits = this.raycaster.intersectObjects(this.proxies, false);
    if (hits.length) return hits[0].object.userData.uid;
    const c = this._planeCell(clientX, clientY); if (!c) return null;
    const l = this.game.inLayout(c.q, c.r); return l && this.pieceGroups.has(l.uid) ? l.uid : null;
  }

  // ------------------------------------------------------------------ editor state
  setGhost(defId, cell, rot = 0) {
    if (!defId || !cell) { if (this.ghost) this.ghost.visible = false; this.rangeGhost.hide(); return; }
    if (this.ghostId !== defId) {
      if (this.ghost) this.scene.remove(this.ghost);
      let g = this.ghostCache.get(defId);
      if (!g) { const def = this.game.data.pieces[defId]; if (!def) return; g = new THREE.Group(); g.add(buildPiece(def, 1, true)); this.ghostCache.set(defId, g); }
      this.ghost = g; this.ghostId = defId; this.scene.add(g);
    }
    const def = this.game.data.pieces[defId];
    this.ghost.visible = true; this.ghost.position.set(H.cellX(cell.q, cell.r), 0.04, H.cellZ(cell.q, cell.r)); this.ghost.children[0].rotation.y = -H.dirAngle(rot);
    this.ghostInfo = { cell, rot, def };
    const st = def.stats || {}; const range = st.range || 0; const arc = def.arc || 360;
    this.rangeGhost.set(this.ghost.position.x, this.ghost.position.z, rot, range, arc, 0x9fe8ff);
  }
  setHover(cell) { this.hover = cell ? { q: cell.q, r: cell.r } : null; }
  setSelected(uid) { this.selected = uid ?? null; }
  setHighlights(list) { this.highlights = list || []; }

  // ------------------------------------------------------------------ events -> effects
  _events(list) {
    let hits = 0;
    for (const e of list) {
      const fx = this.fx;
      switch (e.type) {
        case 'hit': if (hits++ < 40) fx.spark(e.x, 0.6, e.z, e.color ?? 0xffe9b0, { n: 3, speed: 2.6, up: 2.2, size: 0.07, life: 0.35 }); break;
        case 'phit': fx.spark(e.x, 0.6, e.z, 0xff7a4a, { n: 4, speed: 2.4, size: 0.08 }); break;
        case 'die': {
          const big = e.big, col = e.color ?? 0xcccccc;
          fx.spark(e.x, 0.5, e.z, col, { n: big ? 26 : 8, speed: big ? 5 : 3, up: big ? 5 : 3, size: big ? 0.16 : 0.1, life: 0.6 });
          fx.puff(e.x, 0.5, e.z, 0xffffff, big ? 2.4 : 0.9, big ? 0.7 : 0.4, 0.4); fx.puff(e.x, 0.5, e.z, col, big ? 3.4 : 1.3, big ? 0.9 : 0.55, 0.8);
          if (big) { fx.ring(e.x, e.z, 0.3, 3.4, col, 0.7); this.shake(0.3); }
          break;
        }
        case 'pdie': fx.spark(e.x, 0.5, e.z, 0xb59a7a, { n: 14, speed: 3.5, up: 4, size: 0.12, life: 0.7 }); fx.puff(e.x, 0.4, e.z, 0x9a8a80, 1.8, 0.7, 0.7); this.shake(0.15); break;
        case 'khit': this.kingFlash = 1; fx.ring(0, 0, 0.8, 2.4, 0xff4455, 0.45, 0.15); fx.spark(0, 1.0, 0, 0xff5566, { n: 8, speed: 3, size: 0.1 }); this.shake(0.28); break;
        case 'shield': this.shieldFlash = 1; fx.ring(0, 0, 1.0, 2.0, 0x77ddff, 0.4, 0.2); break;
        case 'slash': fx.arc(e.x, e.z, e.face, Math.max(1.2, (e.range || 1.5) * 0.85), e.color ?? 0xffffff); break;
        case 'nova': fx.ring(e.x, e.z, 0.3, e.r || 2, e.color ?? 0xffffff, 0.5); break;
        case 'boom': {
          const r = e.r || 1.5; fx.ring(e.x, e.z, 0.2, r * 1.15, e.color ?? 0xff9a44, 0.45); fx.puff(e.x, 0.5, e.z, e.color ?? 0xff9a44, r * 1.6, 0.45, 0.5);
          fx.spark(e.x, 0.5, e.z, e.color ?? 0xff9a44, { n: 8 + Math.round(r * 4), speed: 2 + r * 1.5, up: 3.5, size: 0.1, life: 0.55 }); if (r > 1.7) this.shake(0.12); break;
        }
        case 'zap': {
          const col = e.color ?? 0x9fd8ff, L = this.lastZap;
          if (L && this.time - L.t < 0.12 && Math.hypot(L.x - e.x, L.z - e.z) < 4.5) fx.bolt(L.x, 0.8, L.z, e.x, 0.8, e.z, col, 0.25, 0.07, 5, 0.2);
          else fx.bolt(e.x + (Math.random() - 0.5) * 0.6, 5.5, e.z + (Math.random() - 0.5) * 0.6, e.x, 0.5, e.z, col, 0.25, 0.09, 7, 0.35);
          fx.spark(e.x, 0.6, e.z, col, { n: 6, speed: 3, size: 0.08 }); fx.puff(e.x, 0.6, e.z, col, 0.9, 0.2, 0);
          this.lastZap = { x: e.x, z: e.z, t: this.time }; break;
        }
        case 'heal': for (let i = 0; i < 6; i++) fx.rise(e.x, 0.3 + Math.random() * 0.4, e.z, 0x7dffa0, { size: 0.09, vy: 1.3, life: 0.9 }); fx.ring(e.x, e.z, 0.2, 0.8, 0x7dffa0, 0.4); break;
        case 'fizzle': for (let i = 0; i < 5; i++) fx.rise(e.x, 1.1 + Math.random() * 0.4, e.z, 0x6aa8ff, { size: 0.08, vy: 0.8, life: 0.7, spread: 0.5 }); fx.ring(e.x, e.z, 0.1, 0.5, 0x5577aa, 0.3); break;
        case 'upgrade': if (e.x != null) { for (let i = 0; i < 9; i++) fx.rise(e.x, 0.3, e.z, 0xffd34d, { size: 0.14, vy: 2.2 + Math.random(), life: 1.1, spread: 0.9 }); fx.ring(e.x, e.z, 0.2, 1.4, 0xffd34d, 0.6); fx.puff(e.x, 0.6, e.z, 0xffe9a0, 1.4, 0.35, 0.4); } break;
        case 'combine': {
          fx.puff(e.x, 0.7, e.z, 0xffffff, 3.2, 0.4, 0.2); fx.ring(e.x, e.z, 0.2, 2.2, 0xffe9a0, 0.6); fx.ring(e.x, e.z, 0.1, 1.2, 0xffffff, 0.4);
          fx.spark(e.x, 0.7, e.z, 0xffe9a0, { n: 22, speed: 4, up: 4, size: 0.12, life: 0.8 }); for (let i = 0; i < 5; i++) fx.rise(e.x, 0.5, e.z, 0xffffff, { size: 0.12, vy: 2.5, life: 1 }); this.shake(0.12); break;
        }
        case 'kingdead': { this.kingFlash = 1.5; for (let i = 0; i < 4; i++) fx.ring(0, 0, 0.3, 3 + i * 2.2, i % 2 ? 0xffd34d : 0xff4455, 0.9 + i * 0.15, 0.1 + i * 0.05); fx.spark(0, 1, 0, 0xffd34d, { n: 70, speed: 7, up: 7, size: 0.18, life: 1.1 }); fx.puff(0, 1, 0, 0xffffff, 6, 0.6, 0.2); this.shake(1.0); break; }
      }
    }
  }

  // ------------------------------------------------------------------ pieces
  _syncPieces(view, rk, dt) {
    const game = this.game, layout = game.meta.layout, dead = game.run.deadUids;
    const hpMap = new Map(); for (const p of view.pieces) hpMap.set(p.uid, p);
    const seen = new Set(); this.bars.length = 0;
    for (const l of layout) {
      const vp = hpMap.get(l.uid);
      if (!vp && (dead.has(l.uid) || rk > 0)) continue;
      const def = game.data.pieces[l.id]; if (!def) continue;
      seen.add(l.uid);
      let g = this.pieceGroups.get(l.uid);
      if (!g || g.userData.id !== l.id || g.userData.lvl !== l.lvl) {
        const old = g;
        g = new THREE.Group(); const model = buildPiece(def, l.lvl); g.add(model);
        const proxy = new THREE.Mesh(this._proxyGeo || (this._proxyGeo = new THREE.CylinderGeometry(0.72, 0.72, 1.9, 6).translate(0, 0.95, 0)), this._proxyMat || (this._proxyMat = new THREE.MeshBasicMaterial({ visible: false })));
        proxy.userData.uid = l.uid; g.add(proxy);
        g.userData = { id: l.id, lvl: l.lvl, model, proxy, born: this.firstSync ? -9 : this.time, hp: vp ? vp.hp : 0, pulse: 0, def };
        if (old) { g.userData.born = this.time; g.position.copy(old.position); model.rotation.y = old.userData.model.rotation.y; this.scene.remove(old); this.proxies.splice(this.proxies.indexOf(old.userData.proxy), 1); }
        else { model.rotation.y = -H.dirAngle(l.rot); g.position.set(H.cellX(l.q, l.r), 0, H.cellZ(l.q, l.r)); }
        this.scene.add(g); this.pieceGroups.set(l.uid, g); this.proxies.push(proxy);
      }
      const u = g.userData, tx = H.cellX(l.q, l.r), tz = H.cellZ(l.q, l.r), k = 1 - Math.exp(-dt * 16);
      g.position.x = lerp(g.position.x, tx, k); g.position.z = lerp(g.position.z, tz, k);
      if (Math.abs(g.position.x - tx) < 0.002) g.position.x = tx; if (Math.abs(g.position.z - tz) < 0.002) g.position.z = tz;
      // rotation: shortest path
      const target = -H.dirAngle(l.rot); let cur = u.model.rotation.y, d = target - cur; d = Math.atan2(Math.sin(d), Math.cos(d)); u.model.rotation.y = Math.abs(d) < 0.003 ? target : cur + d * k;
      // pop-in
      const age = this.time - u.born; let sc = 1; if (age < 0.4) { const t = age / 0.4, c1 = 2.2; sc = 1 + c1 * Math.pow(t - 1, 3) + (c1 - 1) * Math.pow(t - 1, 2); sc = Math.max(0.05, sc); }
      // hit pulse
      if (vp) { if (vp.hp < u.hp - 0.01) u.pulse = 1; u.hp = vp.hp; }
      u.pulse = Math.max(0, u.pulse - dt * 5); sc *= 1 + 0.14 * u.pulse; g.scale.setScalar(sc);
      const fl = u.model.userData.float; if (fl) { fl.position.y = Math.sin(this.time * 2 + l.uid) * 0.05; fl.rotation.y = this.time * 1.1 + l.uid; }
      if (vp && vp.hp < vp.maxHp * 0.999) this.bars.push({ x: g.position.x, y: pieceTop(def) + 0.2, z: g.position.z, w: 0.95, f: vp.hp / vp.maxHp, c: 0x5de07a, c2: 0xe0a040 });
    }
    for (const [uid, g] of this.pieceGroups) if (!seen.has(uid)) { this.scene.remove(g); this.proxies.splice(this.proxies.indexOf(g.userData.proxy), 1); this.pieceGroups.delete(uid); }
    this.firstSync = false;
  }

  // ------------------------------------------------------------------ enemies
  _etype(defId) {
    let t = this.etypes.get(defId); if (t) return t;
    const def = this.game.data.enemies[defId]; const { solid, glow } = buildEnemyGeometry(def);
    const mk = (geo, mat) => { const m = new THREE.InstancedMesh(geo, mat, ENEMY_CAP); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(ENEMY_CAP * 3), 3); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.count = 0; this.scene.add(m); return m; };
    t = { def, solid: solid ? mk(solid, MAT_SOLID) : null, glow: glow ? mk(glow, MAT_GLOW) : null, n: 0, top: enemyTopY(def), hover: enemyHover(def), scale: 1 };
    this.etypes.set(defId, t); return t;
  }
  _syncEnemies(view, dt) {
    for (const t of this.etypes.values()) t.n = 0;
    const nextHp = new Map(); let nb = 0; const T = this.time;
    for (const e of view.enemies) {
      const t = this._etype(e.def); if (t.n >= ENEMY_CAP) continue;
      const def = t.def, dist = Math.hypot(e.x, e.z);
      const fade = clamp((15.6 - dist) / 5.5, 0, 1), dark = 0.08 + 0.92 * fade * fade * (3 - 2 * fade) * 1;
      const prev = this.ehp.get(e.id); let flash = prev ? Math.max(0, prev.flash - dt * 6) : 0; if (prev && e.hp < prev.hp - 0.01) flash = 1; nextHp.set(e.id, { hp: e.hp, flash });
      const fly = t.hover > 0, spd = def?.speed || 1;
      const bob = fly ? Math.sin(T * 2.4 + e.id * 1.3) * 0.14 : Math.abs(Math.sin(T * (2.5 + spd * 2.2) + e.id)) * 0.07;
      const lean = def?.ai === 'dash' ? 0.12 : fly ? 0.1 : 0.04;
      const sx = 1 + (fly ? 0 : Math.sin(T * (5 + spd * 2) + e.id) * 0.02);
      _o.position.set(e.x, t.hover + bob, e.z); _o.rotation.set(0, -e.face, -lean); _o.scale.set(1, sx, 1); _o.updateMatrix();
      const i = t.n++; if (t.solid) t.solid.setMatrixAt(i, _o.matrix); if (t.glow) t.glow.setMatrixAt(i, _o.matrix);
      const f = 1 + flash * 1.6; _c.setRGB(dark * f, dark * (1 + flash * 0.9), dark * (1 + flash * 0.9)); if (t.solid) t.solid.setColorAt(i, _c);
      const gl = 0.3 + 0.7 * fade; _c.setRGB(gl, gl, gl); if (t.glow) t.glow.setColorAt(i, _c);
      // blob shadow
      const rad = (def?.radius ?? 0.35) * 1.5; _o.position.set(e.x, 0.03, e.z); _o.rotation.set(0, 0, 0); _o.scale.set(rad * (fly ? 0.7 : 1), 1, rad * (fly ? 0.7 : 1)); _o.updateMatrix(); this.blobs.setMatrixAt(nb++, _o.matrix);
      if (e.hp < e.maxHp * 0.999 && this.bars.length < BAR_CAP - 8) this.bars.push({ x: e.x, y: t.hover + t.top + 0.25, z: e.z, w: Math.max(0.55, (def?.radius ?? 0.35) * 1.8), f: Math.max(0, e.hp / e.maxHp), c: 0xff5a4a, c2: 0xff5a4a, a: fade });
    }
    this.ehp = nextHp; this.blobs.count = nb; this.blobs.instanceMatrix.needsUpdate = true;
    for (const t of this.etypes.values()) for (const m of [t.solid, t.glow]) if (m) { m.count = t.n; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  }

  // ------------------------------------------------------------------ projectiles
  _projMesh(side, kind) {
    const key = side + kind; let m = this.projMeshes.get(key); if (m) return m;
    let geo, aim = false;
    if (side === 'e') geo = kind === 'orb' ? new THREE.IcosahedronGeometry(0.2, 1) : kind === 'lob' ? new THREE.IcosahedronGeometry(0.3, 1) : new THREE.IcosahedronGeometry(0.13, 0);
    else if (kind === 'lob') geo = new THREE.IcosahedronGeometry(0.24, 1);
    else { geo = new THREE.OctahedronGeometry(0.12, 0).scale(2.4, 0.8, 0.8); aim = true; }
    const mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), PROJ_CAP);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(PROJ_CAP * 3), 3); mesh.frustumCulled = false; mesh.count = 0; this.scene.add(mesh);
    m = { mesh, aim, n: 0, side, kind }; this.projMeshes.set(key, m); return m;
  }
  _syncProjs(view, dt) {
    for (const m of this.projMeshes.values()) m.n = 0;
    const prev = this.prevProjs, list = view.projs, many = prev.length * list.length > 6000;
    const heads = [];
    for (let i = 0; i < list.length; i++) {
      const p = list[i], m = this._projMesh(p.side || 'p', p.kind || 'bolt'); if (m.n >= PROJ_CAP) continue;
      let hx = 1, hz = 0;
      if (m.aim && !many) { let bd = 1.5; for (const q of prev) { if (q.kind !== p.kind || q.side !== p.side) continue; const d = Math.hypot(p.x - q.x, p.z - q.z); if (d < bd && d > 1e-4) { bd = d; hx = p.x - q.x; hz = p.z - q.z; } } }
      const lob = p.kind === 'lob', y = lob ? 1.3 + (p.side === 'e' ? 0.4 : 0.2) : 0.75;
      _o.position.set(p.x, y, p.z); _o.rotation.set(0, -Math.atan2(hz, hx), 0); const pulse = p.kind === 'orb' || lob ? 1 + Math.sin(this.time * 14 + i) * 0.12 : 1; _o.scale.setScalar(pulse); _o.updateMatrix();
      const k = m.n++; m.mesh.setMatrixAt(k, _o.matrix); _c.set(p.color ?? 0xffffff); _c.lerp(_c2.set(0xffffff), p.side === 'p' ? 0.35 : 0.1); m.mesh.setColorAt(k, _c);
      if ((lob || p.kind === 'orb') && Math.random() < dt * 40) this.fx.spark(p.x, y - 0.1, p.z, p.color ?? 0xffffff, { n: 1, speed: 0.4, up: 0.2, size: 0.09, life: 0.3, grav: 1, grow: 0 });
      else if (p.side === 'p' && Math.random() < dt * 12) this.fx.spark(p.x, y, p.z, p.color ?? 0xffffff, { n: 1, speed: 0.2, up: 0, size: 0.05, life: 0.18, grav: 0, grow: 0 });
    }
    for (const m of this.projMeshes.values()) { m.mesh.count = m.n; m.mesh.instanceMatrix.needsUpdate = true; m.mesh.instanceColor.needsUpdate = true; }
    this.prevProjs = list.map(p => ({ x: p.x, z: p.z, kind: p.kind, side: p.side }));
  }

  // ------------------------------------------------------------------ king
  _syncKing(view, dt) {
    const k = view.king, T = this.time; this.kingFlash = Math.max(0, this.kingFlash - dt * 3); this.shieldFlash = Math.max(0, this.shieldFlash - dt * 3);
    const mat = this.king.userData.solidMat; if (mat) { const f = this.kingFlash; mat.emissive.setRGB(f * 0.9, f * 0.12, f * 0.12); }
    this.king.position.y = 0.12 + Math.sin(T * 1.5) * 0.01; const sc = 1 + this.kingFlash * 0.05; this.king.scale.setScalar(sc);
    const sh = k.shield || 0, max = Math.max(1, this.game.run.king.shieldMax || sh), on = sh > 0.5;
    this.shield.visible = this.shieldWire.visible = on;
    if (on) { const f = clamp(sh / max, 0, 1); this.shieldMat.opacity = 0.05 + 0.09 * f + this.shieldFlash * 0.3; this.shieldWire.material.opacity = 0.12 + 0.15 * f + this.shieldFlash * 0.4; this.shield.scale.setScalar(1 + Math.sin(T * 2) * 0.015 + this.shieldFlash * 0.06); this.shieldWire.rotation.y = T * 0.3; this.shieldWire.rotation.x = T * 0.17; }
    this.platGlow.material.opacity = 0.55 + 0.35 * Math.sin(T * 2.2); this.runes.rotation.y = T * 0.2;
    const low = clamp(1 - (k.hp / Math.max(1, k.maxHp)) / 0.35, 0, 1); this.dangerRing.material.opacity = low * (0.3 + 0.3 * Math.sin(T * 8)); this.dangerRing.scale.setScalar(1 + (Math.sin(T * 8) * 0.04));
    this.kingLight.intensity = 14 + Math.sin(T * 3) * 1.5 + this.kingFlash * 30; this.kingLight.color.set(this.kingFlash > 0.1 ? 0xff6666 : 0xffcc77);
  }

  // ------------------------------------------------------------------ overlays (hover, selection, ghost, highlights, bars)
  _syncOverlays(dt) {
    const game = this.game, T = this.time, pulse = 0.65 + 0.35 * Math.sin(T * 5);
    const place = (m, cell, y = 0.02) => { if (!cell) { m.visible = false; return; } m.visible = true; m.position.set(H.cellX(cell.q, cell.r), y, H.cellZ(cell.q, cell.r)); };
    place(this.hoverRing, this.hover); place(this.hoverFill, this.hover);
    // selected
    let sel = null, selP = null;
    if (this.selected != null) { sel = game.meta.layout.find(l => l.uid === this.selected) || null; selP = sel ? game.run.pieces.find(p => p.uid === this.selected) : null; }
    place(this.selRing, sel); place(this.selRing2, sel); this.selRing.material.opacity = 0.6 + 0.4 * pulse;
    for (const m of this.footprint) m.visible = false;
    if (sel) {
      const def = game.data.pieces[sel.id]; const range = selP ? game.stat(selP, 'range') : (def.stats?.range || 0);
      this.rangeSel.set(H.cellX(sel.q, sel.r), H.cellZ(sel.q, sel.r), sel.rot, range, def.arc || 360, 0xffdd88);
      const cells = new Set(); // adjacency footprint
      if (def.adj) for (const rel of SIDES[def.adj.to || 'all']) cells.add((rel + sel.rot) % 6);
      if (def.attack?.type === 'heal') for (let d = 0; d < 6; d++) cells.add(d);
      let i = 0;
      for (const d of cells) {
        const q = sel.q + H.DIRS[d][0], r = sel.r + H.DIRS[d][1]; if (!H.inBoard(q, r) || (q === 0 && r === 0 && !def.kingBuff)) continue;
        let m = this.footprint[i]; if (!m) { m = new THREE.Mesh(hexFillGeo(0.9), FILL(0x66e0ff, 0.2)); m.renderOrder = 2; this.scene.add(m); this.footprint.push(m); }
        m.visible = true; m.position.set(H.cellX(q, r), 0.025, H.cellZ(q, r)); m.material.opacity = 0.12 + 0.1 * pulse; i++;
      }
    } else this.rangeSel.hide();
    // ghost
    if (this.ghost && this.ghost.visible) { this.ghost.children[0].position.y = Math.sin(T * 4) * 0.03; }
    // highlights (merge hints)
    this.hlMeshes.forEach(m => { m.visible = false; });
    this.highlights.forEach((h, i) => {
      let m = this.hlMeshes[i]; if (!m) { m = { ring: new THREE.Mesh(hexRingGeo(0.78, 0.98), FILL(0xffffff, 0.9)), fill: new THREE.Mesh(hexFillGeo(0.95), FILL(0xffffff, 0.2)) }; m.ring.renderOrder = m.fill.renderOrder = 2; this.scene.add(m.ring, m.fill); this.hlMeshes[i] = m; }
      const col = h.color ?? 0x7dffa0; for (const x of [m.ring, m.fill]) { x.visible = true; x.material.color.set(col); x.position.set(H.cellX(h.q, h.r), 0.03, H.cellZ(h.q, h.r)); }
      m.ring.material.opacity = 0.5 + 0.5 * pulse; m.fill.material.opacity = 0.1 + 0.15 * pulse; m.ring.scale.setScalar(1 + 0.04 * Math.sin(T * 6));
    });
    this.hlMeshes.forEach(m => { if (m.ring && !m.ring.visible) m.fill.visible = false; });
  }
  _syncBars() {
    const q = this.cam.quaternion; _v.set(1, 0, 0).applyQuaternion(q); const rx = _v.x, ry = _v.y, rz = _v.z;
    const n = Math.min(this.bars.length, BAR_CAP);
    for (let i = 0; i < n; i++) {
      const b = this.bars[i], h = 0.1 * (b.w > 0.8 ? 1.15 : 1), a = b.a ?? 1, ow = b.w;
      _o.position.set(b.x, b.y, b.z); _o.quaternion.copy(q); _o.scale.set(ow + 0.05, h + 0.04, 1); _o.updateMatrix(); this.barBg.setMatrixAt(i, _o.matrix); _c.setRGB(0.04 * a, 0.02 * a, 0.02 * a); this.barBg.setColorAt(i, _c);
      const fw = Math.max(0.001, ow * b.f), off = -(ow - fw) / 2;
      _o.position.set(b.x + rx * off, b.y + ry * off, b.z + rz * off); _o.scale.set(fw, h, 1); _o.updateMatrix(); this.barFg.setMatrixAt(i, _o.matrix);
      _c.set(b.f < 0.35 ? b.c2 : b.c); _c.multiplyScalar(a); this.barFg.setColorAt(i, _c);
      _o.quaternion.identity();
    }
    for (const m of [this.barBg, this.barFg]) { m.count = n; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
  }

  // ------------------------------------------------------------------ look
  _look(rk, dt) {
    const B = this.base, k = clamp(rk, 0, 1);
    this.hemi.color.copy(B.hemi).lerp(_c.set(0x8fb4ff), k * 0.7); this.sun.color.copy(B.sun).lerp(_c.set(0x9ec0ff), k * 0.75); this.scene.fog.color.copy(B.fog).lerp(_c.set(0x0a1230), k * 0.7);
    this.sun.intensity = 2.3 * (1 - 0.25 * k); this.rim.intensity = 0.7 + k * 1.2;
    const css = k > 0.01 ? `saturate(${(1 - 0.72 * k).toFixed(3)}) brightness(${(1 + 0.08 * k).toFixed(3)}) contrast(${(1 + 0.08 * k).toFixed(3)})` : '';
    if (css !== this._css) { this.canvas.style.filter = css; this._css = css; }
    if (k > 0.02) { // time-rewind streaks: swirling lines drawn counter to normal flow
      const n = Math.round(k * 5 * Math.min(1, dt * 60));
      for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, r = 2.5 + Math.random() * 13, y = 0.3 + Math.random() * 6, L = 1.5 + Math.random() * 4, ta = a + Math.PI / 2; const x = Math.cos(a) * r, z = Math.sin(a) * r; this.fx.beam(x, y, z, x + Math.cos(ta) * L, y, z + Math.sin(ta) * L, Math.random() < 0.3 ? 0x9aa6c0 : 0x3f6ab0, 0.25, 0.045); }
      if (Math.random() < k * 0.6) this.fx.rise((Math.random() - 0.5) * 12, 0.2, (Math.random() - 0.5) * 12, 0xaaccff, { size: 0.08, vy: -3, grav: 0, life: 0.6, spread: 0 });
    }
    // dim embers on the spawn edge
    if (Math.random() < dt * 8) { const a = Math.random() * 6.283; this.fx.rise(Math.cos(a) * 14.9, -0.2, Math.sin(a) * 14.9, 0xff6a3a, { size: 0.07, vy: 1.2, life: 1.6, spread: 0 }); }
  }

  // ------------------------------------------------------------------ main
  render(view, realDt = 1 / 60, opts = {}) {
    view = view || this.game.frame();
    const dt = clamp(realDt || 1 / 60, 0.001, 0.1); this.time += dt;
    if (this.canvas.clientWidth !== this.cw || this.canvas.clientHeight !== this.ch) this.resize();
    const events = this.game.drainEvents(); if (!opts.rewinding) this._events(events);
    const rk = opts.rewind || 0;
    this._look(rk, dt); this._updateCamera(dt);
    this.bars.length = 0;
    this._syncPieces(view, rk, dt); this._syncEnemies(view, dt); this._syncProjs(view, dt); this._syncKing(view, dt);
    this._syncOverlays(dt); this._syncBars(); this.fx.update(dt);
    this.sky.position.copy(this.cam.position);
    this.renderer.render(this.scene, this.cam);
  }
}
