// Time of Kings: DOM UI (HUD, shop, bench, selection panel, recipe book, banners, tutorial) + pointer input.
import * as H from '../sim/hex.js?v=c0c520c';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = (v) => (Math.abs(v - Math.round(v)) < 0.05 ? String(Math.round(v)) : v.toFixed(1));
const LABEL = { hp: 'HP', dmg: 'Damage', range: 'Range', rate: 'Rate', heal: 'Heal' };
const OWNED_KEY = 'timeofkings.owned.v1';
const TUT_KEY = 'timeofkings.tut.v1';
const SIDE_TXT = { all: 'all neighbours', front: 'front neighbours', back: 'rear neighbours', sides: 'side neighbours', tip: 'the tip neighbour', rear: 'the rear neighbour' };

export class UI {
  constructor({ game, scene, canvas, root, ctrl }) {
    this.game = game; this.scene = scene; this.canvas = canvas; this.root = root; this.ctrl = ctrl;
    this.held = null;       // {src:'bench',idx,rot} | {src:'board',uid,drag}
    this.selected = null;   // uid
    this.down = null; this.benchDown = null;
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
  canEdit() { return this.phase !== 'slowing' && this.phase !== 'rewinding'; }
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
      <div class="bench" id="bench"></div>
      <div class="shop" id="shop"></div>
    </div>
    <div class="tip" id="tip" hidden></div>
    <div id="modals"></div>`;
    const q = (s) => this.root.querySelector(s);
    this.el = {
      gold: q('#gold'), goldB: q('#gold b'), round: q('#round'), hp: q('.bar i.hp'), sh: q('.bar i.sh'), hpTxt: q('.bar span'),
      tbar: q('.tbar'), tFill: q('.tbar i'), tMark: q('.tbar u'), tTxt: q('#tTxt'), start: q('#bStart'), speed: q('#bSpeed'),
      book: q('#bBook'), menuB: q('#bMenu'), glass: q('#bGlass'), menu: q('#menu'), toasts: q('#toasts'), banner: q('#banner'),
      panel: q('#panel'), bench: q('#bench'), shop: q('#shop'), tip: q('#tip'), modals: q('#modals'),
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

    // shop
    el.shop.addEventListener('click', (e) => {
      if (!this.canEdit()) return;
      if (e.target.closest('.rerollslot')) { if (this.game.reroll()) { this.afterEdit(); } else this.toast('Need 5 gold to reroll', true); return; }
      const s = e.target.closest('.shopslot'); if (s) this.buy(+s.dataset.i);
    });
    // bench (pointer based so it can be dragged onto the board)
    el.bench.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || !this.canEdit()) return;
      const s = e.target.closest('.benchslot'); if (!s || s.classList.contains('empty')) return;
      const idx = +s.dataset.i;
      this.benchDown = { idx, x: e.clientX, y: e.clientY, was: this.held?.src === 'bench' && this.held.idx === idx, moved: false };
      this.setHeld({ src: 'bench', idx, rot: this.held?.rot || 0 });
    });
    // tooltips
    const tipFor = (e) => { const s = e.target.closest('.shopslot,.benchslot'); if (!s || s.classList.contains('empty') || s.classList.contains('sold')) return null; return s; };
    const tipShow = (e) => { const s = tipFor(e); if (!s) return this.hideTip(); this.showTip(s.dataset.id, e.clientX, e.clientY, s.classList.contains('shopslot')); };
    for (const c of [el.shop, el.bench]) { c.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') tipShow(e); }); c.addEventListener('pointerleave', () => this.hideTip()); }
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
    window.addEventListener('pointercancel', () => { this.down = null; this.benchDown = null; });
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
    const uid = this.held ? null : this.scene.pieceAt(e.clientX, e.clientY);
    this.down = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, uid, moved: false, camera: false };
  }

  onMove(e) {
    if (this.ptrs?.has(e.pointerId)) {
      this.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.pinch && this.ptrs.size === 2) { const [a, b] = [...this.ptrs.values()]; const nd = Math.hypot(a.x - b.x, a.y - b.y) || 1; this.scene.zoom?.(this.pinch.d / nd); this.pinch.d = nd; this.pinchT = performance.now(); return; }
    }
    const d = this.down, bd = this.benchDown;
    if (bd && !bd.moved && Math.hypot(e.clientX - bd.x, e.clientY - bd.y) > 10) bd.moved = true;
    if (d) {
      if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 7) {
        d.moved = true;
        if (d.uid && !this.held && this.canEdit()) this.setHeld({ src: 'board', uid: d.uid, drag: true, rot: 0 });
        else if (!this.held) d.camera = true;
      }
      if (d.camera) { this.scene.cameraNudge?.(e.clientX - d.lx, e.clientY - d.ly); }
      d.lx = e.clientX; d.ly = e.clientY;
    }
    // hover / ghost
    if (e.target === this.canvas || d || bd) {
      const over = document.elementFromPoint(e.clientX, e.clientY) === this.canvas;
      this.hover = over ? this.scene.cellAt(e.clientX, e.clientY) : null;
    } else this.hover = null;
    if (e.pointerType === 'mouse' && e.target === this.canvas) this.hideTip();
  }

  onUp(e) {
    if (e.pointerType === 'touch' && (this.pinch || this.ptrs?.size > 0 || performance.now() - (this.pinchT || -1e9) < 300)) { this.down = null; this.benchDown = null; return; }
    const bd = this.benchDown, d = this.down; this.benchDown = null; this.down = null;
    const overCanvas = document.elementFromPoint(e.clientX, e.clientY) === this.canvas;
    if (bd) {
      if (!bd.moved) { if (bd.was) this.setHeld(null); }
      else if (overCanvas) this.dropAt(e);
      return;
    }
    if (!d || !overCanvas) return;
    if (this.held) {
      if (this.held.src === 'board' && this.held.drag) this.dropAt(e);
      else if (!d.moved) this.dropAt(e);
      return;
    }
    if (!d.moved) {
      const uid = this.scene.pieceAt(e.clientX, e.clientY);
      if (uid) this.select(uid);
      else {
        const c = this.scene.cellAt(e.clientX, e.clientY); const l = c && this.game.inLayout(c.q, c.r);
        this.select(l ? l.uid : null);
      }
    }
  }

  dropAt(e) {
    const h = this.held; if (!h || !this.canEdit()) return;
    const c = this.scene.cellAt(e.clientX, e.clientY);
    if (!c) { if (h.drag) this.setHeld(null); return; }
    const g = this.game;
    if (h.src === 'bench') {
      if (!g.cellFree(c.q, c.r)) { this.toast('That cell is taken', true); return; }
      const res = g.place(h.idx, c.q, c.r, h.rot || 0);
      this.setHeld(null);
      if (res && res[0]) this.select(res[0].uid);
      this.afterEdit();
    } else {
      const l = this.layoutOf(h.uid); this.setHeld(null);
      if (!l || (l.q === c.q && l.r === c.r)) { if (l) this.select(l.uid); return; }
      const res = g.move(h.uid, c.q, c.r);
      if (res && res[0]) this.select(this.layoutOf(h.uid) ? h.uid : res[0].uid);
      this.afterEdit();
    }
  }

  // ------------------------------------------------------------------ actions
  buy(i) {
    if (!this.canEdit()) return;
    const id = this.meta.shop[i]; if (!id) return;
    if (this.meta.gold < this.game.priceOf(id)) { this.toast('Not enough gold', true); return; }
    if (this.meta.bench.length >= 10) { this.toast('Bench is full (10)', true); return; }
    if (this.game.buy(i)) { this.afterEdit(); }
  }
  rotateCurrent() {
    if (!this.canEdit()) return;
    if (this.held) { if (this.held.src === 'bench') this.held.rot = ((this.held.rot || 0) + 1) % 6; else if (this.held.uid) this.game.rotate(this.held.uid); this.afterEdit(true); }
    else if (this.selected) { this.game.rotate(this.selected); this.afterEdit(); }
  }
  upgradeSel() {
    if (!this.selected || !this.canEdit()) return;
    const l = this.layoutOf(this.selected); if (!l) return;
    if (l.lvl >= 3) return this.toast('Already max level', true);
    if (!this.game.upgrade(this.selected)) return this.toast('Not enough gold', true);
    this.afterEdit();
  }
  sellSel() {
    if (!this.selected || !this.canEdit()) return;
    const l = this.layoutOf(this.selected); if (!l) return;
    const v = this.game.sellValue(l); this.game.sell(this.selected); this.select(null); this.toast(`Sold for ${v} gold`); this.afterEdit();
  }
  panelClick(e) {
    const b = e.target.closest('[data-a]'); if (!b || b.disabled || !this.canEdit()) return;
    const a = b.dataset.a;
    if (a === 'rot') this.rotateCurrent();
    else if (a === 'up') this.upgradeSel();
    else if (a === 'sell') this.sellSel();
    else if (a === 'close') { this.select(null); this.setHeld(null); }
    else if (a === 'sellbench' && this.held?.src === 'bench') { const b0 = this.meta.bench[this.held.idx]; const v = b0 ? Math.floor(b0.inv * 0.7) : 0; this.game.benchToBoardOrSell(this.held.idx); this.setHeld(null); this.toast(`Sold for ${v} gold`); this.afterEdit(); }
  }
  afterEdit() { this.ctrl.save(); this.refresh(true); }
  setHeld(h) {
    this.held = h; this.hlSig = ''; this.hideTip();
    if (!h) { this.scene.setGhost?.(null, null, 0); this.scene.setHighlights?.([]); }
    if (h) this.select(null, true);
    this.refresh(true);
  }
  select(uid, silent) { this.selected = uid; this.scene.setSelected?.(uid); if (!silent) this.refresh(true); }
  cancelAll() { this.held = null; this.select(null, true); this.scene.setGhost?.(null, null, 0); this.scene.setHighlights?.([]); this.refresh(true); }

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
    for (const s of el.shop.querySelectorAll('.shopslot')) s.classList.toggle('poor', !s.classList.contains('sold') && m.gold < this.game.priceOf(s.dataset.id));
    const rr = el.shop.querySelector('.rerollslot'); if (rr) rr.classList.toggle('poor', m.gold < 5);
    this.refresh(false);
    this.trackOwned();
    this.updateHints();
    // panel dynamic parts
    this.updatePanelDynamic();
  }

  // ------------------------------------------------------------------ shop / bench / panel
  refresh(force) {
    const m = this.meta, h = this.held;
    const sig = m.shop.join(',') + '|' + m.bench.map((b) => b.id).join(',') + '|' + (h ? (h.src === 'bench' ? 'b' + h.idx : 'u' + h.uid) : '') + '|' + (m.rolls) + '|' + m.round;
    if (force || this.sigs.sb !== sig) { this.sigs.sb = sig; this.renderShop(); this.renderBench(); }
    this.renderPanel();
  }
  renderShop() {
    const g = this.game, m = this.meta;
    let html = m.shop.map((id, i) => {
      if (!id) return `<div class="slot shopslot sold" data-i="${i}"><span class="ic">·</span></div>`;
      const d = this.pdef(id); if (!d) return '';
      return `<button class="slot shopslot tier-${d.tier || 1}" data-i="${i}" data-id="${id}"><span class="k">${i + 1}</span><span class="ic">${d.icon || '❔'}</span><span class="nm">${esc(d.name)}</span><span class="co">🪙${g.priceOf(id)}</span></button>`;
    }).join('');
    html = `<button class="slot rerollslot" title="Reroll shop (5 gold)"><span class="ic">🎲</span><span>🪙5</span></button>` + html;
    this.el.shop.innerHTML = html;
    this.cache.gold = null;
  }
  renderBench() {
    const m = this.meta; let html = '';
    for (let i = 0; i < 10; i++) {
      const b = m.bench[i];
      if (!b) { html += `<div class="slot benchslot empty" data-i="${i}"></div>`; continue; }
      const held = this.held?.src === 'bench' && this.held.idx === i;
      html += `<div class="slot benchslot tier-${this.pdef(b.id)?.tier || 1}${held ? ' held' : ''}" data-i="${i}" data-id="${b.id}">${this.icon(b.id)}</div>`;
    }
    this.el.bench.innerHTML = html;
  }
  buffSig(p) { return p ? JSON.stringify(p.buffs) : ''; }
  renderPanel() {
    const g = this.game, el = this.el.panel;
    // drop selection of vanished pieces
    if (this.selected && !this.layoutOf(this.selected)) { this.selected = null; this.scene.setSelected?.(null); }
    let sig = '', mode = '';
    if (this.held?.src === 'bench') { const b = this.meta.bench[this.held.idx]; if (!b) { this.held = null; } else { mode = 'bench'; sig = 'B' + b.id + this.held.idx + ':' + (this.held.rot || 0); } }
    if (!mode && this.held?.src === 'board') { const l = this.layoutOf(this.held.uid); if (l) { mode = 'none'; } }
    if (!mode && this.selected) { const l = this.layoutOf(this.selected), p = g.run.pieces.find((x) => x.uid === this.selected); if (l) { mode = 'sel'; sig = 'S' + l.uid + l.id + l.lvl + l.rot + this.buffSig(p) + (p ? 1 : 0); } }
    if (!mode || mode === 'none') { if (!el.hidden) { el.hidden = true; el.innerHTML = ''; } this.sigs.panel = ''; return; }
    if (this.sigs.panel === sig && !el.hidden) return;
    this.sigs.panel = sig; el.hidden = false;
    if (mode === 'bench') {
      const b = this.meta.bench[this.held.idx], d = this.pdef(b.id);
      el.innerHTML = `<button class="x" data-a="close">✕</button><div class="hd"><span class="big">${d.icon}</span><div><div class="ttl">${esc(d.name)}</div><div class="sub">Tier ${d.tier || 1} · ${esc(d.kind || '')} · holding</div></div></div><div class="desc">${esc(d.desc || '')}</div>${this.mergeLines(b.id)}<div class="note hint">Tap a hex to place · R rotates (${(this.held.rot || 0) * 60}°) · Esc cancels</div><div class="acts"><button class="btn" data-a="rot">⟳ Rotate</button><button class="btn" data-a="sellbench">💰 Sell +${Math.floor(b.inv * 0.7)}</button></div>`;
      return;
    }
    const l = this.layoutOf(this.selected), d = this.pdef(l.id), p = g.run.pieces.find((x) => x.uid === l.uid);
    const stats = Object.keys(d.stats || {}).map((key) => {
      const base = d.stats[key]; const lv = (key === 'hp' || key === 'dmg' || key === 'heal') ? 1 + 0.5 * (l.lvl - 1) : 1; const buff = p?.buffs?.[key] || 0;
      const val = base * lv * (1 + buff);
      return `<div>${LABEL[key] || key}: <b>${fmt(val)}</b>${buff ? ` <span class="buff">+${Math.round(buff * 100)}%</span>` : ''}</div>`;
    }).join('');
    const adj = d.adj ? `<div class="note">Buffs ${SIDE_TXT[d.adj.to || 'all']}: ${Object.entries(d.adj.stats || {}).map(([k, v]) => `${LABEL[k] || k} +${Math.round(v * 100 * (1 + 0.35 * (l.lvl - 1)))}%`).join(', ')}${d.adj.kinds ? ' (' + d.adj.kinds.join('/') + ')' : ''}</div>` : '';
    const kb = d.kingBuff ? `<div class="note">${p?.ring1 ? '✔ Touching the king: ' : 'King aura (place next to king): '}${Object.entries(d.kingBuff).map(([k, v]) => `${k} ${fmt(v * (1 + 0.35 * (l.lvl - 1)))}`).join(', ')}</div>` : '';
    const arc = d.arc && d.arc < 360 ? `<div class="sub">Attack arc ${d.arc}° · facing ${l.rot * 60}°</div>` : '';
    const stars = 'Lv ' + l.lvl + (l.lvl >= 3 ? ' MAX' : '');
    const upC = this.game.upgradeCost(l);
    el.innerHTML = `<button class="x" data-a="close">✕</button><div class="hd"><span class="big">${d.icon}</span><div><div class="ttl">${esc(d.name)} <span style="color:var(--gold)">${stars}</span></div><div class="sub">Tier ${d.tier || 1} · ${esc(d.kind || '')} · <span id="php"></span></div></div></div><div class="desc">${esc(d.desc || '')}</div><div class="stats">${stats}</div>${arc}${adj}${kb}${this.mergeLines(l.id)}<div class="acts"><button class="btn" data-a="rot">⟳ Rotate</button><button class="btn" data-a="up" id="pUp">${l.lvl >= 3 ? 'MAX' : '⬆ ' + upC + '🪙'}</button><button class="btn" data-a="sell">💰 +${this.game.sellValue(l)}</button></div>`;
  }
  updatePanelDynamic() {
    if (this.el.panel.hidden || !this.selected) return;
    const l = this.layoutOf(this.selected); if (!l) return;
    const hpEl = this.el.panel.querySelector('#php'); const p = this.game.run.pieces.find((x) => x.uid === l.uid);
    if (hpEl) { const t = p ? `HP ${Math.ceil(p.hp)}/${Math.ceil(p.maxHp)}` : 'destroyed this run'; if (hpEl.textContent !== t) hpEl.textContent = t; }
    const up = this.el.panel.querySelector('#pUp'); if (up) up.disabled = l.lvl >= 3 || this.meta.gold < this.game.upgradeCost(l);
  }
  mergeLines(id) {
    const rs = this.recipesWith(id); if (!rs.length) return '';
    const lines = rs.slice(0, 4).map((r) => { const o = r.a === id ? r.b : r.a; return `${this.icon(id)}+${this.icon(o)} ${esc(this.name(o))} → ${this.icon(r.out)} ${esc(this.name(r.out))}`; });
    return `<div class="sub mg">Merges: ${lines.join(' · ')}${rs.length > 4 ? ` · +${rs.length - 4} more` : ''}</div>`;
  }

  // ------------------------------------------------------------------ ghost + merge hints (per frame while holding)
  updateHints() {
    const h = this.held, sc = this.scene, g = this.game;
    if (!h) return;
    let id, rot = h.rot || 0;
    if (h.src === 'bench') id = this.meta.bench[h.idx]?.id; else { const l = this.layoutOf(h.uid); id = l?.id; rot = l?.rot || 0; }
    if (!id) return;
    const cell = this.hover && H.inBoard(this.hover.q, this.hover.r) && !(this.hover.q === 0 && this.hover.r === 0) ? this.hover : null;
    sc.setGhost?.(id, cell, rot); sc.setHover?.(cell);
    const hl = [];
    const ownUid = h.src === 'board' ? h.uid : -1;
    const seen = new Set();
    for (const l of this.meta.layout) {
      if (l.uid === ownUid || !g.recipeFor(id, l.id)) continue;
      for (const [dq, dr] of H.DIRS) { const q = l.q + dq, r = l.r + dr; if (g.cellFree(q, r) && !seen.has(H.key(q, r))) { seen.add(H.key(q, r)); hl.push({ q, r, color: 0x59c4ff }); } }
    }
    if (cell) for (const [dq, dr] of H.DIRS) { const n = g.inLayout(cell.q + dq, cell.r + dr); if (n && n.uid !== ownUid && g.recipeFor(id, n.id)) hl.push({ q: n.q, r: n.r, color: 0xffd34d }); }
    const sig = hl.map((x) => x.q + ',' + x.r + x.color).join(';');
    if (sig !== this.hlSig) { this.hlSig = sig; sc.setHighlights?.(hl); }
  }

  // ------------------------------------------------------------------ tooltip
  showTip(id, x, y, shop) {
    const d = this.pdef(id); if (!d) return;
    const rs = this.recipesWith(id).slice(0, 5).map((r) => { const o = r.a === id ? r.b : r.a; return `${this.icon(id)}+${this.icon(o)} → ${this.icon(r.out)} ${esc(this.name(r.out))}`; }).join('<br>');
    const t = this.el.tip;
    t.innerHTML = `<h4>${d.icon} ${esc(d.name)}</h4><div class="dim">Tier ${d.tier || 1} · ${esc(d.kind || '')}${shop ? ' · 🪙' + this.game.priceOf(id) : ''}</div><div>${esc(d.desc || '')}</div>${rs ? `<div class="rc">${rs}</div>` : ''}`;
    t.hidden = false;
    const w = t.offsetWidth, h = t.offsetHeight;
    t.style.left = Math.max(6, Math.min(innerWidth - w - 6, x - w / 2)) + 'px';
    t.style.top = Math.max(6, y - h - 18) + 'px';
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
    const m = this.modal(`<h2>⏳ Time of Kings</h2><ol><li>Buy heroes and items from the shop, place them on the hexes around your <b>👑 King</b>. Place pieces <b>next to each other</b> to merge them into stronger ones (see 📖).</li><li>Press <b>Start</b> (Space) and survive until the <b>gold marker</b> on the timer. Then the <b>⏳ hourglass</b> (H) charges: press it to rewind time and start the next, longer round, keeping your gold and board.</li><li>If the king falls, time rewinds anyway: spend your gold and try again. Click a piece to rotate (R), upgrade (U) or sell it. Survive 120 seconds to win.</li></ol><div class="acts"><button class="btn primary" data-ok>Got it</button></div>`);
    m.querySelector('[data-ok]').onclick = () => { m.remove(); if (first) localStorage.setItem(TUT_KEY, '1'); };
    if (first) localStorage.setItem(TUT_KEY, '1');
  }
  confirmNew() {
    const m = this.modal(`<h2>New game?</h2><p>This erases your board, bench, gold and round.</p><div class="acts"><button class="btn" data-no>Cancel</button><button class="btn danger" data-yes>Erase and restart</button></div>`);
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
    for (const l of this.meta.layout) add(l.id); for (const b of this.meta.bench) add(b.id);
    if (ch) try { localStorage.setItem(OWNED_KEY, JSON.stringify([...this.owned])); } catch { /* ignore */ }
  }
  showBook(filter = '') {
    const g = this.game; const groups = new Map();
    for (const r of g.data.recipes) { if (!groups.has(r.out)) groups.set(r.out, []); groups.get(r.out).push(r); }
    const outs = [...groups.keys()].sort((a, b) => (this.pdef(a)?.tier || 0) - (this.pdef(b)?.tier || 0) || this.name(a).localeCompare(this.name(b)));
    const f = filter.trim().toLowerCase();
    const have = (id) => this.owned.has(id);
    const ing = (id) => `<span class="ing${have(id) ? '' : ' no'}">${this.icon(id)} ${esc(this.name(id))}</span>`;
    const body = outs.filter((o) => !f || this.name(o).toLowerCase().includes(f) || groups.get(o).some((r) => this.name(r.a).toLowerCase().includes(f) || this.name(r.b).toLowerCase().includes(f))).map((o) => {
      const d = this.pdef(o) || {}; const rs = groups.get(o);
      const known = have(o) || rs.some((r) => have(r.a) && have(r.b));
      return `<div class="rg${known ? '' : ' lock'}"><div class="h"><span class="big">${known ? d.icon || '❔' : '❔'}</span><div><b>${esc(d.name || o)}</b> <span class="dim">T${d.tier || '?'}</span></div></div><div class="d">${known ? esc(d.desc || '') : 'Own both ingredients to learn more.'}</div>${rs.map((r) => `<div class="rp">${ing(r.a)} + ${ing(r.b)} → ${this.icon(o)}</div>`).join('')}</div>`;
    }).join('');
    const existing = this.el.modals.querySelector('.bookmodal');
    const html = `<h2>📖 Recipes (${outs.length})</h2><div class="book"><input placeholder="Filter by name…" value="${esc(filter)}" />${body || '<p>Nothing matches.</p>'}</div><div class="acts"><button class="btn" data-x>Close</button></div>`;
    if (existing) { existing.querySelector('.card').innerHTML = html; } else { const m = this.modal(html); m.classList.add('bookmodal'); }
    const m = this.el.modals.querySelector('.bookmodal'); const inp = m.querySelector('input');
    m.querySelector('[data-x]').onclick = () => m.remove();
    inp.oninput = () => { const v = inp.value; this.showBook(v); const n = this.el.modals.querySelector('.bookmodal input'); n.focus(); n.setSelectionRange(v.length, v.length); };
  }
}
