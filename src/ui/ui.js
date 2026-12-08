// Time of Kings: DOM UI (HUD, shop, bench, selection panel, recipe book, banners, tutorial) + pointer input.
import * as H from '../sim/hex.js?v=2649e76';
import { RARITIES } from '../sim/sim.js?v=2649e76';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = (v) => (Math.abs(v - Math.round(v)) < 0.05 ? String(Math.round(v)) : v.toFixed(1));
const LABEL = { hp: 'HP', dmg: 'Damage', range: 'Range', rate: 'Rate', heal: 'Heal' };
const OWNED_KEY = 'timeofkings.owned.v1';
const TUT_KEY = 'timeofkings.tut.v1';
const SIDE_TXT = { all: 'all neighbours', front: 'front neighbours', back: 'rear neighbours', sides: 'side neighbours', tip: 'the tip neighbour', rear: 'the rear neighbour' };

export class UI {
  constructor({ game, scene, canvas, root, ctrl }) {
    this.game = game; this.scene = scene; this.canvas = canvas; this.root = root; this.ctrl = ctrl;
    this.held = null;       // dragging: {src:'shop',idx,drag:true} | {src:'board',uid,drag:true}
    this.shopSel = null;    // shop offer index whose info is open
    this.selected = null;   // uid
    this.down = null; this.sd = null;
    this.cache = {}; this.sigs = {}; this.hlSig = '';
    this.phase = 'plan'; this.speed = 1;
    try { this.owned = new Set(JSON.parse(localStorage.getItem(OWNED_KEY) || '[]')); } catch { this.owned = new Set(); }
    this.build();
    this.bind();
    this.refresh(true);
    if (!localStorage.getItem(TUT_KEY)) this.showHelp(true);
  }

  // ------------------------------------------------------------------ data helpers
  get meta() { return this.game.meta; }
  pdef(id) { return this.game.data.pieces[id]; }
  name(id) { return this.pdef(id)?.name || id; }
  icon(id) { return this.pdef(id)?.icon || '❔'; }
  layoutOf(uid) { return this.meta.layout.find((l) => l.uid === uid); }
  canEdit() { return this.phase === 'plan' && this.game.editable(); }
  rarity(id) { return this.pdef(id)?.rarity ?? 0; }
  rname(id) { return RARITIES[this.rarity(id)]; }
  lockedToast() { this.toast('Locked during the fight. Build between rounds.', true); }
  recipesWith(id) { return this.game.data.recipes.filter((r) => r.a === id || r.b === id); }

  // ------------------------------------------------------------------ DOM
  build() {
    this.root.innerHTML = `
    <div class="fx"></div>
    <div class="hud">
      <div class="row top">
        <div class="chip gold" id="gold">🪙 <b>0</b></div>
        <div class="chip" id="round">Round <b>1</b> · <span>10s</span></div>
        <div class="king"><div class="bar hp" title="King"><i class="hp"></i><i class="sh"></i><span>👑</span></div></div>
      </div>
      <div class="row mana"><div class="mbar"><i></i><span id="mTxt">💠 0/0</span></div></div>
      <div class="row timer"><div class="tbar"><i></i><u></u></div><span id="tTxt">0.0 / 10s</span></div>
      <div class="row ctrls">
        <button class="btn primary" id="bStart">▶ Start</button>
        <button class="btn" id="bSpeed" title="Speed">1x</button>
        <button class="btn" id="bBook" title="Recipe book">📖</button>
        <button class="btn" id="bMenu" title="Menu">☰</button>
        <button class="glass" id="bGlass" aria-label="Hourglass" title="Hourglass (H): rewind time and start the next round"><span class="ico">⏳</span></button>
      </div>
    </div>
    <div class="menu" id="menu" hidden>
      <button class="btn" data-m="help">❓ How to play</button>
      <button class="btn danger" data-m="new">🗑 New game</button>
    </div>
    <div class="toasts" id="toasts"></div>
    <div class="banner" id="banner"></div>
    <div class="dock">
      <div class="panel" id="panel" hidden></div>
      <div class="shop" id="shop"></div>
    </div>
    <div class="tip" id="tip" hidden></div>
    <div id="modals"></div>`;
    const q = (s) => this.root.querySelector(s);
    this.el = {
      gold: q('#gold'), goldB: q('#gold b'), round: q('#round'), hp: q('.bar i.hp'), sh: q('.bar i.sh'), hpTxt: q('.bar span'),
      tbar: q('.tbar'), tFill: q('.tbar i'), tMark: q('.tbar u'), tTxt: q('#tTxt'), start: q('#bStart'), speed: q('#bSpeed'),
      book: q('#bBook'), menuB: q('#bMenu'), glass: q('#bGlass'), menu: q('#menu'), toasts: q('#toasts'), banner: q('#banner'),
      panel: q('#panel'), mana: q('.mbar i'), mTxt: q('#mTxt'), shop: q('#shop'), tip: q('#tip'), modals: q('#modals'),
    };
  }

  setText(key, el, v) { if (this.cache[key] !== v) { this.cache[key] = v; el.textContent = v; } }
  setStyle(key, el, prop, v) { if (this.cache[key] !== v) { this.cache[key] = v; el.style[prop] = v; } }

  // ------------------------------------------------------------------ input binding
  bind() {
    const el = this.el;
    el.start.onclick = () => this.ctrl.toggleRun();
    el.speed.onclick = () => this.ctrl.cycleSpeed();
    el.glass.onclick = () => this.ctrl.hourglass();
    el.book.onclick = () => this.showBook();
    el.menuB.onclick = () => { el.menu.hidden = !el.menu.hidden; };
    el.menu.onclick = (e) => { const b = e.target.closest('[data-m]'); if (!b) return; el.menu.hidden = true; if (b.dataset.m === 'help') this.showHelp(); else this.confirmNew(); };

    // shop: tap = info, drag onto the board (or the area around it) = buy
    el.shop.addEventListener('click', (e) => {
      if (e.target.closest('.rerollslot')) { if (!this.canEdit()) return this.lockedToast(); if (this.game.reroll()) { this.shopSel = null; this.afterEdit(); } else this.toast('Need 5 gold to reroll', true); }
    });
    el.shop.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      const s = e.target.closest('.shopslot'); if (!s || s.classList.contains('sold')) return;
      this.sd = { idx: +s.dataset.i, x: e.clientX, y: e.clientY, moved: false };
    });
    const tipShow = (e) => { const s = e.target.closest('.shopslot'); if (!s || s.classList.contains('sold') || this.held) return this.hideTip(); this.showTip(s.dataset.id, e.clientX, e.clientY, true); };
    el.shop.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') tipShow(e); }); el.shop.addEventListener('pointerleave', () => this.hideTip());
    el.panel.addEventListener('click', (e) => this.panelClick(e));

    // canvas
    const cv = this.canvas;
    this.ptrs = new Map(); this.pinch = null;
    cv.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') { this.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (this.ptrs.size === 2) { const [a, b] = [...this.ptrs.values()]; this.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1 }; this.pinchT = performance.now(); this.down = null; if (this.held?.drag) this.setHeld(null); return; } if (this.ptrs.size > 2) return; } this.onCanvasDown(e); });
    const endPtr = (e) => { if (this.ptrs.delete(e.pointerId) && this.ptrs.size < 2) this.pinch = null; };
    window.addEventListener('pointerup', endPtr); window.addEventListener('pointercancel', endPtr);
    cv.addEventListener('contextmenu', (e) => { e.preventDefault(); this.rotateCurrent(); });
    cv.addEventListener('wheel', (e) => { e.preventDefault(); this.scene.zoom?.(e.deltaY > 0 ? 1.08 : 1 / 1.08); }, { passive: false });
    window.addEventListener('pointermove', (e) => this.onMove(e));
    window.addEventListener('pointerup', (e) => this.onUp(e));
    window.addEventListener('pointercancel', () => { this.down = null; this.sd = null; this.dragEnd(); });
    window.addEventListener('keydown', (e) => this.onKey(e));
    window.addEventListener('resize', () => this.scene.resize?.());
  }

  onKey(e) {
    if (e.target.tagName === 'INPUT') { if (e.key === 'Escape') e.target.blur(); return; }
    const k = e.key;
    if (k === 'Escape') { if (this.closeModal()) return; if (!this.el.menu.hidden) { this.el.menu.hidden = true; return; } if (this.held) this.setHeld(null); else this.select(null); return; }
    if (this.el.modals.firstChild) return;
    if (k === ' ') { e.preventDefault(); this.ctrl.toggleRun(); }
    else if (k === 'h' || k === 'H') this.ctrl.hourglass();
    else if (k >= '1' && k <= '6') this.buy(+k - 1);
    else if (k === 'r' || k === 'R') this.rotateCurrent();
    else if (k === 'u' || k === 'U') this.upgradeSel();
    else if (k === 'Delete' || k === 'Backspace') this.sellSel();
    else if (k === 'b' || k === 'B') this.showBook();
    else if (k === 'f' || k === 'F') this.ctrl.cycleSpeed();
  }

  onCanvasDown(e) {
    if (e.button !== 0) return;
    this.el.menu.hidden = true;
    const uid = this.scene.pieceAt(e.clientX, e.clientY);
    this.down = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, uid, moved: false, camera: false };
  }

  dragEnd() { if (this.held) { this.held = null; this.scene.setGhost?.(null, null, 0); this.hlSig = ''; } }

  onMove(e) {
    if (this.ptrs?.has(e.pointerId)) {
      this.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.pinch && this.ptrs.size === 2) { const [a, b] = [...this.ptrs.values()]; const nd = Math.hypot(a.x - b.x, a.y - b.y) || 1; this.scene.zoom?.(this.pinch.d / nd); this.pinch.d = nd; this.pinchT = performance.now(); return; }
    }
    const d = this.down, sd = this.sd;
    if (sd && !sd.moved && Math.hypot(e.clientX - sd.x, e.clientY - sd.y) > 9) {
      sd.moved = true;
      if (this.canEdit()) { this.held = { src: 'shop', idx: sd.idx, drag: true }; this.shopSel = sd.idx; this.hideTip(); this.refresh(true); }
    }
    if (d) {
      if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 7) {
        d.moved = true;
        if (d.uid && this.canEdit()) { this.held = { src: 'board', uid: d.uid, drag: true }; this.select(d.uid); }
        else d.camera = true;
      }
      if (d.camera) { this.scene.cameraNudge?.(e.clientX - d.lx, e.clientY - d.ly); }
      d.lx = e.clientX; d.ly = e.clientY;
    }
    this.pointer = { x: e.clientX, y: e.clientY };
    const over = document.elementFromPoint(e.clientX, e.clientY) === this.canvas;
    this.hover = over ? this.scene.cellAt(e.clientX, e.clientY) : null; this.overCanvas = over;
    if (e.pointerType === 'mouse' && e.target === this.canvas) this.hideTip();
  }

  /** Where a dropped shop item lands: the free hex under the pointer, else the free hex nearest the pointer's ground point. */
  dropCell(e) {
    const c = this.scene.cellAt(e.clientX, e.clientY);
    if (c && this.game.cellFree(c.q, c.r)) return { q: c.q, r: c.r };
    const gp = this.scene.groundPoint?.(e.clientX, e.clientY);
    return this.game.autoCell(gp?.x ?? 0, gp?.z ?? 0);
  }

  onUp(e) {
    if (e.pointerType === 'touch' && (this.pinch || this.ptrs?.size > 0 || performance.now() - (this.pinchT || -1e9) < 300)) { this.down = null; this.sd = null; this.dragEnd(); return; }
    const sd = this.sd, d = this.down, held = this.held; this.sd = null; this.down = null;
    const overCanvas = document.elementFromPoint(e.clientX, e.clientY) === this.canvas;
    if (sd) {
      if (!sd.moved) { this.shopSel = this.shopSel === sd.idx ? null : sd.idx; this.select(null, true); this.refresh(true); return; }
      this.dragEnd();
      if (held && overCanvas) { const c = this.dropCell(e); this.buyAt(sd.idx, c); } else this.refresh(true);
      return;
    }
    if (held?.src === 'board') {
      this.dragEnd();
      const c = overCanvas ? this.scene.cellAt(e.clientX, e.clientY) : null; const l = this.layoutOf(held.uid);
      if (c && l && !(l.q === c.q && l.r === c.r) && this.canEdit()) { this.game.move(held.uid, c.q, c.r); this.afterEdit(); }
      this.refresh(true); return;
    }
    if (!d || !overCanvas) return;
    if (!d.moved) {
      const uid = this.scene.pieceAt(e.clientX, e.clientY);
      this.shopSel = null;
      if (uid) this.select(uid);
      else { const c = this.scene.cellAt(e.clientX, e.clientY); const l = c && this.game.inLayout(c.q, c.r); this.select(l ? l.uid : null); }
    }
  }

  // ------------------------------------------------------------------ actions
  buyAt(idx, cell) {
    if (!this.canEdit()) return this.lockedToast();
    const l = cell ? this.game.buy(idx, cell.q, cell.r) : this.game.buy(idx);
    if (!l) { this.toast(this.game.err || 'Cannot buy', true); this.refresh(true); return; }
    this.shopSel = null; this.select(l.uid, true); this.afterEdit();
  }
  buy(i) { // keyboard 1-6: buy next to the king
    if (!this.game.meta.shop[i]) return;
    this.buyAt(i, null);
  }
  rotateCurrent() {
    if (!this.selected) return;
    if (!this.canEdit()) return this.lockedToast();
    this.game.rotate(this.selected); this.afterEdit();
  }
  upgradeSel() {
    if (!this.selected) return;
    if (!this.canEdit()) return this.lockedToast();
    const l = this.layoutOf(this.selected); if (!l) return;
    if (l.lvl >= 3) return this.toast('Already max level', true);
    if (!this.game.upgrade(this.selected)) return this.toast('Not enough gold', true);
    this.afterEdit();
  }
  sellSel() {
    if (!this.selected) return;
    if (!this.canEdit()) return this.lockedToast();
    const l = this.layoutOf(this.selected); if (!l) return;
    const v = this.game.sellValue(l); this.game.sell(this.selected); this.select(null); this.toast(`Sold for ${v} gold`); this.afterEdit();
  }
  panelClick(e) {
    const b = e.target.closest('[data-a]'); if (!b || b.disabled) return;
    const a = b.dataset.a;
    if (a === 'close') { this.select(null, true); this.shopSel = null; this.refresh(true); }
    else if (a === 'buy') { if (this.shopSel != null) this.buyAt(this.shopSel, null); }
    else if (a === 'rot') this.rotateCurrent();
    else if (a === 'up') this.upgradeSel();
    else if (a === 'sell') this.sellSel();
  }
  afterEdit() { this.ctrl.save(); this.refresh(true); }
  select(uid, silent) { this.selected = uid; if (uid != null) this.shopSel = null; this.scene.setSelected?.(uid); if (!silent) this.refresh(true); }
  cancelAll() { this.dragEnd(); this.shopSel = null; this.select(null, true); this.scene.setGhost?.(null, null, 0); this.scene.setHighlights?.([]); this.refresh(true); }

  // ------------------------------------------------------------------ per-frame update
  /** st = { phase, speed, view } */
  update(st) {
    this.phase = st.phase; this.speed = st.speed;
    const g = this.game, m = this.meta, v = st.view, el = this.el;
    const target = g.target();
    // gold + round
    const gold = Math.floor(m.gold);
    if (this.cache.gold !== gold) { if (this.cache.gold != null && gold > this.cache.gold) { el.gold.classList.remove('pop'); void el.gold.offsetWidth; el.gold.classList.add('pop'); } this.cache.gold = gold; el.goldB.textContent = gold; }
    this.setText('round', el.round.querySelector('b'), String(m.round));
    this.setText('target', el.round.querySelector('span'), `${target}s`);
    // king
    const k = v.king, hpPct = Math.max(0, k.hp / k.maxHp) * 100, shMax = Math.max(1, g.run.king.shieldMax || 1);
    this.setStyle('hp', el.hp, 'width', hpPct + '%');
    this.setStyle('sh', el.sh, 'width', Math.min(100, (k.shield / shMax) * 100) + '%');
    this.setText('hpTxt', el.hpTxt, `👑 ${Math.ceil(k.hp)}/${k.maxHp}${k.shield > 0.5 ? ' 🛡' + Math.ceil(k.shield) : ''}`);
    // mana
    const mx = v.maxMana ?? g.run.maxMana, mn = v.mana ?? g.run.mana;
    this.setStyle('mana', el.mana, 'width', Math.max(0, Math.min(100, (mn / mx) * 100)) + '%');
    this.setText('mTxt', el.mTxt, `💠 ${Math.floor(mn)}/${Math.floor(mx)}  (+${g.run.manaRegen.toFixed(1)}/s)`);
    // timer
    const scale = Math.max(target * 1.25, 12); const t = v.t;
    this.setStyle('tFill', el.tFill, 'width', Math.min(100, (t / scale) * 100) + '%');
    this.setStyle('tMark', el.tMark, 'left', (target / scale) * 100 + '%');
    el.tbar.classList.toggle('ok', t >= target);
    this.setText('tTxt', el.tTxt, `${t.toFixed(1)} / ${target}s`);
    // buttons
    const label = st.phase === 'plan' ? '▶ Start' : st.phase === 'run' ? '⏸ Pause' : st.phase === 'paused' ? '▶ Resume' : '⏳ …';
    this.setText('start', el.start, label);
    el.start.disabled = st.phase === 'slowing' || st.phase === 'rewinding';
    this.setText('speed', el.speed, `${st.speed}x`);
    const ready = g.charged() && (st.phase === 'run' || st.phase === 'paused');
    const prog = st.phase === 'rewinding' ? 1 : Math.min(1, g.run.t / target);
    this.setStyle('ring', el.glass, 'cssText', `--p:${prog.toFixed(3)}`);
    el.glass.classList.toggle('ready', ready); el.glass.disabled = !ready;
    // shop affordability
    const locked = !this.canEdit(); el.shop.classList.toggle('locked', locked);
    for (const s of el.shop.querySelectorAll('.shopslot')) s.classList.toggle('poor', !s.classList.contains('sold') && m.gold < this.game.priceOf(s.dataset.id));
    const rr = el.shop.querySelector('.rerollslot'); if (rr) rr.classList.toggle('poor', m.gold < 5);
    this.refresh(false);
    this.trackOwned();
    this.updateHints();
    // panel dynamic parts
    this.updatePanelDynamic();
  }

  // ------------------------------------------------------------------ shop / panel
  refresh(force) {
    const m = this.meta;
    const sig = m.shop.join(',') + '|' + m.rolls + '|' + m.round + '|' + this.shopSel + '|' + (this.held?.idx ?? '');
    if (force || this.sigs.sb !== sig) { this.sigs.sb = sig; this.renderShop(); }
    this.renderPanel();
  }
  renderShop() {
    const g = this.game, m = this.meta;
    let html = m.shop.map((id, i) => {
      if (!id) return `<div class="slot shopslot sold" data-i="${i}"><span class="ic">·</span></div>`;
      const d = this.pdef(id); if (!d) return '';
      const sel = this.shopSel === i ? ' held' : '';
      return `<button class="slot shopslot r${this.rarity(id)}${sel}" data-i="${i}" data-id="${id}"><span class="k">${i + 1}</span><span class="ic">${d.icon || '❔'}</span><span class="nm">${esc(d.name)}</span><span class="co">🪙${g.priceOf(id)}</span></button>`;
    }).join('');
    html = `<button class="slot rerollslot" title="Reroll shop (5 gold)"><span class="ic">🎲</span><span>🪙5</span></button>` + html;
    this.el.shop.innerHTML = html;
    this.cache.gold = null;
  }
  buffSig(p) { return p ? JSON.stringify(p.buffs) : ''; }
  rarBadge(id) { return `<span class="rar r${this.rarity(id)}">${this.rname(id)}</span>`; }
  manaLines(id, p) {
    const d = this.pdef(id), out = [];
    if (d.mana != null && d.mana > 0) { const c = p ? this.game.manaCost(p) : d.mana; out.push(`💠 Costs <b>${fmt(c)}</b> mana per ${d.attack?.type === 'heal' ? 'heal' : 'activation'}${p && c < d.mana - 0.01 ? ` <span class="buff">(base ${d.mana})</span>` : ''}. Fizzles if the pool is empty.`); }
    else if (d.mana === 0) out.push('💠 Free: uses no mana.');
    const pool = d.pool ?? (2 + (d.tier || 1)); out.push(`💠 Adds <b>+${fmt(pool)}</b> to the pool${d.manaRegen ? ` and <b>+${fmt(d.manaRegen)}</b>/s regen` : ''}.`);
    const mc = d.adj?.stats?.manaCost; if (mc) out.push(`💠 Neighbours spend <b>${Math.round(-mc * 100)}%</b> less mana.`);
    return `<div class="note mana">${out.join('<br>')}</div>`;
  }
  statsHtml(d, lvl = 1, buffs = {}) {
    return Object.keys(d.stats || {}).map((key) => {
      const base = d.stats[key]; const lv = (key === 'hp' || key === 'dmg' || key === 'heal') ? 1 + 0.5 * (lvl - 1) : 1; const buff = buffs[key] || 0;
      return `<div>${LABEL[key] || key}: <b>${fmt(base * lv * (1 + buff))}</b>${buff ? ` <span class="buff">${buff > 0 ? '+' : ''}${Math.round(buff * 100)}%</span>` : ''}</div>`;
    }).join('');
  }
  renderPanel() {
    const g = this.game, el = this.el.panel;
    if (this.selected && !this.layoutOf(this.selected)) { this.selected = null; this.scene.setSelected?.(null); }
    let sig = '', mode = '';
    const locked = !this.canEdit();
    if (this.shopSel != null) { const id = this.meta.shop[this.shopSel]; if (!id) this.shopSel = null; else { mode = 'shop'; sig = 'H' + this.shopSel + id + (locked ? 1 : 0) + (this.meta.gold >= g.priceOf(id) ? 1 : 0); } }
    if (!mode && this.selected) { const l = this.layoutOf(this.selected), p = g.run.pieces.find((x) => x.uid === this.selected); if (l) { mode = 'sel'; sig = 'S' + l.uid + l.id + l.lvl + l.rot + this.buffSig(p) + (p ? 1 : 0) + (locked ? 1 : 0) + g.planCombos().map((c) => c.a + '>' + c.b).join(); } }
    if (!mode) { if (!el.hidden) { el.hidden = true; el.innerHTML = ''; } this.sigs.panel = ''; return; }
    if (this.sigs.panel === sig && !el.hidden) return;
    this.sigs.panel = sig; el.hidden = false;
    if (mode === 'shop') {
      const id = this.meta.shop[this.shopSel], d = this.pdef(id), price = g.priceOf(id);
      el.innerHTML = `<button class="x" data-a="close">✕</button><div class="hd"><span class="big">${d.icon}</span><div><div class="ttl">${esc(d.name)} ${this.rarBadge(id)}</div><div class="sub">${esc(d.kind || '')}${d.arc && d.arc < 360 ? ' · arc ' + d.arc + '°' : ''}${d.solid ? ' · blocks enemies' : ''}</div></div></div><div class="desc">${esc(d.desc || '')}</div><div class="stats">${this.statsHtml(d)}</div>${this.adjLine(d, 1)}${this.manaLines(id)}${this.mergeLines(id)}<div class="note hint">Drag it onto a hex (or just beside the board) to buy and place it.</div><div class="acts"><button class="btn primary" data-a="buy" ${locked || this.meta.gold < price ? 'disabled' : ''}>Buy · 🪙${price}</button></div>`;
      return;
    }
    const l = this.layoutOf(this.selected), d = this.pdef(l.id), p = g.run.pieces.find((x) => x.uid === l.uid);
    const kb = d.kingBuff ? `<div class="note">${p?.ring1 ? '✔ Touching the king: ' : 'King aura (place next to king): '}${Object.entries(d.kingBuff).map(([k, v]) => `${k} ${fmt(v * (1 + 0.35 * (l.lvl - 1)))}`).join(', ')}</div>` : '';
    const arc = d.arc && d.arc < 360 ? `<div class="sub">Attack arc ${d.arc}° · facing ${l.rot * 60}°</div>` : '';
    const stars = 'Lv ' + l.lvl + (l.lvl >= 3 ? ' MAX' : '');
    const upC = g.upgradeCost(l);
    const pc = g.planCombos().find((c) => c.a === l.uid || c.b === l.uid);
    const fuse = pc ? `<div class="note fuse">✨ After this fight: ${this.icon(this.layoutOf(pc.a === l.uid ? pc.b : pc.a)?.id)} + ${this.icon(l.id)} fuse into <b>${esc(this.name(pc.out))}</b> ${this.rarBadge(pc.out)}</div>` : '';
    el.innerHTML = `<button class="x" data-a="close">✕</button><div class="hd"><span class="big">${d.icon}</span><div><div class="ttl">${esc(d.name)} <span style="color:var(--gold)">${stars}</span> ${this.rarBadge(l.id)}</div><div class="sub">${esc(d.kind || '')} · <span id="php"></span></div></div></div><div class="desc">${esc(d.desc || '')}</div><div class="stats">${this.statsHtml(d, l.lvl, p?.buffs)}</div>${arc}${this.adjLine(d, l.lvl)}${kb}${this.manaLines(l.id, p)}${fuse}${pc ? '' : this.mergeLines(l.id)}${locked ? '<div class="note hint">🔒 Locked during the fight.</div>' : ''}<div class="acts"><button class="btn" data-a="rot" ${locked ? 'disabled' : ''}>⟳ Rotate</button><button class="btn" data-a="up" id="pUp" ${locked ? 'disabled' : ''}>${l.lvl >= 3 ? 'MAX' : '⬆ ' + upC + '🪙'}</button><button class="btn" data-a="sell" ${locked ? 'disabled' : ''}>💰 +${g.sellValue(l)}</button></div>`;
  }
  adjLine(d, lvl) {
    if (!d.adj) return '';
    const parts = Object.entries(d.adj.stats || {}).filter(([k]) => k !== 'manaCost').map(([k, v]) => `${LABEL[k] || k} ${v > 0 ? '+' : ''}${Math.round(v * 100 * (1 + 0.35 * (lvl - 1)))}%`);
    if (!parts.length) return '';
    return `<div class="note">Buffs ${SIDE_TXT[d.adj.to || 'all']}: ${parts.join(', ')}${d.adj.kinds ? ' (' + d.adj.kinds.join('/') + ')' : ''}</div>`;
  }
  updatePanelDynamic() {
    if (this.el.panel.hidden || !this.selected) return;
    const l = this.layoutOf(this.selected); if (!l) return;
    const hpEl = this.el.panel.querySelector('#php'); const p = this.game.run.pieces.find((x) => x.uid === l.uid);
    if (hpEl) { const t = p ? `HP ${Math.ceil(p.hp)}/${Math.ceil(p.maxHp)}` : 'destroyed this run'; if (hpEl.textContent !== t) hpEl.textContent = t; }
    const up = this.el.panel.querySelector('#pUp'); if (up && this.canEdit()) up.disabled = l.lvl >= 3 || this.meta.gold < this.game.upgradeCost(l);
  }
  mergeLines(id) {
    const rs = this.recipesWith(id); if (!rs.length) return '';
    const lines = rs.slice(0, 4).map((r) => { const o = r.a === id ? r.b : r.a; return `${this.icon(id)}+${this.icon(o)} ${esc(this.name(o))} → ${this.icon(r.out)} ${esc(this.name(r.out))}`; });
    return `<div class="sub mg">Fuses after a fight when adjacent: ${lines.join(' · ')}${rs.length > 4 ? ` · +${rs.length - 4} more` : ''}</div>`;
  }

  // ------------------------------------------------------------------ ghost + highlights (every frame)
  updateHints() {
    const h = this.held, sc = this.scene, g = this.game;
    const hl = []; const seen = new Set();
    const mark = (q, r, color) => { const k = H.key(q, r); if (!seen.has(k)) { seen.add(k); hl.push({ q, r, color }); } };
    // pairs that will fuse after the fight (gold)
    for (const c of g.planCombos()) for (const u of [c.a, c.b]) { const l = this.layoutOf(u); if (l) mark(l.q, l.r, 0xffd34d); }
    if (h) {
      let id, rot = 0, ownUid = -1;
      if (h.src === 'shop') { id = this.meta.shop[h.idx]; } else { const l = this.layoutOf(h.uid); id = l?.id; rot = l?.rot || 0; ownUid = h.uid; }
      if (id) {
        let cell = this.hover && H.inBoard(this.hover.q, this.hover.r) && !(this.hover.q === 0 && this.hover.r === 0) ? this.hover : null;
        if (!cell && this.overCanvas && this.pointer && h.src === 'shop') { const gp = sc.groundPoint?.(this.pointer.x, this.pointer.y); cell = g.autoCell(gp?.x ?? 0, gp?.z ?? 0); }
        if (h.src === 'shop' && cell) rot = g.outwardRot(cell.q, cell.r);
        sc.setGhost?.(id, cell, rot); sc.setHover?.(cell);
        for (const l of this.meta.layout) {
          if (l.uid === ownUid || !g.recipeFor(id, l.id)) continue;
          for (const [dq, dr] of H.DIRS) { const q = l.q + dq, r = l.r + dr; if (g.cellFree(q, r)) mark(q, r, 0x59c4ff); }
        }
        if (cell) for (const [dq, dr] of H.DIRS) { const n = g.inLayout(cell.q + dq, cell.r + dr); if (n && n.uid !== ownUid && g.recipeFor(id, n.id)) { seen.delete(H.key(n.q, n.r)); const i = hl.findIndex((x) => x.q === n.q && x.r === n.r); if (i >= 0) hl.splice(i, 1); mark(n.q, n.r, 0x66ff99); } }
      }
    }
    const sig = hl.map((x) => x.q + ',' + x.r + x.color).join(';');
    if (sig !== this.hlSig) { this.hlSig = sig; sc.setHighlights?.(hl); }
  }

  // ------------------------------------------------------------------ tooltip
  showTip(id, x, y, shop) {
    const d = this.pdef(id); if (!d) return;
    const t = this.el.tip;
    t.innerHTML = `<h4>${d.icon} ${esc(d.name)} ${this.rarBadge(id)}</h4><div class="dim">${esc(d.kind || '')}${shop ? ' · 🪙' + this.game.priceOf(id) : ''}</div><div>${esc(d.desc || '')}</div>`;
    t.hidden = false;
    const w = t.offsetWidth, hh = t.offsetHeight;
    t.style.left = Math.max(6, Math.min(innerWidth - w - 6, x - w / 2)) + 'px';
    t.style.top = Math.max(6, y - hh - 18) + 'px';
  }
  hideTip() { this.el.tip.hidden = true; }

  // ------------------------------------------------------------------ banners / toasts / modals
  banner(text, kind = '', ms = 2200, sub = '') {
    const b = this.el.banner; b.className = 'banner'; void b.offsetWidth;
    b.innerHTML = esc(text) + (sub ? `<small>${esc(sub)}</small>` : '');
    b.style.setProperty('--dur', ms + 'ms'); b.className = 'banner show ' + kind;
  }
  toast(text, bad) {
    const t = document.createElement('div'); t.className = 'toast' + (bad ? ' bad' : ''); t.textContent = text;
    this.el.toasts.appendChild(t); while (this.el.toasts.children.length > 4) this.el.toasts.firstChild.remove();
    setTimeout(() => t.remove(), 2700);
  }
  closeModal() { const m = this.el.modals.lastChild; if (!m) return false; m.remove(); return true; }
  modal(html) { const m = document.createElement('div'); m.className = 'modal'; m.innerHTML = `<div class="card">${html}</div>`; m.addEventListener('pointerdown', (e) => { if (e.target === m) m.remove(); }); this.el.modals.appendChild(m); return m; }
  showHelp(first) {
    const m = this.modal(`<h2>⏳ Time of Kings</h2><ol><li><b>Tap</b> a shop item for info; <b>drag</b> it onto a hex (or beside the board) to buy and place it. Tap a piece to rotate, upgrade or sell it. You can only build <i>before</i> a fight.</li><li>Press <b>Start</b> and survive until the <b>gold marker</b>. Then the <b>⏳ hourglass</b> charges: press it to rewind time, keeping gold and board. Pieces standing next to a recipe partner (<span style="color:#ffd34d">gold</span> glow) <b>fuse after the fight</b> into a higher rarity.</li><li>Every piece adds to one shared <b>💠 mana pool</b>; spellcasters spend it and fizzle when it is empty. <b>If the king falls, everything starts over.</b> Survive 120 seconds to win.</li></ol><div class="acts"><button class="btn primary" data-ok>Got it</button></div>`);
    m.querySelector('[data-ok]').onclick = () => { m.remove(); if (first) localStorage.setItem(TUT_KEY, '1'); };
    if (first) localStorage.setItem(TUT_KEY, '1');
  }
  confirmNew() {
    const m = this.modal(`<h2>New game?</h2><p>This erases your board, gold and round.</p><div class="acts"><button class="btn" data-no>Cancel</button><button class="btn danger" data-yes>Erase and restart</button></div>`);
    m.querySelector('[data-no]').onclick = () => m.remove();
    m.querySelector('[data-yes]').onclick = () => { m.remove(); this.ctrl.newGame(); };
  }
  showVictory() {
    const m = this.modal(`<h2>👑 VICTORY</h2><p>The king endured the full 120 seconds. Time bends to your will.</p><div class="acts"><button class="btn" data-c>Keep looping</button><button class="btn primary" data-n>New game</button></div>`);
    m.querySelector('[data-c]').onclick = () => m.remove();
    m.querySelector('[data-n]').onclick = () => { m.remove(); this.ctrl.newGame(); };
  }

  // ------------------------------------------------------------------ owned + recipe book
  trackOwned() {
    let ch = false; const add = (id) => { if (id && !this.owned.has(id)) { this.owned.add(id); ch = true; } };
    for (const l of this.meta.layout) add(l.id); for (const id of this.meta.shop) add(id);
    if (ch) try { localStorage.setItem(OWNED_KEY, JSON.stringify([...this.owned])); } catch { /* ignore */ }
  }
  showBook(filter = '') {
    const g = this.game; const groups = new Map();
    for (const r of g.data.recipes) { if (!groups.has(r.out)) groups.set(r.out, []); groups.get(r.out).push(r); }
    const outs = [...groups.keys()].sort((a, b) => (this.pdef(a)?.rarity || 0) - (this.pdef(b)?.rarity || 0) || this.name(a).localeCompare(this.name(b)));
    const f = filter.trim().toLowerCase();
    const have = (id) => this.owned.has(id);
    const ing = (id) => `<span class="ing${have(id) ? '' : ' no'}">${this.icon(id)} ${esc(this.name(id))}</span>`;
    const body = outs.filter((o) => !f || this.name(o).toLowerCase().includes(f) || groups.get(o).some((r) => this.name(r.a).toLowerCase().includes(f) || this.name(r.b).toLowerCase().includes(f))).map((o) => {
      const d = this.pdef(o) || {}; const rs = groups.get(o);
      const known = have(o) || rs.some((r) => have(r.a) && have(r.b));
      return `<div class="rg${known ? '' : ' lock'}"><div class="h"><span class="big">${known ? d.icon || '❔' : '❔'}</span><div><b>${esc(d.name || o)}</b> ${this.rarBadge(o)}</div></div><div class="d">${known ? esc(d.desc || '') : 'Own both ingredients to learn more.'}</div>${rs.map((r) => `<div class="rp">${ing(r.a)} + ${ing(r.b)} → ${this.icon(o)}</div>`).join('')}</div>`;
    }).join('');
    const existing = this.el.modals.querySelector('.bookmodal');
    const html = `<h2>📖 Recipes (${outs.length})</h2><div class="book"><input placeholder="Filter by name…" value="${esc(filter)}" />${body || '<p>Nothing matches.</p>'}</div><div class="acts"><button class="btn" data-x>Close</button></div>`;
    if (existing) { existing.querySelector('.card').innerHTML = html; } else { const m = this.modal(html); m.classList.add('bookmodal'); }
    const m = this.el.modals.querySelector('.bookmodal'); const inp = m.querySelector('input');
    m.querySelector('[data-x]').onclick = () => m.remove();
    inp.oninput = () => { const v = inp.value; this.showBook(v); const n = this.el.modals.querySelector('.bookmodal input'); n.focus(); n.setSelectionRange(v.length, v.length); };
  }
}
