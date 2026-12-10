// Time of Kings: deterministic core simulation. No DOM, no three.js. See CONTRACT.md.
import { FOODS, usableFood } from '../data/food.js?v=51cd872';
import { COIN_MAX, GRAVE_MAX, GRAVE_STEP } from '../data/ground.js?v=51cd872';
import { awardRound, researchLevel, researchBoost } from './profile.js?v=51cd872';
import { makeRng } from './rng.js?v=51cd872';
import * as H from './hex.js?v=51cd872';

export const DT = 1 / 30;
export const MAX_T = 120;
export const SPAWN_DIST = 15;
export const RARITIES = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'];
export const BASE_MANA = 20;
// economy: gold comes from kills and a flat clear bonus (no income for merely surviving). Kills after the hourglass is charged pay less.
export const GOLD = { start: 110, kill: 1, late: 0.4, repeat: 0, bonusBase: 18, bonusPer: 2, reroll: 2, rerollStep: 3 };
// Gold: an enemy (one slot in the wave timeline) pays its bounty only the FIRST time it is killed in a run (repeat kills pay GOLD.repeat of it).
// The round-clear bonus is a flat, steadily growing amount: bonusBase + bonusPer * round (round 1 = 20, round 2 = 22, ...).
export const targetFor = (round) => Math.min(MAX_T, 10 + 5 * (round - 1));
const SIDES = { all: [0, 1, 2, 3, 4, 5], front: [5, 0, 1], back: [2, 3, 4], sides: [1, 2, 4, 5], tip: [0], rear: [3] };
const PIECE_R = 0.72;
/** Melee heroes patrol a zone around their tile: they walk out to an enemy inside it, and walk home when it is clear. */
/** Turret projectiles hit anything in their path, your own pieces included, at this fraction of their damage. */
export const FRIENDLY_FIRE = 0.6;
/** The king never heals by himself. Healing from pieces, relics and boons is rare: it is saved up and applied when time rewinds, at most this fraction of max health per round. */
export const HEAL_CAP = 0.1;
/** A point of king regen (hp/s) is worth this much healing at each rewind. */
export const REGEN_HEAL = 2;
export const LEASH = { zone: 2.6, speed: 1.7, aggro: 2.5, look: 1 };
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
    this.madeFrom = new Map(data.recipes.map(r => [r.out, r.ins]));
    this.profile = opts.profile || null; // progress that outlives runs (sim/profile.js); null = no research, no rewards
    this.kings = data.kings || {}; this.relics = data.relics || {}; this.boons = data.boons || {};
    this._mods = {}; this._tagMods = {}; this._king = null; this._owners = []; this._relics = []; this._boons = []; this._fd = 0;
    this.allTiles = !!opts.allTiles; // tests / sandboxes: the whole board is unlocked
    this.meta = this.freshMeta(opts.gold ?? GOLD.start, { round: 1, t: 0, runs: 1 });
    this.events = [];
    this.newRun();
    this.rollShop(true);
  }
  freshMeta(gold, best) { return { gold, round: 1, layout: [], bench: [], uidN: 1, shop: [], rolls: 0, loops: 0, won: false, bestT: 0, totalKills: 0, best, king: null, relics: [], boons: [], offer: null, souls: 0, paid: {}, carry: 0, tiles: [], keep: [], wound: 0, seed: 1 }; }
  /** True while a king must be chosen (king data exists but meta.king is null). */
  needKing() { return this.meta.king == null && Object.keys(this.kings).length > 0; }
  /** Edits (buy, place, move, rotate, upgrade, sell) are only possible before the fight starts, with no king-select or offer pending. */
  editable() { return this.run.t === 0 && !this.run.over && !this.meta.offer && !this.needKing(); }
  /** The UI may start the fight (same conditions as editable, but ignoring nothing else). */
  canStart() { return this.editable(); }
  manaCost(p, base = p.def.mana) { if (!base) return 0; return Math.max(0, base * (1 + (p.buffs.manaCost || 0) + this.mod('manaCost')) + (p.buffs.manaFlat || 0)); }
  /** Spend mana for one activation of piece p. Returns false (and emits 'fizzle') if the shared pool is too low. */
  spendMana(p, base = p.def.mana) {
    if (!base) return true; const c = this.manaCost(p, base), r = this.run;
    if (r.mana + 1e-9 < c) { this.emit({ type: 'fizzle', x: p.x, z: p.z }); p.fizzT = r.t; return false; }
    r.mana -= c; return true;
  }

  // ---------- helpers for defs ----------
  def(p) { return this.data.pieces[p.id]; }
  /** Sum of every relic/boon/king static modifier named `name`, plus run.dyn[name] (hooks may write run.dyn). */
  mod(name) { return (this._mods[name] || 0) + (this.run?.dyn?.[name] || 0); }
  get souls() { return this.meta.souls || 0; }
  set souls(v) { this.meta.souls = v; }
  rand() { return this.run.rng(); }
  addGold(n) { n = Math.round(n); if (!n) return 0; this.meta.gold = Math.max(0, this.meta.gold + n); this.emit({ type: 'gold', n }); return n; }
  /** Bank healing for the next rewind. Returns the amount actually banked. */
  healKing(n, quiet) { const r = this.run; if (r.over || !(n > 0)) return 0; const a = Math.min(n, this.healCap() - r.heal); if (a <= 0) return 0; r.heal += a; if (!quiet) this.emit({ type: 'heal', x: 0, z: 0 }); return a; }
  healCap() { return this.run.king.maxHp * HEAL_CAP; }
  /** Health the king would get back if time rewound now. */
  resetHeal() { const r = this.run, regen = ((r.kb.regen || 0) + this.mod('kingRegen')) * REGEN_HEAL; return Math.round(Math.min(this.healCap(), r.heal + Math.max(0, regen))); }
  addMana(n) { const r = this.run, b = r.mana; r.mana = Math.max(0, Math.min(r.maxMana, r.mana + n)); return r.mana - b; }
  /** Number of distinct pieces touching p whose def.tags include tag. */
  tagCount(p, tag) { let n = 0; for (const e of p.nbrs) if (!e.p.dead && e.p.def.tags?.includes(tag)) n++; return n; }
  /** Heal an enemy (respects curse). */
  healEnemy(e, amt) { if (e.curseUntil > this.run.t) return; e.hp = Math.min(e.maxHp, e.hp + amt); }
  /** Dispatch a hook to pieces, then king, relics, boons (stable order). */
  fire(name, ...args) {
    if (this._fd > 5) return; this._fd++;
    try {
      for (const p of this.run.pieces) { const f = p.def.hooks?.[name]; if (f && !p.dead) f(this, p, ...args); }
      for (const o of this._owners) { const f = o.def.hooks?.[name]; if (f) f(this, o, ...args); }
    } finally { this._fd--; }
  }
  /** Pre-hooks: each hook may return a number that replaces val (chained). */
  fireChain(name, val, ...args) {
    if (this._fd > 5) return val; this._fd++;
    try {
      for (const p of this.run.pieces) { const f = p.def.hooks?.[name]; if (f && !p.dead) { const r = f(this, p, val, ...args); if (typeof r === 'number') val = r; } }
      for (const o of this._owners) { const f = o.def.hooks?.[name]; if (f) { const r = f(this, o, val, ...args); if (typeof r === 'number') val = r; } }
    } finally { this._fd--; }
    return val;
  }
  /** Multiplicative pre-hooks (e.g. enemyDamage): hooks return a multiplier. */
  fireMul(name, ...args) {
    if (this._fd > 5) return 1; this._fd++; let m = 1;
    try {
      for (const p of this.run.pieces) { const f = p.def.hooks?.[name]; if (f && !p.dead) { const r = f(this, p, ...args); if (typeof r === 'number') m *= r; } }
      for (const o of this._owners) { const f = o.def.hooks?.[name]; if (f) { const r = f(this, o, ...args); if (typeof r === 'number') m *= r; } }
    } finally { this._fd--; }
    return m;
  }
  /** Rebuild owner wrappers (king, relics, boons) and the static modifier tables. Hook memory (o.mem) is reset. */
  rebuildOwners() {
    const m = this.meta, kd = this.kings[m.king] || null, own = [];
    this._king = kd ? { id: m.king, def: kd, lvl: 1, mem: {}, kind: 'king' } : null; if (this._king) own.push(this._king);
    this._relics = []; for (const r of m.relics) { const def = this.relics[r.id], pid = 'relic_' + r.id; if (def && (!this.data.pieces[pid] || m.layout.some(l => l.id === pid))) { // a relic only works while it stands on the board
 const o = { id: r.id, def, lvl: 1, mem: {}, kind: 'relic' }; this._relics.push(o); own.push(o); } }
    this._boons = []; for (const b of m.boons) { const def = this.boons[b.id]; if (def) { const o = { id: b.id, def, lvl: b.lvl || 1, mem: {}, kind: 'boon' }; this._boons.push(o); own.push(o); } }
    this._owners = own;
    const mods = {}, tm = {}, ev = (v, lvl) => typeof v === 'function' ? v(lvl) : v;
    for (const o of own) {
      const a = ev(o.def.mods, o.lvl); if (a) for (const k in a) mods[k] = (mods[k] || 0) + (+a[k] || 0);
      const t = ev(o.def.tagMods, o.lvl); if (t) for (const tag in t) { const d = tm[tag] || (tm[tag] = {}); for (const k in t[tag]) d[k] = (d[k] || 0) + (+t[tag][k] || 0); }
    }
    this._mods = mods; this._tagMods = tm;
  }
  emit(e) { this.events.push(e); if (this.events.length > 400) this.events.shift(); }
  drainEvents() { const e = this.events; this.events = []; return e; }
  target() { return targetFor(this.meta.round); }
  charged() { return this.run.t >= this.target(); }
  /** Stat of a runtime piece with level and adjacency buffs applied. */
  stat(p, name) {
    const base = p.def.stats?.[name] ?? 0;
    const lv = (name === 'hp' || name === 'dmg' || name === 'heal') ? 1 + 0.5 * (p.lvl - 1) : 1;
    const dy = this.run.dyn; return base * lv * (1 + (p.buffs[name] || 0) + (dy && (name === 'dmg' || name === 'rate' || name === 'range') ? (dy[name] || 0) : 0));
  }
  inArc(p, x, z, arcDeg) {
    if (!arcDeg || arcDeg >= 360 || p.mobile) return true;
    return angDiff(H.dirAngle(p.rot), Math.atan2(z - p.z, x - p.x)) <= (arcDeg * Math.PI / 360) + 1e-6;
  }
  enemiesNear(x, z, r) { const out = []; for (const e of this.run.enemies) { if (e.dead) continue; const dx = e.x - x, dz = e.z - z; if (dx * dx + dz * dz <= (r + e.radius) ** 2) out.push(e); } return out; }
  piecesNear(x, z, r) { const out = []; for (const p of this.run.pieces) { for (const c of p.cells) { const dx = c.x - x, dz = c.z - z; if (dx * dx + dz * dz <= r * r) { out.push(p); break; } } } return out; }
  neighbors(p) { return p.nbrs.map(n => n.p); }
  nearestEnemy(x, z, r, filter) { let best = null, bd = 1e9; for (const e of this.run.enemies) { if (e.dead) continue; if (filter && !filter(e)) continue; const d = Math.hypot(e.x - x, e.z - z) - e.radius; if (d <= r && d < bd) { bd = d; best = e; } } return best; }

  applyStatus(e, s) {
    const t = this.run.t;
    if (s.slow) { const m = 1 - Math.min(0.9, s.slow * (1 + this.mod('slow'))); if (e.slowUntil < t || m < e.slowMul) e.slowMul = m; e.slowUntil = Math.max(e.slowUntil, t + (s.dur ?? 2)); }
    if (s.burn) { e.burn = Math.max(e.burn, s.burn * (1 + this.mod('burn'))); e.burnUntil = Math.max(e.burnUntil, t + (s.dur ?? 3)); }
    if (s.stun) e.stunUntil = Math.max(e.stunUntil, t + s.stun);
    if (s.mark) { e.markUntil = Math.max(e.markUntil, t + (s.dur ?? 3)); }
    if (s.poison) { e.poison = Math.min(12, (e.poison || 0) + s.poison); e.poisonUntil = t + 5; this.statusFx(e, 'poison'); }
    if (s.bleed) { e.bleed = Math.min(20, (e.bleed || 0) + s.bleed); e.bleedUntil = t + 5; this.statusFx(e, 'bleed'); }
    if (s.weak) { e.weak = Math.max(t < e.weakUntil ? e.weak : 0, Math.min(0.9, s.weak)); e.weakUntil = Math.max(e.weakUntil, t + (s.dur ?? 4)); }
    if (s.curse) { e.curseUntil = Math.max(e.curseUntil, t + (s.dur ?? (typeof s.curse === 'number' && s.curse > 1 ? s.curse : 4))); this.statusFx(e, 'curse'); }
    if (s.knock) { const d = Math.hypot(e.x, e.z) || 1; e.x += (e.x / d) * s.knock; e.z += (e.z / d) * s.knock; }
  }
  /** Emit a throttled status effect event for the renderer (at most ~2 per second per kind per enemy). */
  statusFx(e, kind) { const t = this.run.t, f = e.fxT || (e.fxT = {}); if ((f[kind] || 0) > t) return; f[kind] = t + 0.5; this.emit({ type: 'status', x: e.x, z: e.z, kind }); }
  /** Damage an enemy. src is a piece (or null). opts: color, pierceArmor, dot (no hit hook / lifesteal), silent (no hit event), noHook. */
  damageEnemy(e, dmg, src, opts = {}) {
    if (e.dead) return;
    const t = this.run.t;
    if (e.markUntil > t) dmg *= 1.3;
    if (e.curseUntil > t) dmg *= 1.2;
    if (e.bleed > 0 && e.bleedUntil > t) dmg *= 1 + 0.03 * e.bleed;
    if (!opts.dot && !opts.noHook) dmg *= this.fireMul('enemyDamage', e, dmg, src);
    if (e.def.armor && !opts.pierceArmor) dmg *= (1 - e.def.armor);
    const raw = dmg;
    if (e.shield > 0) { const a = Math.min(e.shield, dmg); e.shield -= a; dmg -= a; }
    e.hp -= dmg; e.hitT = t;
    if (!opts.silent) this.emit({ type: 'hit', x: e.x, z: e.z, dmg, color: opts.color });
    if (src?.def.onHitEnemy) src.def.onHitEnemy(this, src, e, dmg);
    if (!opts.dot && !opts.noHook) {
      const ls = this.mod('lifesteal'); if (ls > 0) this.healKing(raw * ls, true);
      this.fire('hit', e, dmg, src || null);
    }
    if (e.hp <= 0) this.killEnemy(e, src);
  }
  killEnemy(e, src) {
    if (e.dead) return; e.dead = true;
    const paid = this.meta.paid || (this.meta.paid = {}), first = e.slot != null && !paid[e.slot]; if (first) paid[e.slot] = 1;
    let b = 0;
    if (e.slot != null && first) { const raw = e.gold * (this.run.t >= this.target() ? GOLD.late : 1) * (1 + this.mod('goldKill')) + (this.meta.carry || 0); b = Math.floor(raw); this.meta.carry = raw - b; }
    this.run.loot += b; this.run.kills++; this.meta.gold += b; this.meta.totalKills++;
    this.emit({ type: 'die', x: e.x, z: e.z, def: e.defId, color: e.def.vis?.color, big: (e.def.tier || 1) >= 6 });
    if (e.def.onDeath) e.def.onDeath(this, e);
    if (src?.def.onKill) src.def.onKill(this, src, e);
    this.fire('kill', e, src || null);
  }
  damagePiece(p, dmg, src) {
    if (p.dead) return;
    const t = this.run.t; p.hitT = t;
    if (src && src.defId !== undefined && src.weakUntil > t) dmg *= 1 - src.weak;
    if (p.def.onDamaged) dmg = p.def.onDamaged(this, p, src, dmg) ?? dmg;
    const armor = (p.def.stats?.armor ? this.stat(p, 'armor') : 0) + (p.armorAdd || 0); if (armor > 0 && dmg > 0) dmg = Math.max(1, dmg - armor); // armor is flat, every hit still does 1
    p.hp -= dmg;
    this.emit({ type: 'phit', x: p.x, z: p.z, dmg });
    if (p.hp <= 0) { p.dead = true; this.run.deadUids.add(p.uid); this.emit({ type: 'pdie', x: p.x, z: p.z, uid: p.uid }); this.recompute(); this.fire('pieceLost', p); }
  }
  healPiece(p, amt) { p.hp = Math.min(p.maxHp, p.hp + amt * (this.data.healScale ?? 1)); }
  damageKing(dmg, src) {
    const k = this.run.king; if (this.run.over || this.run.invuln) return;
    const isE = src && src.defId !== undefined;
    if (isE && src.weakUntil > this.run.t) dmg *= 1 - src.weak;
    dmg = this.fireChain('kingHit', dmg, src || null); if (!(dmg > 0)) return;
    if (isE && src.def.ai !== 'ranged') { const th = this.mod('thorns'); if (th > 0) this.damageEnemy(src, th, null, { pierceArmor: true, dot: true, color: 0xcfcfcf }); }
    dmg *= (1 - Math.min(0.8, k.armor + (this.run.dyn.kingArmor || 0)));
    if (k.shield > 0) { const a = Math.min(k.shield, dmg); k.shield -= a; dmg -= a; this.emit({ type: 'shield', x: 0, z: 0 }); }
    if (k.flat && dmg > 0) dmg = Math.max(1, dmg - k.flat);
    k.hp -= dmg; k.hitT = this.run.t; if (dmg > 0) this.emit({ type: 'khit', x: 0, z: 0, dmg });
    if (dmg > 0) this.fire('kingHurt', dmg, src || null);
    if (k.hp <= 0) { k.hp = 0; this.run.over = true; this.run.failed = true; this.emit({ type: 'kingdead' }); }
  }
  /** Fire a projectile. side 'p' (player) hits enemies on the way; side 'e' flies to (tx,tz) and hits what is there. */
  shoot(o) {
    const dx = o.tx - o.x, dz = o.tz - o.z, d = Math.hypot(dx, dz) || 1, sp = o.speed || 12;
    this.run.projs.push({ side: o.side || 'p', x: o.x, z: o.z, vx: dx / d * sp, vz: dz / d * sp, tx: o.tx, tz: o.tz, dmg: o.dmg, splash: o.splash || 0, pierce: o.pierce || 0, life: o.life ?? (d / sp + 0.6), color: o.color || 0xffffff, src: o.src || null, status: o.status || null, hit: new Set(), kind: o.kind || 'bolt', hitKing: !!o.hitKing, chain: o.chain || 0, ff: !!o.ff });
  }

  // ---------- board / meta ----------
  /** Cells a piece of type id occupies when anchored at (q,r) facing rot. */
  footprint(id, q, r, rot = 0) { const sh = this.data.pieces[id]?.shape || [[0, 0]]; return sh.map(o => { const [a, b] = rotOff(o, rot); return { q: q + a, r: r + b }; }); }
  cellsOf(l) { return this.footprint(l.id, l.q, l.r, l.rot); }
  occMap() { const m = new Map(); for (const l of this.meta.layout) for (const c of this.cellsOf(l)) m.set(H.key(c.q, c.r), l); return m; }
  inLayout(q, r) { for (const l of this.meta.layout) for (const c of this.cellsOf(l)) if (c.q === q && c.r === r) return l; return undefined; }
  /** Tiles: the six next to the king are free; every other tile is bought (5, 7, 9... gold) next to a tile you already own. */
  owns(q, r) { if (this.allTiles) return H.hexDist(q, r) <= H.BOARD_R; if (H.hexDist(q, r) > H.BOARD_R) return false; if (H.hexDist(q, r) <= 1) return true; const t = this.meta.tiles; return !!t && t.includes(H.key(q, r)); }
  tileCost() { return 5 + 2 * (this.meta.tiles?.length || 0); }
  canBuyTile(q, r) { if (this.owns(q, r) || H.hexDist(q, r) > H.BOARD_R) return false; for (const [dq, dr] of H.DIRS) if (this.owns(q + dq, r + dr)) return true; return false; }
  buyTile(q, r) {
    this.err = ''; if (!this.editable()) { this.err = 'Locked during the fight'; return false; }
    if (!this.canBuyTile(q, r)) { this.err = 'Tiles must touch ground you own'; return false; }
    const c = this.tileCost(); if (this.meta.gold < c) { this.err = `A tile costs ${c} gold`; return false; }
    this.meta.gold -= c; (this.meta.tiles ||= []).push(H.key(q, r)); this.recompute(); return true;
  }
  cellFree(q, r) { return this.owns(q, r) && !(q === 0 && r === 0) && !this.inLayout(q, r); }
  /** Can a piece of type id sit at anchor (q,r) facing rot? (ignoring the piece exceptUid, e.g. itself) */
  footprintFree(id, q, r, rot, exceptUid, occ = this.occMap()) {
    for (const c of this.footprint(id, q, r, rot)) { if (!this.owns(c.q, c.r) || (c.q === 0 && c.r === 0)) return false; const o = occ.get(H.key(c.q, c.r)); if (o && o.uid !== exceptUid) return false; }
    return true;
  }
  priceOf(id) { if (this.data.pieces[id]?.relic) return 0; const c = this.data.pieces[id]?.cost ?? 10, cm = this.mod('costMul'); return cm ? Math.max(1, Math.round(c * (1 + cm))) : c; }
  upgradeCost(l) { return Math.ceil(this.priceOf(l.id) * 0.7 * l.lvl) + 4; }
  /** What a piece is worth: the gold put into it, or its list price if it came free (starting pieces, things the ground grew). */
  paid(l) { return l.inv || this.priceOf(l.id); }
  /** Everything sells for half. */
  sellValue(l) { const d = this.data.pieces[l.id]; if (d?.coin) return l.worth || 1; if (d?.relic) return 0; return Math.floor(this.paid(l) * (0.5 + this.mod('sellRate'))); }
  shopSlots() { return Math.max(1, Math.min(8, 5 + Math.round(this.mod('shopSlots')))); }
  /** Reroll price: starts at 2 each round and rises by 3 with every reroll in that round (2, 5, 8...). */
  rerollCost() { return Math.max(0, GOLD.reroll + GOLD.rerollStep * (this.meta.rolls || 0) + this.mod('rerollCost')); }
  /** Held shop slots survive rerolls (and new rounds) until bought. */
  toggleKeep(i) { const m = this.meta; if (!m.shop[i]) return false; m.keep = m.keep || []; m.keep[i] = !m.keep[i]; return true; }
  /** Shop weight of a piece def this round (0 = not offered). */
  shopWeight(d) {
    const m = this.meta, rar = d.rarity || 0;
    if (d.kingOnly && d.kingOnly !== m.king) return 0;
    if (m.round < (d.minRound ?? (rar >= 1 && !d.kingOnly ? 3 * rar : 0))) return 0;
    let w = rar === 0 ? 1 : Math.max(0.15, Math.min(1.5, 0.4 + 0.12 * (m.round - 3 * rar))) * (1 + this.mod('luck'));
    const fav = this.kings[m.king]?.favors; if (fav && d.tags?.some(t => fav.includes(t))) w *= 2;
    if (d.kingOnly) w *= 2.5;
    if (d.food && m.king === 'hungry') w *= 3; // his larder is always full
    return w;
  }
  rollShop(first) {
    const m = this.meta; const rng = makeRng(m.round * 977 + m.rolls * 31 + 7);
    const pool = []; for (const [id, d] of Object.entries(this.data.pieces)) if (d.shop) { const w = this.shopWeight(d); if (w > 0) pool.push({ id, w }); }
    const pick = []; const keep = m.keep || (m.keep = []);
    for (let i = 0; i < this.shopSlots(); i++) { if (keep[i] && m.shop[i]) { pick[i] = m.shop[i]; const k = pool.findIndex(c => c.id === m.shop[i]); if (k >= 0) pool.splice(k, 1); } else keep[i] = false; }
    for (let i = 0, n = this.shopSlots(); i < n && pool.length; i++) { if (pick[i]) continue; let tot = 0; for (const c of pool) tot += c.w; let x = rng() * tot, k = 0; for (; k < pool.length - 1; k++) { x -= pool[k].w; if (x < 0) break; } pick[i] = pool.splice(k, 1)[0].id; }
    m.shop = Array.from(pick, (x) => x || null); this.syncRelics(); this.fire('shop', m.shop);
  }
  /** Owned relics not yet on the board sit in extra, free shop slots after the normal ones. */
  syncRelics() {
    const m = this.meta, n = this.shopSlots(), P = this.data.pieces;
    const base = m.shop.slice(0, n).map(x => (x && P[x]?.relic ? null : x));
    const loose = m.relics.map(r => 'relic_' + r.id).filter(id => P[id] && !m.layout.some(l => l.id === id));
    if (loose.length) while (base.length < n) base.push(null);
    m.shop = [...base, ...loose];
  }
  reroll() { const c = this.rerollCost(); if (this.meta.gold < c || !this.editable()) return false; this.meta.gold -= c; this.meta.rolls++; this.rollShop(); return true; }
  outwardRot(q, r) { const x = H.cellX(q, r), z = H.cellZ(q, r); return ((Math.round(Math.atan2(z, x) / (Math.PI / 3)) % 6) + 6) % 6; }
  /** Best anchor+rotation for a new piece of type id near world point (gx,gz) (default: next to the king). Tries the outward facing first. */
  autoCell(gx = 0, gz = 0, id = null) {
    const occ = this.occMap(); let best = null, bd = 1e9;
    for (const c of H.allCells()) { if (!this.owns(c.q, c.r)) continue;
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
    for (const c of fp) for (const rel of sides) { const [dq, dr] = H.DIRS[(rel + rot) % 6], nq = c.q + dq, nr = c.r + dr, k = H.key(nq, nr); if (own.has(k) || seen.has(k) || !this.owns(nq, nr) || (nq === 0 && nr === 0)) continue; seen.add(k); out.push({ q: nq, r: nr }); }
    return out;
  }
  /** Where a new piece of type id would land if dropped on anchor (q,r) (tries rotations, outward first), else near world point (gx,gz). null = no room. */
  placementFor(id, q, r, rot, gx, gz) {
    if (q != null && this.owns(q, r)) { const rr = rot ?? this.outwardRot(q, r); for (const dr of rot != null ? [0] : [0, 1, 5, 2, 4, 3]) { const r2 = (rr + dr) % 6; if (this.footprintFree(id, q, r, r2)) return { q, r, rot: r2 }; } }
    return this.autoCell(gx, gz, id);
  }
  /** The six hexes around the king that hold nothing. */
  emptyRing() { const occ = this.occMap(); return H.DIRS.map(([q, r]) => ({ q, r })).filter(c => this.owns(c.q, c.r) && !occ.has(H.key(c.q, c.r))); }
  /** The king's ground power, if it is of `type`. */
  power(type) { const p = this.kings[this.meta.king]?.power; return p && p.type === type ? p : null; }
  grow(id, c, extra = {}) { const l = { uid: this.meta.uidN++, id, q: c.q, r: c.r, rot: this.outwardRot(c.q, c.r), lvl: 1, inv: 0, ground: true, ...extra }; this.meta.layout.push(l); return l; } // ground: it grew by itself
  spawnByKing(id) { const free = this.emptyRing(); if (!free.length || !this.data.pieces[id]) return null; return this.grow(id, free[Math.floor(this.rand() * free.length)]); }
  spawnBeside(p, id) {
    if (!this.data.pieces[id]) return null; const occ = this.occMap(), free = [];
    for (const c of p.cells) for (const [dq, dr] of H.DIRS) { const q = c.q + dq, r = c.r + dr; if (this.owns(q, r) && !(q === 0 && r === 0) && !occ.has(H.key(q, r))) free.push({ q, r }); }
    return free.length ? this.grow(id, free[Math.floor(this.rand() * free.length)]) : null;
  }
  /** Raise a tombstone on every empty hex around a necromancer. Returns how many rose. */
  fillGraves() { if (!this.power('graves')) return 0; const free = this.emptyRing(); for (const c of free) this.grow('tombstone', c, { tomb: 0 }); return free.length; }
  /** What the ground does between fights (deterministic per run and round). */
  tendGround() {
    const m = this.meta, rng = makeRng(Game.hash(`ground|${m.seed}|${m.king}|${m.round}`));
    if (this.power('coins')) for (const l of m.layout) if (this.data.pieces[l.id]?.coin && rng() < 0.5) l.worth = Math.min(COIN_MAX, (l.worth || 1) * 2);
    const sprout = this.power('sprout'), coins = this.power('coins');
    for (const c of this.emptyRing()) {
      if (sprout && rng() < sprout.per) this.grow('sapling', c);
      else if (coins && rng() < coins.per) this.grow('fortune_coin', c, { worth: 1 });
    }
    this.fillGraves();
  }
  /** Buy shop offer i and put it at anchor (q,r) (or the best spot near (gx,gz) if missing/blocked). Returns the layout piece or null (see this.err). */
  buy(i, q, r, rot, gx, gz) {
    this.err = '';
    if (!this.editable()) { this.err = 'Locked during the fight'; return null; }
    const id = this.meta.shop[i]; if (!id) { this.err = 'Sold'; return null; }
    const c = this.priceOf(id); if (this.meta.gold < c) { this.err = 'Not enough gold'; return null; }
    const spot = this.placementFor(id, q, r, rot, gx, gz);
    if (!spot) { this.err = 'No room on the board for that'; return null; }
    this.meta.gold -= c; this.meta.shop[i] = null; if (this.meta.keep) this.meta.keep[i] = false;
    const l = { uid: this.meta.uidN++, id, q: spot.q, r: spot.r, rot: spot.rot, lvl: 1, inv: c };
    this.meta.layout.push(l); if (this.data.pieces[id].relic) this.rebuildOwners(); this.recompute(); return l;
  }
  move(uid, q, r) {
    this.err = '';
    if (!this.editable()) return null;
    const l = this.meta.layout.find(x => x.uid === uid); if (!l || !this.owns(q, r) || (q === 0 && r === 0)) return null;
    const o = this.inLayout(q, r);
    if (this.fixed(l) || (o && o !== l && this.fixed(o))) { this.err = 'Tombstones cannot be moved. Sell it to free the hex.'; return null; }
    if (o && o !== l && this.cellsOf(o).length === 1 && this.cellsOf(l).length === 1) { o.q = l.q; o.r = l.r; l.q = q; l.r = r; this.recompute(); return l; }
    if (!this.footprintFree(l.id, q, r, l.rot, l.uid)) { this.err = 'Not enough room there'; return null; }
    l.q = q; l.r = r; this.recompute(); return l;
  }
  /** Tombstones stay where they rose. They can still be sold. */
  fixed(l) { return !!this.data.pieces[l.id]?.grave; }
  rotate(uid, d = 1) {
    this.err = ''; if (!this.editable()) return false; const l = this.meta.layout.find(x => x.uid === uid); if (!l) return false;
    const nr = (l.rot + d + 6) % 6; if (!this.footprintFree(l.id, l.q, l.r, nr, l.uid)) { this.err = 'No room to turn it'; return false; }
    l.rot = nr; this.recompute(); return true;
  }
  upgrade(uid) { if (!this.editable()) return false; const l = this.meta.layout.find(x => x.uid === uid); if (!l || l.lvl >= 3 || this.data.pieces[l.id]?.relic) return false; const c = this.upgradeCost(l); if (this.meta.gold < c) return false; this.meta.gold -= c; l.inv = this.paid(l) + c; l.lvl++; this.recompute(); const p = this.run.pieces.find(x => x.uid === uid); if (p) p.hp = p.maxHp; this.emit({ type: 'upgrade', x: p?.x, z: p?.z }); return true; }
  sell(uid) { if (!this.editable()) return false; const i = this.meta.layout.findIndex(x => x.uid === uid); if (i < 0) return false; const relic = this.data.pieces[this.meta.layout[i].id]?.relic; this.meta.gold += this.sellValue(this.meta.layout[i]); this.meta.layout.splice(i, 1); if (relic) { this.rebuildOwners(); this.syncRelics(); } this.recompute(); return true; }
  /** True if a and b appear together in some recipe (2 or more ingredients). */
  isPartner(a, b) { return !!this.partnerMap.get(a)?.has(b); }
  recipeFor(a, b) { return this.recipeMap.get([a, b].sort().join('|')) || null; }
  /** Where the fused piece `out` of the ingredient pieces `group` would sit. Needs room: its footprint must fit on the old footprints plus free cells. */
  fitFusion(group, out, occ) {
    const l = group[0], U = new Set(group.flatMap(g => this.cellsOf(g)).map(c => H.key(c.q, c.r)));
    const ok = (c) => this.owns(c.q, c.r) && !(c.q === 0 && c.r === 0) && (!occ.has(H.key(c.q, c.r)) || U.has(H.key(c.q, c.r)));
    let best = null, bs = -1e9;
    for (let k = 0; k < 6; k++) for (const a of H.allCells().filter(c => this.owns(c.q, c.r))) {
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
      a.inv = this.paid(a) + others.reduce((t, o) => t + this.paid(o), 0); /* before a.id changes */ a.id = c.out; a.q = c.q; a.r = c.r; a.rot = c.rot; a.lvl = Math.max(a.lvl, ...others.map(o => o.lvl)); 
      for (const o of others) for (const k in o.food || {}) a.food = { ...a.food, [k]: (a.food?.[k] || 0) + o.food[k] }; // eaten food carries into the fusion
      delete a.worth;
      res.push({ uid: a.uid, id: c.out, q: a.q, r: a.r });
    }
    if (res.length) { this.recompute(); for (const r of res) { this.emit({ type: 'combine', x: H.cellX(r.q, r.r), z: H.cellZ(r.q, r.r), id: r.id, uid: r.uid }); this.fire('fuse', r.id); } }
    return res;
  }

  /** Rebuild runtime pieces + adjacency from the layout. Keeps hp of surviving pieces. */
  recompute() {
    const run = this.run; const old = new Map(run.pieces.map(p => [p.uid, p]));
    const pieces = [];
    for (const l of [...this.meta.layout, ...(run.summons || [])]) {
      if (run.deadUids.has(l.uid)) continue;
      const def = this.data.pieces[l.id]; let p = old.get(l.uid);
      const fresh = !p || p.id !== l.id;
      if (fresh) p = { uid: l.uid, cd: 0, mem: {}, hitT: -9, dead: false, hp: 1 };
      const cells = this.cellsOf(l).map(c => ({ q: c.q, r: c.r, x: H.cellX(c.q, c.r), z: H.cellZ(c.q, c.r) }));
      Object.assign(p, { id: l.id, def, q: l.q, r: l.r, rot: l.rot, lvl: l.lvl, cells, x: cells.reduce((a, c) => a + c.x, 0) / cells.length, z: cells.reduce((a, c) => a + c.z, 0) / cells.length, buffs: {}, nbrs: [], ring1: !l.summon && cells.some(c => H.hexDist(c.q, c.r) === 1), solid: !!def.solid, summon: !!l.summon, grave: l.summon ? l.grave || 0 : l.tomb || 0 });
      const ox = fresh ? 0 : (p.ox || 0), oz = fresh ? 0 : (p.oz || 0); p.hx = p.x; p.hz = p.z; p.ox = ox; p.oz = oz;
      if (ox || oz) { for (const c of p.cells) { c.x += ox; c.z += oz; } p.x += ox; p.z += oz; }
      p.mobile = def.attack?.type === 'melee'; // every melee unit walks, long reach included
      p.zr = def.leash ?? LEASH.zone; const fa = H.dirAngle(l.rot); p.zx = p.hx + Math.cos(fa) * p.zr * 0.4; p.zz = p.hz + Math.sin(fa) * p.zr * 0.4; // zone: circle shifted forward
      p._fresh = fresh; pieces.push(p);
    }
    const at = new Map(); for (const p of pieces) if (!p.summon) for (const c of p.cells) at.set(H.key(c.q, c.r), p);
    for (const p of pieces) { if (p.summon) continue; const seen = new Map(); for (const c of p.cells) for (let d = 0; d < 6; d++) { const n = at.get(H.key(c.q + H.DIRS[d][0], c.r + H.DIRS[d][1])); if (!n || n === p) continue; let e = seen.get(n); if (!e) { e = { p: n, dir: d, dirs: [] }; seen.set(n, e); p.nbrs.push(e); } e.dirs.push(d); } }
    // adjacency buffs: giver.def.adj = { to:'all'|'front'|..., stats:{dmg:.25}, kinds?:[...], ids?:[...], tags?:[...] }
    const kb = { regen: 0, shield: 0, shieldRegen: 0, armor: 0, dmg: 0 };
    for (const g of pieces) {
      const a = g.def.adj;
      if (a) { const sides = SIDES[a.to || 'all']; const lvlMul = (1 + 0.35 * (g.lvl - 1)) * this.researchEffect(g);
        for (const { p: n, dirs } of g.nbrs) { if (!dirs.some(dir => sides.includes(((dir - g.rot) % 6 + 6) % 6))) continue;
          if (a.kinds && !a.kinds.includes(n.def.kind)) continue; if (a.ids && !a.ids.includes(n.id)) continue; if (a.tags && !(n.def.tags || []).some(t => a.tags.includes(t))) continue;
          for (const k in a.stats) n.buffs[k] = (n.buffs[k] || 0) + a.stats[k] * lvlMul; } }
      if (g.ring1 && g.def.kingBuff) { const b = g.def.kingBuff, m = (1 + 0.35 * (g.lvl - 1)) * this.researchEffect(g); for (const k in b) kb[k] = (kb[k] || 0) + b[k] * m; }
    }
    // adjScale: [{per, give, stats}] — every piece tagged `give` gains stats for each `per`-tagged piece touching this one
    for (const g of pieces) for (const s of g.def.adjScale || []) {
      const n = g.nbrs.filter(e => e.p.def.tags?.includes(s.per)).length; if (!n) continue;
      for (const p of pieces) if (p !== g && p.def.tags?.includes(s.give)) for (const k in s.stats) p.buffs[k] = (p.buffs[k] || 0) + s.stats[k] * n * (1 + 0.35 * (g.lvl - 1));
    }
    // food: portions eaten for good (stored on the layout entry) plus portions shared by neighbouring trees
    for (const p of pieces) {
      const have = { ...(this.meta.layout.find(l => l.uid === p.uid)?.food || {}) };
      for (const { p: n } of p.nbrs) for (const k in n.def.grants || {}) have[k] = (have[k] || 0) + n.def.grants[k];
      const fx = Object.fromEntries(usableFood(p.def, have)), amt = (k) => (fx[k] || 0) * FOODS[k].per;
      p.food = fx; p.hpAdd = amt('almond'); p.moveMul = 1 + amt('banana'); p.armorAdd = amt('coconut'); p.regen = amt('avocado');
      if (fx.jaboticaba) p.buffs.dmg = (p.buffs.dmg || 0) + amt('jaboticaba');
      if (fx.coffee) p.buffs.rate = (p.buffs.rate || 0) + amt('coffee');
    }
    // tombstone levels strengthen the stone and the skeletons it raises
    for (const p of pieces) { if (p.def.speed) p.moveMul *= p.def.speed; if (p.grave) { p.buffs.hp = (p.buffs.hp || 0) + GRAVE_STEP * p.grave; p.buffs.dmg = (p.buffs.dmg || 0) + GRAVE_STEP * p.grave; } }
    // research: permanent small boosts bought with chest cards
    if (this.profile) for (const p of pieces) {
      p.research = researchLevel(this.profile, p.id, this.madeFrom); const b = researchBoost(p.def, p.research);
      for (const k of ['dmg', 'rate', 'hp']) if (b[k]) p.buffs[k] = (p.buffs[k] || 0) + b[k];
      if (b.armor) p.armorAdd += b.armor;
    }
    // perAdj: gain stats per adjacent piece carrying a tag; tag mods and global mods from king/relics/boons
    const tm = this._tagMods, gm = this._mods;
    for (const p of pieces) {
      const pa = p.def.perAdj; if (pa) { const lm = 1 + 0.35 * (p.lvl - 1); for (const a of (Array.isArray(pa) ? pa : [pa])) { const n = Math.min(a.max ?? 99, this.tagCount(p, a.tag)); if (n) for (const k in a.stats) p.buffs[k] = (p.buffs[k] || 0) + a.stats[k] * n * lm; } }
      for (const tag of p.def.tags || []) { const t = tm[tag]; if (t) for (const k in t) p.buffs[k] = (p.buffs[k] || 0) + t[k]; }
      for (const k of ['dmg', 'rate', 'hp', 'range']) if (gm[k]) p.buffs[k] = (p.buffs[k] || 0) + gm[k];
    }
    for (const p of pieces) { p.maxHp = (this.stat(p, 'hp') || 1) + (p.hpAdd || 0); if (p._fresh) p.hp = p.maxHp; else p.hp = Math.min(p.hp, p.maxHp); if (p.def.onPlace && p._fresh) p.def.onPlace(this, p); }
    run.pieces = pieces; run.kb = kb;
    // A king with `mana` has exactly that much, plus pieces that explicitly add to the pool.
    const km = this.kings[this.meta.king]?.mana;
    let pool = km ?? BASE_MANA, regen = 1;
    for (const p of pieces) { const lm = 1 + 0.25 * (p.lvl - 1); pool += (p.def.pool ?? (km != null ? 0 : 2 + (p.def.tier || 1))) * lm; regen += (p.def.manaRegen || 0) * lm; }
    pool += this._mods.manaPool || 0; regen += this._mods.manaRegen || 0;
    const open = this.emptyRing().length, belly = this.meta.belly || {}, ate = belly.food || {};
    regen += (this.power('mana')?.per || 0) * open + 0.2 * (ate.banana || 0);
    run.poisonUp = (this.power('poison')?.per || 0) * open;
    run.maxMana = pool; run.manaRegen = regen + pool * 0.012;
    run.mana = run.t === 0 ? pool : Math.min(run.mana ?? pool, pool);
    const k = run.king, kd = this.kings[this.meta.king];
    k.baseHp = (kd?.hp ?? 100) + (this._mods.kingHp || 0) + (belly.hp || 0) + FOODS.almond.per * (ate.almond || 0);
    /* what the Hungry King has eaten */ k.flat = ate.coconut || 0; k.regen = 0.003 * (ate.avocado || 0); k.dmgUp = FOODS.jaboticaba.per * (ate.jaboticaba || 0); k.rateUp = FOODS.coffee.per * (ate.coffee || 0); 
    if (run.t === 0) { k.maxHp = k.baseHp + (k.dynHp || 0); k.hp = Math.max(1, k.maxHp - (this.meta.wound || 0)); } // wounds carry over between rounds
    k.armor = kb.armor + (this._mods.kingArmor || 0); k.shieldMax = kb.shield; if (k.shield > k.shieldMax) k.shield = k.shieldMax;
  }

  // ---------- kings, relics, boons ----------
  kingDef() { return this.kings[this.meta.king] || null; }
  /** Every king as {id, ...def, unlocked}. */
  kingList() { const b = this.meta.best.round || 1; return Object.entries(this.kings).map(([id, d]) => ({ ...d, id, unlocked: (d.unlock || 0) <= b })); }
  /** Kings the player may pick now (array of {id, ...def}). */
  unlockedKings() { return this.kingList().filter(k => k.unlocked); }
  /** Pick the king (only when meta.king is null). Resets the board, sets gold and free starting pieces. `seed` fixes where waves come from for this whole run. */
  chooseKing(id, seed) {
    const m = this.meta, d = this.kings[id]; this.err = '';
    if (m.king != null || !d || (d.unlock || 0) > (m.best.round || 1)) { this.err = 'Cannot choose that king'; return false; }
    m.king = id; m.gold = d.startGold ?? GOLD.start; m.round = 1; m.layout = []; m.bench = []; m.uidN = 1; m.rolls = 0; m.relics = []; m.boons = []; m.offer = null; m.souls = 0; m.paid = {}; m.carry = 0; m.tiles = []; m.won = false; m.wound = 0; m.belly = null; m.seed = seed ?? (m.best.runs || 1);
    this.rebuildOwners();
    for (const sp of d.start || []) {
      if (!this.data.pieces[sp.id]) continue; let spot = { q: sp.q, r: sp.r, rot: sp.rot || 0 };
      if (!this.footprintFree(sp.id, spot.q, spot.r, spot.rot)) spot = this.autoCell(0, 0, sp.id); if (!spot) continue;
      m.layout.push({ uid: m.uidN++, id: sp.id, q: spot.q, r: spot.r, rot: spot.rot, lvl: sp.q_lvl || 1, inv: 0 });
    }
    if (d.power?.type === 'graves') this.tendGround(); // the graves are already there when the run begins
    this.newRun(); this.rollShop(); this.emit({ type: 'king', id });
    return true;
  }
  offerPending() { return !!this.meta.offer; }
  static hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  /** Deterministic 3 choices from (type, round, king, owned, salt). */
  offerChoices(type, salt = 0, exclude = []) {
    const m = this.meta, src = type === 'relic' ? this.relics : this.boons;
    let ids = Object.keys(src).filter(id => { const d = src[id]; if (d.only && d.only !== m.king) return false; if (type === 'relic') return !m.relics.some(r => r.id === id); const o = m.boons.find(b => b.id === id); return !o || o.lvl < (d.maxLvl ?? 3); });
    if (exclude.length) { const f = ids.filter(id => !exclude.includes(id)); if (f.length >= Math.min(3, ids.length)) ids = f; }
    const owned = (type === 'relic' ? m.relics.map(r => r.id) : m.boons.map(b => b.id + b.lvl)).join(',');
    const rng = makeRng(Game.hash(`${type}|${m.round}|${m.king}|${owned}|${salt}`));
    const fav = this.kingDef?.()?.favors || [];
    const pool = ids.map(id => { const d = src[id], rar = d.rarity || 0; let w = type === 'relic' ? (rar <= 1 + m.round / 3 ? 1 : 0.3) : 1; if (fav.length && (d.tags || []).some(t => fav.includes(t))) w *= 2.5; if (d.only && d.only === m.king) w *= 2; return { id, w }; });
    const out = [];
    while (out.length < 3 && pool.length) { let tot = 0; for (const c of pool) tot += c.w; let x = rng() * tot, k = 0; for (; k < pool.length - 1; k++) { x -= pool[k].w; if (x < 0) break; } out.push(pool.splice(k, 1)[0].id); }
    return out;
  }
  makeOffer(type) { const choices = this.offerChoices(type); if (!choices.length) { this.meta.offer = null; return null; } this.meta.offer = { type, choices, rerolled: false, round: this.meta.round }; return this.meta.offer; }
  pickOffer(i) {
    const m = this.meta, o = m.offer; if (!o) return false; const id = o.choices[i]; if (!id) return false;
    if (o.type === 'relic') m.relics.push({ id }); else { const b = m.boons.find(x => x.id === id); if (b) b.lvl++; else m.boons.push({ id, lvl: 1 }); }
    m.offer = null; this.rebuildOwners(); this.newRun(); this.syncRelics();
    const own = (o.type === 'relic' ? this._relics : this._boons).find(x => x.id === id); const f = own?.def.hooks?.acquire; if (f) f(this, own);
    this.emit({ type: 'pick', kind: o.type, id }); return true;
  }
  rerollOffer() {
    const m = this.meta, o = m.offer; if (!o || o.rerolled || m.gold < 15) return false;
    m.gold -= 15; const choices = this.offerChoices(o.type, 1, o.choices); o.rerolled = true; if (choices.length) o.choices = choices; return true;
  }

  exportMeta() { return JSON.parse(JSON.stringify(this.meta)); }
  importMeta(m) {
    m = { ...m }; if (m.bench?.length) { m.gold = (m.gold || 0) + m.bench.reduce((a, b) => a + Math.floor(b.inv * 0.7), 0); } m.bench = [];
    this.meta = Object.assign(this.freshMeta(GOLD.start, { round: 1, t: 0, runs: 1 }), m);
    const M = this.meta; if (!this.kings[M.king]) M.king = null;
    if (!Array.isArray(m.tiles)) { M.tiles = []; for (const l of M.layout || []) for (const c of this.cellsOf(l)) if (H.hexDist(c.q, c.r) > 1 && H.hexDist(c.q, c.r) <= H.BOARD_R && !M.tiles.includes(H.key(c.q, c.r))) M.tiles.push(H.key(c.q, c.r)); } // old saves keep the ground they built on
    M.tiles = M.tiles.filter(k => typeof k === 'string');
    M.relics = (Array.isArray(M.relics) ? M.relics : []).filter((r, i, a) => r && this.relics[r.id] && a.findIndex(x => x.id === r.id) === i).map(r => ({ id: r.id }));
    M.boons = (Array.isArray(M.boons) ? M.boons : []).filter((b, i, a) => b && this.boons[b.id] && a.findIndex(x => x.id === b.id) === i).map(b => ({ id: b.id, lvl: Math.max(1, Math.min(this.boons[b.id].maxLvl ?? 3, b.lvl | 0 || 1)) }));
    if (M.offer) { const src = M.offer.type === 'relic' ? this.relics : this.boons; const ch = (M.offer.choices || []).filter(id => src[id]); M.offer = (M.offer.type === 'relic' || M.offer.type === 'boon') && ch.length && M.king != null ? { type: M.offer.type, choices: ch, rerolled: !!M.offer.rerolled, round: M.offer.round ?? M.round } : null; }
    // drop pieces whose footprint no longer fits (older saves / changed shapes): refund 70%
    const occ = new Map(), keep = [];
    for (const l of this.meta.layout) { if (!this.data.pieces[l.id]) continue; const fp = this.cellsOf(l); if (fp.every(c => this.owns(c.q, c.r) && !(c.q === 0 && c.r === 0) && !occ.has(H.key(c.q, c.r)))) { for (const c of fp) occ.set(H.key(c.q, c.r), 1); keep.push(l); } else this.meta.gold += Math.floor(l.inv * 0.7); }
    this.meta.layout = keep; this.syncRelics(); this.newRun();
  }

  // ---------- run ----------
  newRun() {
    this.rebuildOwners();
    this.run = { t: 0, tick: 0, rng: makeRng(424242), king: { hp: 100, maxHp: 100, shield: 0, shieldMax: 0, armor: 0, hitT: -9, cd: 0, dynHp: 0 }, dyn: {}, heal: 0, mana: 0, maxMana: BASE_MANA, manaRegen: 1, invuln: false, enemies: [], projs: [], pieces: [], deadUids: new Set(), nextId: 1, spawnIdx: 0, loot: 0, kills: 0, over: false, failed: false, frames: [], kb: {}, finished: false };
    this.recompute();
    const tl = this.data.timeline; while (this.run.spawnIdx < tl.length && tl[this.run.spawnIdx].t <= 0) { const i = this.run.spawnIdx++; this.spawn(tl[i], i); } // opening wave is already in view before Start
    this.run.frames.push(this.frame());
  }
  /** Enemy type counts in this round's timeline before the target time: [{id, n}] in order of first appearance. */
  preview() {
    const T = this.target(), c = this._pv; if (c && c.T === T && c.tl === this.data.timeline) return c.out.map(x => ({ ...x }));
    const cnt = new Map(); for (const s of this.data.timeline) { if (s.t >= T) break; cnt.set(s.id, (cnt.get(s.id) || 0) + 1); }
    const out = [...cnt].map(([id, n]) => ({ id, n })); this._pv = { T, tl: this.data.timeline, out }; return out.map(x => ({ ...x }));
  }
  /** Hourglass pressed (or king fell). Won fight: fuse combos, next round, keep gold + board. Lost fight: the whole game starts over (king select again). */
  rewind() {
    const r = this.run, m = this.meta; m.loops++; m.bestT = Math.max(m.bestT, r.t); m.best.t = Math.max(m.best.t || 0, r.t);
    const success = r.t >= this.target() && !r.failed;
    if (!success) { const reached = m.round, best = { round: Math.max(m.best.round, reached), t: m.best.t, runs: (m.best.runs || 1) + 1 }; this.meta = this.freshMeta(GOLD.start, best); this.newRun(); this.rollShop(); return { success: false, reset: true, reached, best, combos: [] }; }
    const combos = this.combineAll();
    this.fire('roundWon');
    const cleared = m.round;
    const rewards = this.profile ? awardRound(this.profile, m.king, cleared) : null;
    this.tendGround();
    const k = this.run.king;
    let healed = Math.max(0, Math.min(this.resetHeal(), k.maxHp - k.hp));
    const open = this.power('heal'); if (open) healed += Math.round(Math.max(0, k.maxHp - k.hp - healed) * Math.min(1, open.per * this.emptyRing().length));
    m.wound = Math.max(0, k.maxHp - k.hp - healed);
    m.gold += GOLD.bonusBase + GOLD.bonusPer * m.round + Math.round(this.mod('goldBonus')); // flat round-clear bonus
    if (this.target() >= MAX_T) m.won = true; else m.round++;
    m.best.round = Math.max(m.best.round, m.round);
    m.rolls = 0; this.newRun(); this.rollShop();
    let offer = null;
    if (!m.won && m.king != null) { if (cleared % 3 === 0 && Object.keys(this.relics).length) offer = this.makeOffer('relic'); else if (cleared % 3 === 2 && Object.keys(this.boons).length) offer = this.makeOffer('boon'); }
    return { success: true, reset: false, combos, offer, rewards, healed: Math.round(healed) };
  }

  step() {
    const run = this.run; if (run.over) return;
    if (run.tick === 0) { this.devour(); this.feed(); if (this.fillGraves()) this.recompute(); this.raiseDead(); } // hexes emptied while building raise a new tombstone
    run.t += DT; run.tick++; const t = run.t;
    if (run.tick === 1) this.fire('fightStart');
    // spawns
    const tl = this.data.timeline; while (run.spawnIdx < tl.length && tl[run.spawnIdx].t <= t) { const i = run.spawnIdx++; this.spawn(tl[i], i); }
    run.mana = Math.min(run.maxMana, run.mana + run.manaRegen * DT);
    this.fire('tick', DT);
    // king
    const k = run.king, kb = run.kb, kd = this.kings[this.meta.king];
    const dh = run.dyn.kingHp || 0; if (dh !== k.dynHp) { const d = dh - k.dynHp; k.maxHp += d; if (d > 0) k.hp += d; k.hp = Math.min(k.hp, k.maxHp); k.dynHp = dh; }
    if (k.shieldMax > 0) k.shield = Math.min(k.shieldMax, k.shield + (kb.shieldRegen || 1) * DT);
    k.cd -= DT; if (k.cd <= 0) { const e = this.nearestEnemy(0, 0, 3.2); if (e) { k.cd = 1 / ((kd?.zapRate ?? (1 / 0.7)) * (1 + this.mod('rate') + (k.rateUp || 0))); this.shoot({ side: 'p', x: 0, z: 0, tx: e.x, tz: e.z, dmg: (kd?.zap ?? 9) * (1 + (kb.dmg || 0) + this.mod('kingDmg') + (k.dmgUp || 0)), speed: 14, color: 0xffd34d }); } }
    if (k.regen && k.hp < k.maxHp) k.hp = Math.min(k.maxHp, k.hp + k.maxHp * k.regen * DT);
    // pieces
    for (const p of run.pieces.slice()) { if (p.dead) continue; if (p.regen && p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * p.regen * DT); this.tickPiece(p); }
    // enemies
    const cursed = []; for (const e of run.enemies) if (e.curseUntil > t) { e.hp0 = e.hp; cursed.push(e); }
    for (const e of run.enemies) if (!e.dead) this.tickEnemy(e);
    for (const e of cursed) if (!e.dead && e.hp > e.hp0) e.hp = e.hp0; // cursed enemies cannot heal
    // projectiles
    this.tickProjs();
    run.enemies = run.enemies.filter(e => !e.dead);
    if (run.tick % 6 === 0) { run.frames.push(this.frame()); }
  }
  /** The Hungry King's table: as a fight starts he eats the food beside him, and sometimes whatever else is there. */
  devour() {
    const power = this.power('devour'); if (!power) return;
    const m = this.meta, belly = m.belly || (m.belly = { hp: 0, food: {} }), gone = [];
    const share = m.layout.some(l => l.id === 'relic_golden_fork') ? 1 : 0.5;
    for (const p of this.run.pieces) {
      if (!p.ring1 || p.summon || p.def.relic) continue; // relics are never eaten
      if (p.def.food) { if (p.nbrs.some(n => n.p.def.feedOn)) continue; belly.food[p.def.food] = (belly.food[p.def.food] || 0) + 1; }
      else if (makeRng(Game.hash(`devour|${m.seed}|${m.round}|${p.uid}`))() < power.per) belly.hp += Math.max(1, Math.round(p.maxHp * share));
      else continue;
      gone.push(p); this.emit({ type: 'devour', x: p.x, z: p.z, id: p.id });
    }
    if (!gone.length) return;
    m.layout = m.layout.filter(l => !gone.some(p => p.uid === l.uid));
    this.recompute();
  }
  /** Every tombstone either raises a skeleton or grows a level. */
  raiseDead() {
    const m = this.meta, run = this.run; let changed = false;
    for (const p of run.pieces) {
      if (!p.def.grave) continue;
      const l = m.layout.find(x => x.uid === p.uid), rng = makeRng(Game.hash(`grave|${m.seed}|${m.round}|${p.uid}`)); changed = true;
      if (rng() >= 2 / 3 && (l.tomb || 0) < GRAVE_MAX) { l.tomb = (l.tomb || 0) + 1; this.emit({ type: 'upgrade', x: p.x, z: p.z }); }
      else { (run.summons || (run.summons = [])).push({ uid: 100000 + p.uid, id: 'skeleton', q: p.q, r: p.r, rot: p.rot, lvl: 1, summon: true, grave: l.tomb || 0 }); this.emit({ type: 'nova', x: p.x, z: p.z, r: 0.9, color: 0x7fffd4 }); }
    }
    if (changed) { this.recompute(); for (const p of run.pieces) p.hp = p.maxHp; }
  }
  /** As a fight starts, each food is eaten by one hero touching it (picked at random), who keeps the buff for good. */
  feed() {
    const m = this.meta, eaten = [];
    for (const f of this.run.pieces) {
      if (!f.def.food || f.nbrs.some(n => n.p.def.feedOn)) continue; // food beside a sapling is saved for it
      const heroes = f.nbrs.map(n => n.p).filter(p => p.def.kind === 'hero').sort((a, b) => a.uid - b.uid); if (!heroes.length) continue;
      const h = heroes[Math.floor(makeRng(Game.hash(`eat|${m.seed}|${m.round}|${f.uid}`))() * heroes.length)];
      const l = m.layout.find(x => x.uid === h.uid); l.food = { ...l.food, [f.def.food]: (l.food?.[f.def.food] || 0) + 1 };
      eaten.push(f.uid); this.emit({ type: 'eat', x: h.x, z: h.z, uid: h.uid, food: f.def.food });
    }
    if (!eaten.length) return;
    m.layout = m.layout.filter(l => !eaten.includes(l.uid)); this.recompute();
    for (const p of this.run.pieces) p.hp = p.maxHp;
  }
  /** How much research strengthens what a support piece gives to others (1 = not researched). */
  researchEffect(p) { return this.profile ? 1 + (researchBoost(p.def, researchLevel(this.profile, p.id, this.madeFrom)).effect || 0) : 1; }
  spawn(s, slot) {
    const def = this.data.enemies[s.id]; if (!def) return; const run = this.run;
    let base = s.ang; if (s.wv !== undefined) { const m = this.meta; base = makeRng(Game.hash(`ang|${m.seed}|${m.king}|${s.wv}`))() * Math.PI * 2 + (s.ang - s.a0); } // each wave has its own flank, fixed for the whole run and reshuffled with each new king
    const a = base + run.rng.range(-0.08, 0.08);
    const e = { id: run.nextId++, slot, defId: s.id, def, x: Math.cos(a) * (s.dist || SPAWN_DIST), z: Math.sin(a) * (s.dist || SPAWN_DIST), gold: s.gold ?? def.bounty ?? 1, hp: def.hp * (s.hpMul || 1) * (1 + this.mod('enemyHp')), maxHp: def.hp * (s.hpMul || 1) * (1 + this.mod('enemyHp')), shield: def.shield || 0, radius: def.radius || 0.35, cd: def.windup ?? 0.6, fly: !!def.fly, dead: false, slowMul: 1, slowUntil: 0, burn: 0, burnUntil: 0, stunUntil: 0, markUntil: 0, poison: 0, poisonUntil: 0, bleed: 0, bleedUntil: 0, weak: 0, weakUntil: 0, curseUntil: 0, hitT: -9, mem: {}, face: a + Math.PI };
    if (def.onSpawn) def.onSpawn(this, e); run.enemies.push(e);
  }
  frame() {
    const r = this.run;
    const t = r.t;
    return { t: r.t, souls: this.souls, gold: this.meta.gold, mana: r.mana, maxMana: r.maxMana, king: { hp: r.king.hp, maxHp: r.king.maxHp, shield: r.king.shield, heal: this.resetHeal() }, enemies: r.enemies.map(e => ({ id: e.id, def: e.defId, x: e.x, z: e.z, hp: e.hp, maxHp: e.maxHp, face: e.face, poison: e.poisonUntil > t ? e.poison : 0, bleed: e.bleedUntil > t ? e.bleed : 0, burn: e.burnUntil > t, curse: e.curseUntil > t, weak: e.weakUntil > t, slow: e.slowUntil > t, stun: e.stunUntil > t })), pieces: r.pieces.map(p => ({ uid: p.uid, hp: p.hp, maxHp: p.maxHp, ox: p.ox || 0, oz: p.oz || 0, face: p.face })), projs: r.projs.map(p => ({ x: p.x, z: p.z, color: p.color, kind: p.kind, side: p.side })) };
  }

  /** Mobile melee: step toward the nearest enemy inside the leash zone (or home when none). */
  meleeMove(p) {
    let tgt = null, bd = 1e9; const A = p.def.attack, reach = Math.max(0.6, (this.stat(p, 'range') || 1.5) * 0.7);
    for (const e of this.run.enemies) { if (e.dead || (A.ground && e.fly)) continue; const dh = Math.hypot(e.x - p.zx, e.z - p.zz) - e.radius; if (dh > p.zr) continue; const d = Math.hypot(e.x - p.x, e.z - p.z); if (d < bd) { bd = d; tgt = e; } }
    let gx = p.hx, gz = p.hz, stop = 0.05;
    const t = this.run.t;
    if (tgt) { p.hunting = true; p.lookFrom = null; gx = tgt.x; gz = tgt.z; stop = reach + tgt.radius; }
    else {
      // nothing left to fight: stand and look around for a moment before walking home
      if (p.hunting) { p.hunting = false; p.lookFrom = t; p.lookFace = p.face ?? H.dirAngle(p.rot); }
      if (p.lookFrom != null) { const s = t - p.lookFrom; if (s < LEASH.look) { p.face = p.lookFace + Math.sin(s / LEASH.look * Math.PI * 2) * 1.2; return; } p.lookFrom = null; }
    }
    const dx = gx - p.x, dz = gz - p.z, d = Math.hypot(dx, dz); if (d <= stop) { if (!tgt) p.face = undefined; return; }
    const st = Math.min(d - stop, LEASH.speed * (p.moveMul || 1) * DT); let nx = p.x + dx / d * st, nz = p.z + dz / d * st;
    const kd = Math.hypot(nx, nz); if (kd < 1.15) { nx *= 1.15 / (kd || 1); nz *= 1.15 / (kd || 1); }
    const zd = Math.hypot(nx - p.zx, nz - p.zz); if (zd > p.zr) { nx = p.zx + (nx - p.zx) / zd * p.zr; nz = p.zz + (nz - p.zz) / zd * p.zr; }
    const mx = nx - p.x, mz = nz - p.z; if (!mx && !mz) return;
    p.x = nx; p.z = nz; p.ox = p.x - p.hx; p.oz = p.z - p.hz; for (const c of p.cells) { c.x += mx; c.z += mz; } p.face = Math.atan2(dz, dx);
  }
  tickPiece(p) {
    const def = p.def; if (p.mobile) this.meleeMove(p);
    if (def.kind === 'hero' || def.attack) this.heroAct(p, def);
    if (def.act) def.act(this, p, DT);
  }
  heroAct(p, def) {
    const A = def.attack; if (!A) return;
    p.cd -= DT; if (p.cd > 0) return;
    if (A.type === 'heal') { const rate = this.stat(p, 'rate') || 1; const need = p.hp < p.maxHp || p.nbrs.some(n => n.p.hp < n.p.maxHp) || (p.ring1 && this.run.heal < this.healCap()); if (!need) { p.cd = 0.2; return; } p.cd = 1 / rate; if (!this.spendMana(p)) return; const amt = this.stat(p, 'heal'); let any = false; for (const n of this.neighbors(p)) if (n.hp < n.maxHp) { this.healPiece(n, amt); any = true; this.emit({ type: 'heal', x: n.x, z: n.z }); } if (p.ring1 && this.healKing(amt, true) > 0) { any = true; this.emit({ type: 'heal', x: 0, z: 0 }); } if (p.hp < p.maxHp) { this.healPiece(p, amt * 0.5); any = true; } if (!any) p.cd = 0.2; return; }
    const range = this.stat(p, 'range'), dmg = this.stat(p, 'dmg'); if (!range || !dmg) return;
    const arc = def.arc || 360; let tgt = null, bd = 1e9;
    for (const e of this.run.enemies) { if (e.dead) continue; if (A.ground && e.fly) continue; const d = Math.hypot(e.x - p.x, e.z - p.z) - e.radius; if (d > range) continue; if (!this.inArc(p, e.x, e.z, arc)) continue; const sc = A.target === 'king' ? Math.hypot(e.x, e.z) : d; if (sc < bd) { bd = sc; tgt = e; } }
    if (!tgt) return;
    p.cd = 1 / Math.max(0.05, this.stat(p, 'rate') || 1);
    if (def.mana && !this.spendMana(p)) return; // fizzle: the cycle is wasted
    const st = A.status || null; const col = def.vis?.color ?? 0xffffff;
    const hit = (e, d) => { this.damageEnemy(e, d, p, { color: col }); if (st) this.applyStatus(e, st); };
    switch (A.type) {
      case 'melee': { let n = 0; const cleave = A.cleave || 1; const aim = Math.atan2(tgt.z - p.z, tgt.x - p.x), lane = p.mobile && arc < 360 && p.def.tags?.includes('reach'); /* a lance aims its narrow thrust at the target, wherever it walked */ const list = this.run.enemies.filter(e => !e.dead && Math.hypot(e.x - p.x, e.z - p.z) - e.radius <= range && (lane ? e === tgt || angDiff(aim, Math.atan2(e.z - p.z, e.x - p.x)) <= arc * Math.PI / 360 : this.inArc(p, e.x, e.z, arc))).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)); for (const e of list) { if (n++ >= cleave) break; hit(e, dmg); } this.emit({ type: 'slash', x: p.x, z: p.z, face: Math.atan2(tgt.z - p.z, tgt.x - p.x), color: col, range }); break; }
      case 'nova': { const list = this.run.enemies.filter(e => !e.dead && Math.hypot(e.x - p.x, e.z - p.z) - e.radius <= range); for (const e of list) hit(e, dmg); this.emit({ type: 'nova', x: p.x, z: p.z, r: range, color: col }); break; }
      case 'chain': { let cur = tgt, n = A.jumps || 3, d = dmg; const seen = new Set(); while (cur && n-- >= 0) { seen.add(cur); hit(cur, d); this.emit({ type: 'zap', x: cur.x, z: cur.z, color: col }); d *= 0.8; let nx = null, nd = 3; for (const e of this.run.enemies) { if (e.dead || seen.has(e)) continue; const dd = Math.hypot(e.x - cur.x, e.z - cur.z); if (dd < nd) { nd = dd; nx = e; } } cur = nx; } break; }
      default: { // 'shot' | 'lob'
        const spread = A.shots || 1;
        for (let i = 0; i < spread; i++) { const off = (i - (spread - 1) / 2) * 0.22; const ang = Math.atan2(tgt.z - p.z, tgt.x - p.x) + off; const dd = Math.hypot(tgt.x - p.x, tgt.z - p.z) || 1;
          this.shoot({ side: 'p', x: p.x, z: p.z, tx: p.x + Math.cos(ang) * dd, tz: p.z + Math.sin(ang) * dd, dmg, speed: A.speed || 13, pierce: A.pierce || 0, splash: A.splash || 0, ff: def.kind === 'turret', color: col, src: p, status: st, kind: A.type === 'lob' ? 'lob' : 'bolt', life: A.type === 'lob' ? dd / (A.speed || 9) : undefined, chain: A.chain || 0 }); }
      }
    }
  }

  tickEnemy(e) {
    const run = this.run, t = run.t, def = e.def;
    if (e.burnUntil > t) { this.damageEnemy(e, e.burn * DT, null, { pierceArmor: true, color: 0xff7a1a, dot: true }); this.statusFx(e, 'burn'); if (e.dead) return; }
    if (e.poison > 0) { if (e.poisonUntil <= t) e.poison = 0; else { this.damageEnemy(e, 1.2 * e.poison * DT * (1 + this.mod('poison') + (run.poisonUp || 0)), null, { dot: true, silent: true }); this.statusFx(e, 'poison'); if (e.dead) return; } }
    if (e.bleed > 0) { if (e.bleedUntil <= t) e.bleed = 0; else { this.damageEnemy(e, 0.8 * e.bleed * DT, null, { pierceArmor: true, dot: true, silent: true }); this.statusFx(e, 'bleed'); if (e.dead) return; } }
    if (e.curseUntil > t) this.statusFx(e, 'curse');
    if (e.stunUntil > t) return;
    if (def.act && def.act(this, e, DT) === true) return; // custom behaviour may fully handle the tick
    const speedMul = (e.slowUntil > t ? e.slowMul : 1) * (1 + this.mod('enemySpeed'));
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
    // pieces in the way (or just near) draw melee-style enemies in: they stop and fight them instead of running past to the king
    const aggro = def.aggro ?? (ai === 'dash' ? 1.5 : ai === 'flyer' ? 1.8 : 2.8);
    let pt = null, pgap = aggro, pc = null;
    if (aggro > 0) for (const p of run.pieces) { if (p.dead || p.def.tags?.includes("trap")) continue; for (const c of p.cells) { const gap = Math.hypot(c.x - e.x, c.z - e.z) - PIECE_R - e.radius; if (gap < pgap) { pgap = gap; pt = p; pc = c; } } }
    const strike = (target) => { e.cd = 1 / (def.rate || 1); this.damagePiece(target, def.dmg * (def.vsPieces ?? 1), e); if (def.splash) for (const q of this.piecesNear(target.x, target.z, def.splash)) if (q !== target) this.damagePiece(q, def.dmg * 0.5, e); if (def.suicide) { e.dead = true; this.emit({ type: 'boom', x: e.x, z: e.z, r: def.splash || 1.5, color: def.vis?.color }); } };
    if (pt) {
      const pa = Math.atan2(pc.z - e.z, pc.x - e.x); e.face = pa;
      if (pgap <= 0.3) { if (e.cd <= 0) strike(pt); return; }
      const bl = this.moveEnemy(e, pa, def.speed * speedMul, ignore); if (bl && e.cd <= 0) strike(bl); return;
    }
    const blocker = this.moveEnemy(e, ang, def.speed * speedMul, ignore);
    if (blocker && e.cd <= 0) strike(blocker);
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
        else {
          if (pr.ff) for (const q of run.pieces) { if (q.dead || q === pr.src || pr.hit.has(q) || q.def.tags?.includes('trap')) continue; if (!q.cells.some(c => Math.hypot(c.x - pr.x, c.z - pr.z) < PIECE_R * 0.8 + 0.2)) continue; pr.hit.add(q); this.damagePiece(q, pr.dmg * FRIENDLY_FIRE, pr.src); if (pr.pierce-- <= 0) { dead = true; break; } }
          if (!dead) for (const e of run.enemies) { if (e.dead || pr.hit.has(e)) continue; if (Math.hypot(e.x - pr.x, e.z - pr.z) < e.radius + 0.25) { pr.hit.add(e); if (pr.splash) this.splashAt(pr, pr.x, pr.z); else { this.damageEnemy(e, pr.dmg, pr.src, { color: pr.color }); if (pr.status) this.applyStatus(e, pr.status); } if (pr.pierce-- <= 0) { dead = true; break; } } }
        }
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
  splashAt(pr, x, z) { this.emit({ type: 'boom', x, z, r: pr.splash || 1.2, color: pr.color }); for (const e of this.enemiesNear(x, z, pr.splash || 1.2)) { this.damageEnemy(e, pr.dmg, pr.src, { color: pr.color }); if (pr.status) this.applyStatus(e, pr.status); } if (pr.ff) for (const q of this.piecesNear(x, z, pr.splash || 1.2)) if (q !== pr.src) this.damagePiece(q, pr.dmg * FRIENDLY_FIRE, pr.src); }
}
