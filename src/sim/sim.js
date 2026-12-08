// Time of Kings: deterministic core simulation. No DOM, no three.js. See CONTRACT.md.
import { makeRng } from './rng.js?v=70c4d82';
import * as H from './hex.js?v=70c4d82';

export const DT = 1 / 30;
export const MAX_T = 120;
export const SPAWN_DIST = 15;
export const RARITIES = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'];
export const BASE_MANA = 20;
// economy: gold comes from kills and a flat clear bonus (no income for merely surviving). Kills after the hourglass is charged pay less.
export const GOLD = { start: 100, kill: 1.0, late: 0.4, bonusBase: 25, bonusPer: 6, reroll: 8 };
export const targetFor = (round) => Math.min(MAX_T, 10 + 5 * (round - 1));
const SIDES = { all: [0, 1, 2, 3, 4, 5], front: [5, 0, 1], back: [2, 3, 4], sides: [1, 2, 4, 5], tip: [0], rear: [3] };
const PIECE_R = 0.72;
/** rotate an axial offset by k sixth-turns (clockwise on screen, matches DIRS order) */
export const rotOff = (o, k) => { let [q, r] = o; for (let i = 0; i < ((k % 6) + 6) % 6; i++) [q, r] = [-r, q + r]; return [q, r]; };
const angDiff = (a, b) => { let d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return Math.abs(d); };

export class Game {
  /** data = { pieces:{id:def}, enemies:{id:def}, recipes:[{a,b,out}], timeline:[{t,id,ang}] } */
  constructor(data, opts = {}) {
    this.data = data;
    this.recipeMap = new Map(); this.partnerMap = new Map();
    for (const r of data.recipes) {
      r.ins = r.ins || [r.a, r.b]; r.a = r.ins[0]; r.b = r.ins[1];
      if (r.ins.length === 2) this.recipeMap.set([r.a, r.b].sort().join('|'), r.out);
      for (const x of r.ins) { if (!this.partnerMap.has(x)) this.partnerMap.set(x, new Set()); for (const y of r.ins) if (y !== x) this.partnerMap.get(x).add(y); }
    }
    this.multiRecipes = data.recipes.filter(r => r.ins.length > 2);
    // combined pieces without an explicit cost cost the sum of their parts
    for (let i = 0; i < 8; i++) for (const r of data.recipes) { const o = data.pieces[r.out]; if (o && o.cost == null && r.ins.every(x => data.pieces[x]?.cost != null)) o.cost = r.ins.reduce((t, x) => t + data.pieces[x].cost, 0); }
    // rarity: bases declare def.rarity (default 0); a combined piece is one rarity above its best ingredient
    for (const d of Object.values(data.pieces)) if (d.rarity == null && d.shop) d.rarity = 0;
    for (let i = 0; i < 8; i++) for (const r of data.recipes) { const o = data.pieces[r.out]; if (o && r.ins.every(x => data.pieces[x]?.rarity != null)) o.rarity = Math.min(5, Math.max(...r.ins.map(x => data.pieces[x].rarity)) + 1); }
    this.meta = this.freshMeta(opts.gold ?? GOLD.start, { round: 1, t: 0, runs: 1 });
    this.events = [];
    this.rollShop(true);
    this.newRun();
  }
  freshMeta(gold, best) { return { gold, round: 1, layout: [], bench: [], uidN: 1, shop: [], rolls: 0, loops: 0, won: false, bestT: 0, totalKills: 0, best }; }
  /** Edits (buy, place, move, rotate, upgrade, sell) are only possible before the fight starts. */
  editable() { return this.run.t === 0 && !this.run.over; }
  manaCost(p, base = p.def.mana) { if (!base) return 0; return Math.max(0, base * (1 + (p.buffs.manaCost || 0)) + (p.buffs.manaFlat || 0)); }
  /** Spend mana for one activation of piece p. Returns false (and emits 'fizzle') if the shared pool is too low. */
  spendMana(p, base = p.def.mana) {
    if (!base) return true; const c = this.manaCost(p, base), r = this.run;
    if (r.mana + 1e-9 < c) { this.emit({ type: 'fizzle', x: p.x, z: p.z }); p.fizzT = r.t; return false; }
    r.mana -= c; return true;
  }

  // ---------- helpers for defs ----------
  def(p) { return this.data.pieces[p.id]; }
  emit(e) { this.events.push(e); if (this.events.length > 400) this.events.shift(); }
  drainEvents() { const e = this.events; this.events = []; return e; }
  target() { return targetFor(this.meta.round); }
  charged() { return this.run.t >= this.target(); }
  /** Stat of a runtime piece with level and adjacency buffs applied. */
  stat(p, name) {
    const base = p.def.stats?.[name] ?? 0;
    const lv = (name === 'hp' || name === 'dmg' || name === 'heal') ? 1 + 0.5 * (p.lvl - 1) : 1;
    return base * lv * (1 + (p.buffs[name] || 0));
  }
  inArc(p, x, z, arcDeg) {
    if (!arcDeg || arcDeg >= 360) return true;
    return angDiff(H.dirAngle(p.rot), Math.atan2(z - p.z, x - p.x)) <= (arcDeg * Math.PI / 360) + 1e-6;
  }
  enemiesNear(x, z, r) { const out = []; for (const e of this.run.enemies) { if (e.dead) continue; const dx = e.x - x, dz = e.z - z; if (dx * dx + dz * dz <= (r + e.radius) ** 2) out.push(e); } return out; }
  piecesNear(x, z, r) { const out = []; for (const p of this.run.pieces) { for (const c of p.cells) { const dx = c.x - x, dz = c.z - z; if (dx * dx + dz * dz <= r * r) { out.push(p); break; } } } return out; }
  neighbors(p) { return p.nbrs.map(n => n.p); }
  nearestEnemy(x, z, r, filter) { let best = null, bd = 1e9; for (const e of this.run.enemies) { if (e.dead) continue; if (filter && !filter(e)) continue; const d = Math.hypot(e.x - x, e.z - z) - e.radius; if (d <= r && d < bd) { bd = d; best = e; } } return best; }

  applyStatus(e, s) {
    const t = this.run.t;
    if (s.slow) { const m = 1 - Math.min(0.9, s.slow); if (e.slowUntil < t || m < e.slowMul) e.slowMul = m; e.slowUntil = Math.max(e.slowUntil, t + (s.dur ?? 2)); }
    if (s.burn) { e.burn = Math.max(e.burn, s.burn); e.burnUntil = Math.max(e.burnUntil, t + (s.dur ?? 3)); }
    if (s.stun) e.stunUntil = Math.max(e.stunUntil, t + s.stun);
    if (s.mark) { e.markUntil = Math.max(e.markUntil, t + (s.dur ?? 3)); }
    if (s.knock) { const d = Math.hypot(e.x, e.z) || 1; e.x += (e.x / d) * s.knock; e.z += (e.z / d) * s.knock; }
  }
  /** Damage an enemy. src is a piece (or null). */
  damageEnemy(e, dmg, src, opts = {}) {
    if (e.dead) return;
    if (e.markUntil > this.run.t) dmg *= 1.3;
    if (e.def.armor && !opts.pierceArmor) dmg *= (1 - e.def.armor);
    if (e.shield > 0) { const a = Math.min(e.shield, dmg); e.shield -= a; dmg -= a; }
    e.hp -= dmg; e.hitT = this.run.t;
    this.emit({ type: 'hit', x: e.x, z: e.z, dmg, color: opts.color });
    if (src?.def.onHitEnemy) src.def.onHitEnemy(this, src, e, dmg);
    if (e.hp <= 0) this.killEnemy(e, src);
  }
  killEnemy(e, src) {
    if (e.dead) return; e.dead = true;
    const b = Math.max(1, Math.round((e.def.bounty ?? 1) * (this.run.t >= this.target() ? GOLD.late : GOLD.kill)));
    this.run.loot += b; this.run.kills++; this.meta.gold += b; this.meta.totalKills++;
    this.emit({ type: 'die', x: e.x, z: e.z, def: e.defId, color: e.def.vis?.color, big: (e.def.tier || 1) >= 6 });
    if (e.def.onDeath) e.def.onDeath(this, e);
    if (src?.def.onKill) src.def.onKill(this, src, e);
  }
  damagePiece(p, dmg, src) {
    if (p.dead) return;
    const t = this.run.t; p.hitT = t;
    if (p.def.onDamaged) dmg = p.def.onDamaged(this, p, src, dmg) ?? dmg;
    p.hp -= dmg;
    this.emit({ type: 'phit', x: p.x, z: p.z, dmg });
    if (p.hp <= 0) { p.dead = true; this.run.deadUids.add(p.uid); this.emit({ type: 'pdie', x: p.x, z: p.z, uid: p.uid }); this.recompute(); }
  }
  healPiece(p, amt) { p.hp = Math.min(p.maxHp, p.hp + amt); }
  damageKing(dmg, src) {
    const k = this.run.king; if (this.run.over || this.run.invuln) return;
    dmg *= (1 - Math.min(0.8, k.armor));
    if (k.shield > 0) { const a = Math.min(k.shield, dmg); k.shield -= a; dmg -= a; this.emit({ type: 'shield', x: 0, z: 0 }); }
    k.hp -= dmg; k.hitT = this.run.t; if (dmg > 0) this.emit({ type: 'khit', x: 0, z: 0, dmg });
    if (k.hp <= 0) { k.hp = 0; this.run.over = true; this.run.failed = true; this.emit({ type: 'kingdead' }); }
  }
  /** Fire a projectile. side 'p' (player) hits enemies on the way; side 'e' flies to (tx,tz) and hits what is there. */
  shoot(o) {
    const dx = o.tx - o.x, dz = o.tz - o.z, d = Math.hypot(dx, dz) || 1, sp = o.speed || 12;
    this.run.projs.push({ side: o.side || 'p', x: o.x, z: o.z, vx: dx / d * sp, vz: dz / d * sp, tx: o.tx, tz: o.tz, dmg: o.dmg, splash: o.splash || 0, pierce: o.pierce || 0, life: o.life ?? (d / sp + 0.6), color: o.color || 0xffffff, src: o.src || null, status: o.status || null, hit: new Set(), kind: o.kind || 'bolt', hitKing: !!o.hitKing, chain: o.chain || 0 });
  }

  // ---------- board / meta ----------
  /** Cells a piece of type id occupies when anchored at (q,r) facing rot. */
  footprint(id, q, r, rot = 0) { const sh = this.data.pieces[id]?.shape || [[0, 0]]; return sh.map(o => { const [a, b] = rotOff(o, rot); return { q: q + a, r: r + b }; }); }
  cellsOf(l) { return this.footprint(l.id, l.q, l.r, l.rot); }
  occMap() { const m = new Map(); for (const l of this.meta.layout) for (const c of this.cellsOf(l)) m.set(H.key(c.q, c.r), l); return m; }
  inLayout(q, r) { for (const l of this.meta.layout) for (const c of this.cellsOf(l)) if (c.q === q && c.r === r) return l; return undefined; }
  cellFree(q, r) { return H.inBoard(q, r) && !(q === 0 && r === 0) && !this.inLayout(q, r); }
  /** Can a piece of type id sit at anchor (q,r) facing rot? (ignoring the piece exceptUid, e.g. itself) */
  footprintFree(id, q, r, rot, exceptUid, occ = this.occMap()) {
    for (const c of this.footprint(id, q, r, rot)) { if (!H.inBoard(c.q, c.r) || (c.q === 0 && c.r === 0)) return false; const o = occ.get(H.key(c.q, c.r)); if (o && o.uid !== exceptUid) return false; }
    return true;
  }
  priceOf(id) { return this.data.pieces[id]?.cost ?? 10; }
  upgradeCost(l) { return Math.ceil(this.priceOf(l.id) * 0.7 * l.lvl) + 4; }
  sellValue(l) { return Math.floor(l.inv * 0.7); }

  rollShop(first) {
    const m = this.meta; const rng = makeRng(m.round * 977 + m.rolls * 31 + 7);
    const pool = Object.values(this.data.pieces).filter(d => d.shop);
    const pick = []; const have = pool.slice();
    for (let i = 0; i < 6 && have.length; i++) pick.push(have.splice(rng.int(have.length), 1)[0].id);
    m.shop = pick;
  }
  reroll() { if (this.meta.gold < GOLD.reroll) return false; this.meta.gold -= GOLD.reroll; this.meta.rolls++; this.rollShop(); return true; }
  outwardRot(q, r) { const x = H.cellX(q, r), z = H.cellZ(q, r); return ((Math.round(Math.atan2(z, x) / (Math.PI / 3)) % 6) + 6) % 6; }
  /** Best anchor+rotation for a new piece of type id near world point (gx,gz) (default: next to the king). Tries the outward facing first. */
  autoCell(gx = 0, gz = 0, id = null) {
    const occ = this.occMap(); let best = null, bd = 1e9;
    for (const c of H.allCells()) {
      if (c.q === 0 && c.r === 0) continue; const out = this.outwardRot(c.q, c.r);
      for (const dr of [0, 1, 5, 2, 4, 3]) {
        const rot = (out + dr) % 6; if (!(id ? this.footprintFree(id, c.q, c.r, rot, null, occ) : !occ.has(H.key(c.q, c.r)))) continue;
        const fp = id ? this.footprint(id, c.q, c.r, rot) : [c]; const cx = fp.reduce((a, f) => a + H.cellX(f.q, f.r), 0) / fp.length, cz = fp.reduce((a, f) => a + H.cellZ(f.q, f.r), 0) / fp.length;
        const d = Math.hypot(cx - gx, cz - gz) + H.hexDist(c.q, c.r) * 0.001 + dr * 0.01; if (d < bd) { bd = d; best = { q: c.q, r: c.r, rot }; } break;
      }
    }
    return best;
  }
  /** Spaces a piece's adjacency buff reaches (the ones to mark with stars). Includes empty spaces; excludes its own cells and the king. */
  affectedCells(id, q, r, rot) {
    const a = this.data.pieces[id]?.adj; if (!a) return [];
    const sides = SIDES[a.to || 'all'], fp = this.footprint(id, q, r, rot), own = new Set(fp.map(c => H.key(c.q, c.r))), out = [], seen = new Set();
    for (const c of fp) for (const rel of sides) { const [dq, dr] = H.DIRS[(rel + rot) % 6], nq = c.q + dq, nr = c.r + dr, k = H.key(nq, nr); if (own.has(k) || seen.has(k) || !H.inBoard(nq, nr) || (nq === 0 && nr === 0)) continue; seen.add(k); out.push({ q: nq, r: nr }); }
    return out;
  }
  /** Where a new piece of type id would land if dropped on anchor (q,r) (tries rotations, outward first), else near world point (gx,gz). null = no room. */
  placementFor(id, q, r, rot, gx, gz) {
    if (q != null && H.inBoard(q, r)) { const rr = rot ?? this.outwardRot(q, r); for (const dr of rot != null ? [0] : [0, 1, 5, 2, 4, 3]) { const r2 = (rr + dr) % 6; if (this.footprintFree(id, q, r, r2)) return { q, r, rot: r2 }; } }
    return this.autoCell(gx, gz, id);
  }
  /** Buy shop offer i and put it at anchor (q,r) (or the best spot near (gx,gz) if missing/blocked). Returns the layout piece or null (see this.err). */
  buy(i, q, r, rot, gx, gz) {
    this.err = '';
    if (!this.editable()) { this.err = 'Locked during the fight'; return null; }
    const id = this.meta.shop[i]; if (!id) { this.err = 'Sold'; return null; }
    const c = this.priceOf(id); if (this.meta.gold < c) { this.err = 'Not enough gold'; return null; }
    const spot = this.placementFor(id, q, r, rot, gx, gz);
    if (!spot) { this.err = 'No room on the board for that'; return null; }
    this.meta.gold -= c; this.meta.shop[i] = null;
    const l = { uid: this.meta.uidN++, id, q: spot.q, r: spot.r, rot: spot.rot, lvl: 1, inv: c };
    this.meta.layout.push(l); this.recompute(); return l;
  }
  move(uid, q, r) {
    this.err = '';
    if (!this.editable()) return null;
    const l = this.meta.layout.find(x => x.uid === uid); if (!l || !H.inBoard(q, r) || (q === 0 && r === 0)) return null;
    const o = this.inLayout(q, r);
    if (o && o !== l && this.cellsOf(o).length === 1 && this.cellsOf(l).length === 1) { o.q = l.q; o.r = l.r; l.q = q; l.r = r; this.recompute(); return l; }
    if (!this.footprintFree(l.id, q, r, l.rot, l.uid)) { this.err = 'Not enough room there'; return null; }
    l.q = q; l.r = r; this.recompute(); return l;
  }
  rotate(uid, d = 1) {
    this.err = ''; if (!this.editable()) return false; const l = this.meta.layout.find(x => x.uid === uid); if (!l) return false;
    const nr = (l.rot + d + 6) % 6; if (!this.footprintFree(l.id, l.q, l.r, nr, l.uid)) { this.err = 'No room to turn it'; return false; }
    l.rot = nr; this.recompute(); return true;
  }
  upgrade(uid) { if (!this.editable()) return false; const l = this.meta.layout.find(x => x.uid === uid); if (!l || l.lvl >= 3) return false; const c = this.upgradeCost(l); if (this.meta.gold < c) return false; this.meta.gold -= c; l.inv += c; l.lvl++; this.recompute(); const p = this.run.pieces.find(x => x.uid === uid); if (p) p.hp = p.maxHp; this.emit({ type: 'upgrade', x: p?.x, z: p?.z }); return true; }
  sell(uid) { if (!this.editable()) return false; const i = this.meta.layout.findIndex(x => x.uid === uid); if (i < 0) return false; this.meta.gold += this.sellValue(this.meta.layout[i]); this.meta.layout.splice(i, 1); this.recompute(); return true; }
  /** True if a and b appear together in some recipe (2 or more ingredients). */
  isPartner(a, b) { return !!this.partnerMap.get(a)?.has(b); }
  recipeFor(a, b) { return this.recipeMap.get([a, b].sort().join('|')) || null; }
  /** Where the fused piece `out` of the ingredient pieces `group` would sit. Needs room: its footprint must fit on the old footprints plus free cells. */
  fitFusion(group, out, occ) {
    const l = group[0], U = new Set(group.flatMap(g => this.cellsOf(g)).map(c => H.key(c.q, c.r)));
    const ok = (c) => H.inBoard(c.q, c.r) && !(c.q === 0 && c.r === 0) && (!occ.has(H.key(c.q, c.r)) || U.has(H.key(c.q, c.r)));
    let best = null, bs = -1e9;
    for (let k = 0; k < 6; k++) for (const a of H.allCells()) {
      const rot = (l.rot + k) % 6, fp = this.footprint(out, a.q, a.r, rot); if (!fp.every(ok)) continue;
      const sc = fp.filter(c => U.has(H.key(c.q, c.r))).length * 10 - k * 2 - Math.hypot(a.q - l.q, a.r - l.r) * 0.5;
      if (sc > bs) { bs = sc; best = { q: a.q, r: a.r, rot }; }
    }
    return best;
  }
  /** Which touching groups of pieces will fuse after this fight (2 or more ingredients; each piece joins at most one fusion per fight).
   *  Result: array of {uids,a,b,out,q,r,rot}; `.blocked` lists groups that lack room. */
  planCombos() {
    const layout = [...this.meta.layout].sort((x, y) => x.uid - y.uid);
    const byUid = new Map(layout.map(l => [l.uid, { ...l }])), occ = new Map();
    for (const l of layout) for (const c of this.cellsOf(l)) occ.set(H.key(c.q, c.r), l);
    const used = new Set(), out = []; out.blocked = [];
    const neighborsOf = (l) => { const set = new Set(); for (const c of this.cellsOf(l)) for (const [dq, dr] of H.DIRS) { const o = occ.get(H.key(c.q + dq, c.r + dr)); if (o && o.uid !== l.uid) set.add(o.uid); } return [...set].map(u => byUid.get(u)).filter(Boolean); };
    const groupsFor = (l, R) => {
      const need0 = [...R.ins]; need0.splice(need0.indexOf(l.id), 1); const res = [];
      const rec = (chosen, need) => {
        if (res.length >= 4) return; if (!need.length) { res.push(chosen); return; }
        const cand = new Map(); for (const c of chosen) for (const n of neighborsOf(c)) if (!used.has(n.uid) && !chosen.includes(n) && need.includes(n.id)) cand.set(n.uid, n);
        for (const n of [...cand.values()].sort((x, y) => x.uid - y.uid)) { const nn = [...need]; nn.splice(nn.indexOf(n.id), 1); rec([...chosen, n], nn); }
      };
      rec([l], need0); return res;
    };
    for (const l0 of layout) {
      const l = byUid.get(l0.uid); if (!l || used.has(l.uid)) continue;
      const cands = [];
      for (const n of neighborsOf(l)) { if (used.has(n.uid)) continue; const o = this.recipeFor(l.id, n.id); if (o) cands.push({ group: [l, n], out: o }); }
      for (const R of this.multiRecipes) if (R.ins.includes(l.id)) for (const g of groupsFor(l, R)) cands.push({ group: g, out: R.out });
      cands.sort((x, y) => (this.data.pieces[y.out]?.rarity ?? 0) - (this.data.pieces[x.out]?.rarity ?? 0) || y.group.length - x.group.length || x.group[1].uid - y.group[1].uid);
      for (const { group, out: o } of cands) {
        const fit = this.fitFusion(group, o, occ); const uids = group.map(g => g.uid);
        if (!fit) { out.blocked.push({ uids, a: uids[0], b: uids[1], out: o }); continue; }
        for (const g of group) for (const c of this.cellsOf(g)) occ.delete(H.key(c.q, c.r));
        byUid.set(l.uid, { ...l, id: o, q: fit.q, r: fit.r, rot: fit.rot }); for (const g of group.slice(1)) byUid.delete(g.uid);
        for (const c of this.footprint(o, fit.q, fit.r, fit.rot)) occ.set(H.key(c.q, c.r), byUid.get(l.uid));
        for (const u of uids) used.add(u); out.push({ uids, a: uids[0], b: uids[1], out: o, q: fit.q, r: fit.r, rot: fit.rot }); out.blocked = out.blocked.filter(x => !x.uids.some(u => uids.includes(u)));
        break;
      }
    }
    return out;
  }
  /** Fuse everything planCombos() found. Called after a won fight. */
  combineAll() {
    const res = [];
    for (const c of this.planCombos()) {
      const a = this.meta.layout.find(x => x.uid === c.uids[0]), others = c.uids.slice(1).map(u => this.meta.layout.find(x => x.uid === u)); if (!a || others.some(o => !o)) continue;
      this.meta.layout = this.meta.layout.filter(x => !others.includes(x));
      a.id = c.out; a.q = c.q; a.r = c.r; a.rot = c.rot; a.lvl = Math.max(a.lvl, ...others.map(o => o.lvl)); a.inv += others.reduce((t, o) => t + o.inv, 0); res.push({ uid: a.uid, id: c.out, q: a.q, r: a.r });
    }
    if (res.length) { this.recompute(); for (const r of res) this.emit({ type: 'combine', x: H.cellX(r.q, r.r), z: H.cellZ(r.q, r.r), id: r.id, uid: r.uid }); }
    return res;
  }

  /** Rebuild runtime pieces + adjacency from the layout. Keeps hp of surviving pieces. */
  recompute() {
    const run = this.run; const old = new Map(run.pieces.map(p => [p.uid, p]));
    const pieces = [];
    for (const l of this.meta.layout) {
      if (run.deadUids.has(l.uid)) continue;
      const def = this.data.pieces[l.id]; let p = old.get(l.uid);
      const fresh = !p || p.id !== l.id;
      if (fresh) p = { uid: l.uid, cd: 0, mem: {}, hitT: -9, dead: false, hp: 1 };
      const cells = this.cellsOf(l).map(c => ({ q: c.q, r: c.r, x: H.cellX(c.q, c.r), z: H.cellZ(c.q, c.r) }));
      Object.assign(p, { id: l.id, def, q: l.q, r: l.r, rot: l.rot, lvl: l.lvl, cells, x: cells.reduce((a, c) => a + c.x, 0) / cells.length, z: cells.reduce((a, c) => a + c.z, 0) / cells.length, buffs: {}, nbrs: [], ring1: cells.some(c => H.hexDist(c.q, c.r) === 1), solid: !!def.solid });
      p._fresh = fresh; pieces.push(p);
    }
    const at = new Map(); for (const p of pieces) for (const c of p.cells) at.set(H.key(c.q, c.r), p);
    for (const p of pieces) { const seen = new Map(); for (const c of p.cells) for (let d = 0; d < 6; d++) { const n = at.get(H.key(c.q + H.DIRS[d][0], c.r + H.DIRS[d][1])); if (!n || n === p) continue; let e = seen.get(n); if (!e) { e = { p: n, dir: d, dirs: [] }; seen.set(n, e); p.nbrs.push(e); } e.dirs.push(d); } }
    // adjacency buffs: giver.def.adj = { to:'all'|'front'|..., stats:{dmg:.25}, kinds?:[...], ids?:[...], tags?:[...] }
    const kb = { regen: 0, shield: 0, shieldRegen: 0, armor: 0, dmg: 0 };
    for (const g of pieces) {
      const a = g.def.adj;
      if (a) { const sides = SIDES[a.to || 'all']; const lvlMul = 1 + 0.35 * (g.lvl - 1);
        for (const { p: n, dirs } of g.nbrs) { if (!dirs.some(dir => sides.includes(((dir - g.rot) % 6 + 6) % 6))) continue;
          if (a.kinds && !a.kinds.includes(n.def.kind)) continue; if (a.ids && !a.ids.includes(n.id)) continue; if (a.tags && !(n.def.tags || []).some(t => a.tags.includes(t))) continue;
          for (const k in a.stats) n.buffs[k] = (n.buffs[k] || 0) + a.stats[k] * lvlMul; } }
      if (g.ring1 && g.def.kingBuff) { const b = g.def.kingBuff, m = 1 + 0.35 * (g.lvl - 1); for (const k in b) kb[k] = (kb[k] || 0) + b[k] * m; }
    }
    for (const p of pieces) { p.maxHp = this.stat(p, 'hp') || 1; if (p._fresh) p.hp = p.maxHp; else p.hp = Math.min(p.hp, p.maxHp); if (p.def.onPlace && p._fresh) p.def.onPlace(this, p); }
    run.pieces = pieces; run.kb = kb;
    let pool = BASE_MANA, regen = 1;
    for (const p of pieces) { const lm = 1 + 0.25 * (p.lvl - 1); pool += (p.def.pool ?? (2 + (p.def.tier || 1))) * lm; regen += (p.def.manaRegen || 0) * lm; }
    run.maxMana = pool; run.manaRegen = regen + pool * 0.012;
    run.mana = run.t === 0 ? pool : Math.min(run.mana ?? pool, pool);
    const k = run.king; k.armor = kb.armor; k.shieldMax = kb.shield; if (k.shield > k.shieldMax) k.shield = k.shieldMax;
  }

  exportMeta() { return JSON.parse(JSON.stringify(this.meta)); }
  importMeta(m) {
    m = { ...m }; if (m.bench?.length) { m.gold = (m.gold || 0) + m.bench.reduce((a, b) => a + Math.floor(b.inv * 0.7), 0); } m.bench = [];
    this.meta = Object.assign(this.freshMeta(GOLD.start, { round: 1, t: 0, runs: 1 }), m);
    // drop pieces whose footprint no longer fits (older saves / changed shapes): refund 70%
    const occ = new Map(), keep = [];
    for (const l of this.meta.layout) { if (!this.data.pieces[l.id]) continue; const fp = this.cellsOf(l); if (fp.every(c => H.inBoard(c.q, c.r) && !(c.q === 0 && c.r === 0) && !occ.has(H.key(c.q, c.r)))) { for (const c of fp) occ.set(H.key(c.q, c.r), 1); keep.push(l); } else this.meta.gold += Math.floor(l.inv * 0.7); }
    this.meta.layout = keep; this.newRun();
  }

  // ---------- run ----------
  newRun() {
    this.run = { t: 0, tick: 0, rng: makeRng(424242), king: { hp: 100, maxHp: 100, shield: 0, shieldMax: 0, armor: 0, hitT: -9, cd: 0 }, mana: 0, maxMana: BASE_MANA, manaRegen: 1, invuln: false, enemies: [], projs: [], pieces: [], deadUids: new Set(), nextId: 1, spawnIdx: 0, loot: 0, kills: 0, over: false, failed: false, frames: [], kb: {}, finished: false };
    this.recompute();
    const tl = this.data.timeline; while (this.run.spawnIdx < tl.length && tl[this.run.spawnIdx].t <= 0) this.spawn(tl[this.run.spawnIdx++]); // opening wave is already in view before Start
    this.run.frames.push(this.frame());
  }
  /** Hourglass pressed (or king fell). Won fight: fuse combos, next round, keep gold + board. Lost fight: the whole game starts over. */
  rewind() {
    const r = this.run, m = this.meta; m.loops++; m.bestT = Math.max(m.bestT, r.t); m.best.t = Math.max(m.best.t || 0, r.t);
    const success = r.t >= this.target() && !r.failed;
    if (!success) { const reached = m.round, best = { round: Math.max(m.best.round, reached), t: m.best.t, runs: (m.best.runs || 1) + 1 }; this.meta = this.freshMeta(GOLD.start, best); this.rollShop(); this.newRun(); return { success: false, reset: true, reached, best, combos: [] }; }
    const combos = this.combineAll();
    m.gold += GOLD.bonusBase + GOLD.bonusPer * m.round; // flat round-clear bonus
    if (this.target() >= MAX_T) m.won = true; else m.round++;
    m.best.round = Math.max(m.best.round, m.round);
    m.rolls = 0; this.rollShop(); this.newRun(); return { success: true, reset: false, combos };
  }

  step() {
    const run = this.run; if (run.over) return;
    run.t += DT; run.tick++; const t = run.t;
    // spawns
    const tl = this.data.timeline; while (run.spawnIdx < tl.length && tl[run.spawnIdx].t <= t) this.spawn(tl[run.spawnIdx++]);
    run.mana = Math.min(run.maxMana, run.mana + run.manaRegen * DT);
    // king
    const k = run.king, kb = run.kb;
    k.hp = Math.min(k.maxHp, k.hp + (kb.regen || 0) * DT);
    if (k.shieldMax > 0) k.shield = Math.min(k.shieldMax, k.shield + (kb.shieldRegen || 1) * DT);
    k.cd -= DT; if (k.cd <= 0) { const e = this.nearestEnemy(0, 0, 3.2); if (e) { k.cd = 0.7; this.shoot({ side: 'p', x: 0, z: 0, tx: e.x, tz: e.z, dmg: 9 * (1 + (kb.dmg || 0)), speed: 14, color: 0xffd34d }); } }
    // pieces
    for (const p of run.pieces.slice()) { if (p.dead) continue; this.tickPiece(p); }
    // enemies
    for (const e of run.enemies) if (!e.dead) this.tickEnemy(e);
    // projectiles
    this.tickProjs();
    run.enemies = run.enemies.filter(e => !e.dead);
    if (run.tick % 6 === 0) { run.frames.push(this.frame()); }
  }
  spawn(s) {
    const def = this.data.enemies[s.id]; if (!def) return; const run = this.run; const a = s.ang + run.rng.range(-0.08, 0.08);
    const e = { id: run.nextId++, defId: s.id, def, x: Math.cos(a) * (s.dist || SPAWN_DIST), z: Math.sin(a) * (s.dist || SPAWN_DIST), hp: def.hp * (s.hpMul || 1), maxHp: def.hp * (s.hpMul || 1), shield: def.shield || 0, radius: def.radius || 0.35, cd: def.windup ?? 0.6, fly: !!def.fly, dead: false, slowMul: 1, slowUntil: 0, burn: 0, burnUntil: 0, stunUntil: 0, markUntil: 0, hitT: -9, mem: {}, face: a + Math.PI };
    if (def.onSpawn) def.onSpawn(this, e); run.enemies.push(e);
  }
  frame() {
    const r = this.run;
    return { t: r.t, mana: r.mana, maxMana: r.maxMana, king: { hp: r.king.hp, maxHp: r.king.maxHp, shield: r.king.shield }, enemies: r.enemies.map(e => ({ id: e.id, def: e.defId, x: e.x, z: e.z, hp: e.hp, maxHp: e.maxHp, face: e.face })), pieces: r.pieces.map(p => ({ uid: p.uid, hp: p.hp, maxHp: p.maxHp })), projs: r.projs.map(p => ({ x: p.x, z: p.z, color: p.color, kind: p.kind, side: p.side })) };
  }

  tickPiece(p) {
    const def = p.def;
    if (def.kind === 'hero' || def.attack) this.heroAct(p, def);
    if (def.act) def.act(this, p, DT);
  }
  heroAct(p, def) {
    const A = def.attack; if (!A) return;
    p.cd -= DT; if (p.cd > 0) return;
    if (A.type === 'heal') { const rate = this.stat(p, 'rate') || 1; const need = p.hp < p.maxHp || p.nbrs.some(n => n.p.hp < n.p.maxHp) || (p.ring1 && this.run.king.hp < this.run.king.maxHp); if (!need) { p.cd = 0.2; return; } p.cd = 1 / rate; if (!this.spendMana(p)) return; const amt = this.stat(p, 'heal'); let any = false; for (const n of this.neighbors(p)) if (n.hp < n.maxHp) { this.healPiece(n, amt); any = true; this.emit({ type: 'heal', x: n.x, z: n.z }); } if (p.ring1 && this.run.king.hp < this.run.king.maxHp) { this.run.king.hp = Math.min(this.run.king.maxHp, this.run.king.hp + amt); any = true; this.emit({ type: 'heal', x: 0, z: 0 }); } if (p.hp < p.maxHp) { this.healPiece(p, amt * 0.5); any = true; } if (!any) p.cd = 0.2; return; }
    const range = this.stat(p, 'range'), dmg = this.stat(p, 'dmg'); if (!range || !dmg) return;
    const arc = def.arc || 360; let tgt = null, bd = 1e9;
    for (const e of this.run.enemies) { if (e.dead) continue; if (A.ground && e.fly) continue; const d = Math.hypot(e.x - p.x, e.z - p.z) - e.radius; if (d > range) continue; if (!this.inArc(p, e.x, e.z, arc)) continue; const sc = A.target === 'king' ? Math.hypot(e.x, e.z) : d; if (sc < bd) { bd = sc; tgt = e; } }
    if (!tgt) return;
    p.cd = 1 / Math.max(0.05, this.stat(p, 'rate') || 1);
    if (def.mana && !this.spendMana(p)) return; // fizzle: the cycle is wasted
    const st = A.status || null; const col = def.vis?.color ?? 0xffffff;
    const hit = (e, d) => { this.damageEnemy(e, d, p, { color: col }); if (st) this.applyStatus(e, st); };
    switch (A.type) {
      case 'melee': { let n = 0; const cleave = A.cleave || 1; const list = this.run.enemies.filter(e => !e.dead && Math.hypot(e.x - p.x, e.z - p.z) - e.radius <= range && this.inArc(p, e.x, e.z, arc)).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)); for (const e of list) { if (n++ >= cleave) break; hit(e, dmg); } this.emit({ type: 'slash', x: p.x, z: p.z, face: Math.atan2(tgt.z - p.z, tgt.x - p.x), color: col, range }); break; }
      case 'nova': { const list = this.run.enemies.filter(e => !e.dead && Math.hypot(e.x - p.x, e.z - p.z) - e.radius <= range); for (const e of list) hit(e, dmg); this.emit({ type: 'nova', x: p.x, z: p.z, r: range, color: col }); break; }
      case 'chain': { let cur = tgt, n = A.jumps || 3, d = dmg; const seen = new Set(); while (cur && n-- >= 0) { seen.add(cur); hit(cur, d); this.emit({ type: 'zap', x: cur.x, z: cur.z, color: col }); d *= 0.8; let nx = null, nd = 3; for (const e of this.run.enemies) { if (e.dead || seen.has(e)) continue; const dd = Math.hypot(e.x - cur.x, e.z - cur.z); if (dd < nd) { nd = dd; nx = e; } } cur = nx; } break; }
      default: { // 'shot' | 'lob'
        const spread = A.shots || 1;
        for (let i = 0; i < spread; i++) { const off = (i - (spread - 1) / 2) * 0.22; const ang = Math.atan2(tgt.z - p.z, tgt.x - p.x) + off; const dd = Math.hypot(tgt.x - p.x, tgt.z - p.z) || 1;
          this.shoot({ side: 'p', x: p.x, z: p.z, tx: p.x + Math.cos(ang) * dd, tz: p.z + Math.sin(ang) * dd, dmg, speed: A.speed || 13, pierce: A.pierce || 0, splash: A.splash || 0, color: col, src: p, status: st, kind: A.type === 'lob' ? 'lob' : 'bolt', life: A.type === 'lob' ? dd / (A.speed || 9) : undefined, chain: A.chain || 0 }); }
      }
    }
  }

  tickEnemy(e) {
    const run = this.run, t = run.t, def = e.def;
    if (e.burnUntil > t) { this.damageEnemy(e, e.burn * DT, null, { pierceArmor: true, color: 0xff7a1a }); if (e.dead) return; }
    if (e.stunUntil > t) return;
    if (def.act && def.act(this, e, DT) === true) return; // custom behaviour may fully handle the tick
    const speedMul = (e.slowUntil > t ? e.slowMul : 1);
    const dk = Math.hypot(e.x, e.z), ang = Math.atan2(-e.z, -e.x); e.face = ang;
    e.cd -= DT;
    const ai = def.ai || 'melee'; const reachK = 0.9 + e.radius + 0.15;
    if (ai === 'ranged') {
      const range = def.range || 6;
      let tgt = null;
      if (dk <= range + 0.9) tgt = 'king'; else { let bd = 1e9; for (const p of run.pieces) { const d = Math.hypot(p.x - e.x, p.z - e.z); if (d <= range && d < bd) { bd = d; tgt = p; } } }
      if (tgt && e.cd <= 0) { e.cd = 1 / (def.rate || 0.8); const tx = tgt === 'king' ? 0 : tgt.x, tz = tgt === 'king' ? 0 : tgt.z; this.shoot({ side: 'e', x: e.x, z: e.z, tx, tz, dmg: def.dmg, speed: def.projSpeed || 9, splash: def.splash || 0, color: def.vis?.color ?? 0xff4444, src: e, hitKing: tgt === 'king', kind: def.projKind || 'bolt' }); }
      if (dk > range * 0.9 + 0.9 - 0.9) this.moveEnemy(e, ang, def.speed * speedMul, false);
      return;
    }
    // melee-style: dash / flyer / melee
    const ignore = ai === 'dash' || ai === 'flyer' || def.ignoreSolid;
    if (dk <= reachK) { if (e.cd <= 0) { e.cd = 1 / (def.rate || 1); this.damageKing(def.dmg, e); if (def.suicide) { e.dead = true; this.emit({ type: 'boom', x: e.x, z: e.z, r: 1.5, color: def.vis?.color }); } } return; }
    const blocker = this.moveEnemy(e, ang, def.speed * speedMul, ignore);
    if (blocker && e.cd <= 0) { e.cd = 1 / (def.rate || 1); this.damagePiece(blocker, def.dmg * (def.vsPieces ?? 1), e); if (def.splash) for (const q of this.piecesNear(blocker.x, blocker.z, def.splash)) if (q !== blocker) this.damagePiece(q, def.dmg * 0.5, e); if (def.suicide) { e.dead = true; this.emit({ type: 'boom', x: e.x, z: e.z, r: def.splash || 1.5, color: def.vis?.color }); } }
  }
  /** Move toward heading; slide around solid pieces. Returns the blocking piece if stuck. */
  moveEnemy(e, ang, speed, ignoreSolid) {
    const step = speed * DT;
    const blockAt = (x, z) => { if (ignoreSolid) return null; const rr = PIECE_R + e.radius; for (const p of this.run.pieces) if (p.solid) for (const c of p.cells) { const dx = c.x - x, dz = c.z - z; if (dx * dx + dz * dz < rr * rr) return p; } return null; };
    for (const off of [0, 0.5, -0.5, 1.0, -1.0]) {
      const a = ang + off, nx = e.x + Math.cos(a) * step, nz = e.z + Math.sin(a) * step;
      if (!blockAt(nx, nz)) { e.x = nx; e.z = nz; e.stuck = 0; return null; }
    }
    return blockAt(e.x + Math.cos(ang) * step, e.z + Math.sin(ang) * step) || this.run.pieces.filter(p => p.solid).sort((a, b) => Math.hypot(a.x - e.x, a.z - e.z) - Math.hypot(b.x - e.x, b.z - e.z))[0] || null;
  }
  tickProjs() {
    const run = this.run; const keep = [];
    for (const pr of run.projs) {
      pr.x += pr.vx * DT; pr.z += pr.vz * DT; pr.life -= DT; let dead = pr.life <= 0;
      if (pr.side === 'p') {
        if (pr.kind === 'lob') { if (pr.life <= 0) this.splashAt(pr, pr.tx, pr.tz); }
        else for (const e of run.enemies) { if (e.dead || pr.hit.has(e)) continue; if (Math.hypot(e.x - pr.x, e.z - pr.z) < e.radius + 0.25) { pr.hit.add(e); if (pr.splash) this.splashAt(pr, pr.x, pr.z); else { this.damageEnemy(e, pr.dmg, pr.src, { color: pr.color }); if (pr.status) this.applyStatus(e, pr.status); } if (pr.pierce-- <= 0) { dead = true; break; } } }
      } else {
        if (Math.hypot(pr.tx - pr.x, pr.tz - pr.z) < 0.4 || pr.life <= 0) {
          dead = true;
          if (pr.hitKing) this.damageKing(pr.dmg, pr.src); else { const best = this.piecesNear(pr.tx, pr.tz, 0.6)[0]; if (best) this.damagePiece(best, pr.dmg, pr.src); }
          if (pr.splash) { this.emit({ type: 'boom', x: pr.tx, z: pr.tz, r: pr.splash, color: pr.color }); for (const q of this.piecesNear(pr.tx, pr.tz, pr.splash)) this.damagePiece(q, pr.dmg * 0.6, pr.src); if (Math.hypot(pr.tx, pr.tz) < pr.splash + 0.9 && !pr.hitKing) this.damageKing(pr.dmg * 0.6, pr.src); }
        }
      }
      if (!dead) keep.push(pr);
    }
    run.projs = keep;
  }
  splashAt(pr, x, z) { this.emit({ type: 'boom', x, z, r: pr.splash || 1.2, color: pr.color }); for (const e of this.enemiesNear(x, z, pr.splash || 1.2)) { this.damageEnemy(e, pr.dmg, pr.src, { color: pr.color }); if (pr.status) this.applyStatus(e, pr.status); } }
}
