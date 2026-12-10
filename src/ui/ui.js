// Time of Kings: DOM UI (HUD, shop, bench, selection panel, recipe book, banners, tutorial) + pointer input.
import { ART } from '../../assets/art/index.js?v=45ef186';
import * as H from '../sim/hex.js?v=45ef186';
import { RARITIES, GOLD, HEAL_CAP, REGEN_HEAL } from '../sim/sim.js?v=45ef186';
import { FOODS, usableFood } from '../data/food.js?v=45ef186';
import { GRAVE_MAX, GRAVE_STEP } from '../data/ground.js?v=45ef186';
import { showArchive, boostText } from './profileUi.js?v=45ef186';
import { researchLevel } from '../sim/profile.js?v=45ef186';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = (v) => (Math.abs(v - Math.round(v)) < 0.05 ? String(Math.round(v)) : v.toFixed(1));
const LABEL = { hp: 'HP', dmg: 'Damage', range: 'Range', rate: 'Rate', heal: 'Heal', armor: 'Armor' };
const ANVIL = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M2 14h12l1.5-1.5H22V10H9L7 8H2z" fill="currentColor"/><path d="M6 14v3h8v-3z" fill="currentColor" opacity=".8"/><path d="M4 19h12v2H4z" fill="currentColor" opacity=".7"/><path d="M15.5 2.5l4 4-2 2-4-4z" fill="currentColor"/><path d="M14.2 5.8L9 11" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
const OWNED_KEY = 'timeofkings.owned.v1';
const TUT_KEY = 'timeofkings.tut.v1';
const THEME_ICON = { fire: '🔥', frost: '❄️', storm: '⚡', holy: '✨', poison: '☠️', shadow: '🌑', plant: '🌿', machine: '⚙️', gem: '💎', beast: '🐾', blood: '🩸' };
const ROLE_ICON = { melee: '⚔️', ranged: '🏹', caster: '🔮', trap: '🪤', wall: '🧱', support: '💚', summon: '👥', buff: '📈', ward: '🛡️' };
const REROLL_OFFER = 15;
const css = (c, d = '#e0b250') => (c == null ? d : typeof c === 'number' ? '#' + c.toString(16).padStart(6, '0') : String(c));
const SIDE_TXT = { all: 'all neighbours', front: 'front neighbours', back: 'rear neighbours', sides: 'side neighbours', tip: 'the tip neighbour', rear: 'the rear neighbour' };

export class UI {
  constructor({ game, scene, canvas, root, ctrl }) {
    this.game = game; this.scene = scene; this.canvas = canvas; this.root = root; this.ctrl = ctrl;
    this.held = null;       // dragging: {src:'shop',idx,drag:true} | {src:'board',uid,drag:true}
    this.shopSel = null;    // shop offer index whose info is open
    this.recipeOpen = false; // hammer-and-anvil recipe view in the info panel
    this.selected = null;   // uid
    this.down = null; this.sd = null;
    this.cache = {}; this.sigs = {}; this.hlSig = ''; this._flashes = new Map(); this._pairs = null;
    this.phase = 'plan'; this.speed = 1;
    this.offerSig = ''; this.offerDismissed = false; this.offerSel = null; this.kingSel = null; this.kingBanner = ''; this.tagHl = null; this.lastKingId = undefined;
    try { this.owned = new Set(JSON.parse(localStorage.getItem(OWNED_KEY) || '[]')); } catch { this.owned = new Set(); }
    this.build();
    this.bind();
    this.refresh(true);
  }

  // ------------------------------------------------------------------ data helpers
  get meta() { return this.game.meta; }
  pdef(id) { return this.game.data.pieces[id]; }
  name(id) { return this.pdef(id)?.name || id; }
  /** A king's painted portrait, or a crown in his colour. */
  kingFace(id) { const k = this.kdef(id); return ART.has('king_' + id) ? `<img class="art kface" src="assets/art/king_${id}.webp" alt="♛" draggable="false">` : `<span class="kface" style="color:${css(k?.accent, '#ffe3a0')}">♛</span>`; }
  researchNote(id, d) {
    const P = this.game.profile, lv = P ? researchLevel(P, id, this.game.madeFrom) : 0;
    return lv ? `<div class="note research">📜 Research ${lv}: ${boostText(d, lv)}</div>` : '';
  }
  /** Painted card art when there is some, otherwise the emoji. Always returns HTML. */
  icon(id) { const e = this.pdef(id)?.icon || '❔'; return ART.has(id) ? `<img class="art" src="assets/art/${id}.webp" alt="${e}" draggable="false">` : e; }
  layoutOf(uid) { return this.meta.layout.find((l) => l.uid === uid); }
  canEdit() { return this.phase === 'plan' && this.game.editable(); }
  rarity(id) { return this.pdef(id)?.rarity ?? 0; }
  rname(id) { return RARITIES[this.rarity(id)]; }
  lockedToast() { this.toast('Locked during the fight. Build between rounds.', true); }
  kdef(id = this.meta.king) { return (id && (this.game.data.kings || {})[id]) || null; }
  kingColor(id) { const k = this.kdef(id); return css(k?.color); }
  tagChip(t, extra = '') { const ic = THEME_ICON[t] || ROLE_ICON[t] || '◆'; return `<button class="tag${ROLE_ICON[t] ? ' role' : ''}" data-tag="${esc(t)}" ${extra}><span>${ic}</span>${esc(t)}</button>`; }
  tagChips(tags, interactive = true) { return (tags || []).length ? `<div class="tags">${tags.map((t) => interactive ? this.tagChip(t) : `<span class="tag static${ROLE_ICON[t] ? ' role' : ''}"><span>${THEME_ICON[t] || ROLE_ICON[t] || '◆'}</span>${esc(t)}</span>`).join('')}</div>` : ''; }
  koBadge(d) { if (!d?.kingOnly) return ''; const k = this.kdef(d.kingOnly); return `<span class="kbd" style="--kc:${css(k?.color)}">♛ ${esc(k?.name || d.kingOnly)}</span>`; }
  offerPending() { return !!this.meta.offer; }
  needKing() { return !this.meta.king && Object.keys(this.game.data.kings || {}).length > 0 && typeof this.game.chooseKing === 'function'; }
  rerollCost() { return this.game.rerollCost?.() ?? GOLD.reroll; }
  recipesWith(id) { return this.game.data.recipes.filter((r) => r.ins.includes(id)); }

  // ------------------------------------------------------------------ DOM
  build() {
    this.root.innerHTML = `
    <div class="fx"></div>
    <div class="hud">
      <div class="row top">
        <div class="tl"><div class="chip" id="round">Round <b>1</b> · <span>10s</span></div></div>
        <div class="king"><div class="bar hp" title="King"><i class="hp"></i><i class="sh"></i><span>👑</span></div><div class="mbar mana"><i></i><span id="mTxt">💠 0/0</span></div></div>
        <div class="tr"><button class="btn" id="bPause" aria-label="Pause" hidden>⏸</button></div>
      </div>
      <div class="row owned" id="owned"><button class="kbadge" id="kBadge" aria-label="King info">♛</button><div class="orow" id="oRow"></div><button class="btn pulse" id="bOffer" hidden>Choose a boon</button><div class="tools"><button class="btn" id="bBook" title="Recipe book">📖</button><button class="btn" id="bMenu" title="Menu">☰</button></div></div>
    </div>
    <div class="menu" id="menu" hidden>
      <button class="btn" data-m="archive">🏰 Royal Archive</button>
      <button class="btn" data-m="help">❓ How to play</button>
      <button class="btn danger" data-m="new">🗑 New game</button>
    </div>
    <div class="toasts" id="toasts"></div>
    <div class="banner" id="banner"></div>
    <div class="dock">
      <div class="panel" id="panel" hidden></div>
      <div class="shop" id="shop"></div>
      <div class="sellzone" id="sell"><span>🗑</span><b>Drop here to sell</b><i id="sellv"></i></div>
      <div class="dockbar">
        <div class="chip gold" id="gold">🪙 <b>0</b></div>
        <div class="timeslot">
          <button class="glass go" id="bStart" aria-label="Hold to start" title="Hold for 2 seconds to start (Space)"><span class="ico">▶</span><small>HOLD</small></button>
          <button class="glass" id="bGlass" aria-label="Hourglass" title="Hourglass (H): rewind time and start the next round" hidden><span class="ico">⏳</span></button>
        </div>
        <button class="btn speed" id="bSpeed" title="Hold for triple speed (F)">⏩ <b>3x</b></button>
      </div>
    </div>
    <div class="tip" id="tip" hidden></div>
    <div id="modals"></div>`;
    const q = (s) => this.root.querySelector(s);
    this.el = {
      gold: q('#gold'), goldB: q('#gold b'), round: q('#round'), hp: q('.bar i.hp'), sh: q('.bar i.sh'), hpTxt: q('.bar span'),
      start: q('#bStart'), pause: q('#bPause'), speed: q('#bSpeed'),
      book: q('#bBook'), menuB: q('#bMenu'), glass: q('#bGlass'), menu: q('#menu'), toasts: q('#toasts'), banner: q('#banner'),
      panel: q('#panel'), dock: q('.dock'), sell: q('#sell'), sellv: q('#sellv'), mana: q('.mbar i'), mTxt: q('#mTxt'), shop: q('#shop'), tip: q('#tip'), modals: q('#modals'), kBadge: q('#kBadge'), oRow: q('#oRow'), bOffer: q('#bOffer'),
    };
  }

  setText(key, el, v) { if (this.cache[key] !== v) { this.cache[key] = v; el.textContent = v; } }
  setStyle(key, el, prop, v) { if (this.cache[key] !== v) { this.cache[key] = v; el.style[prop] = v; } }

  // ------------------------------------------------------------------ input binding
  bind() {
    const el = this.el;
    // start: held for two seconds (finger, mouse, Space or Enter); letting go early rewinds
    el.start.addEventListener('pointerdown', (e) => { if (e.button !== 0) return; e.preventDefault(); try { el.start.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ } this.ctrl.holdStart(true); });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) el.start.addEventListener(ev, () => this.ctrl.holdStart(false));
    el.start.addEventListener('contextmenu', (e) => e.preventDefault());
    el.start.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); if (!e.repeat) this.ctrl.holdStart(true); } });
    addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') this.ctrl.holdStart(false); });
    addEventListener('blur', () => this.ctrl.holdStart(false));
    el.pause.onclick = () => this.ctrl.togglePause();
    // speed: triple only while held (finger, mouse or the F key)
    el.speed.addEventListener('pointerdown', (e) => { e.preventDefault(); try { el.speed.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ } this.ctrl.fast(true); });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) el.speed.addEventListener(ev, () => this.ctrl.fast(false));
    el.speed.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('keyup', (e) => { if (e.key === 'f' || e.key === 'F') this.ctrl.fast(false); });
    addEventListener('blur', () => this.ctrl.fast(false));
    el.glass.onclick = () => this.ctrl.hourglass();
    el.book.onclick = () => this.showBook();
    el.kBadge.onclick = () => this.showKingInfo();
    el.bOffer.onclick = () => { this.offerDismissed = false; this.updateFlow(); };
    el.oRow.addEventListener('click', (e) => { const b = e.target.closest('[data-o]'); if (b) this.showOwned(b.dataset.o, b.dataset.id); });
    el.menuB.onclick = () => { el.menu.hidden = !el.menu.hidden; };
    el.menu.onclick = (e) => { const b = e.target.closest('[data-m]'); if (!b) return; el.menu.hidden = true; if (b.dataset.m === 'help') this.showHelp(); else if (b.dataset.m === 'archive') showArchive(this); else this.confirmNew(); };

    // shop: tap = info, drag onto the board (or the area around it) = buy
    el.shop.addEventListener('click', (e) => {
      const hb = e.target.closest('[data-hold]'); if (hb) { if (this.game.toggleKeep(+hb.dataset.hold)) { this.afterEdit(); } return; }
      if (e.target.closest('.rerollslot')) { if (!this.canEdit()) return this.lockedToast(); if (this.game.reroll()) { this.shopSel = null; this.afterEdit(); } else this.toast(`Need ${this.rerollCost()} gold to reroll`, true); }
    });
    el.shop.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      if (e.target.closest('[data-hold]')) return;
      const s = e.target.closest('.shopslot'); if (!s || s.classList.contains('sold')) return;
      this.sd = { idx: +s.dataset.i, x: e.clientX, y: e.clientY, moved: false };
    });
    el.mana.parentElement.addEventListener('click', () => this.showManaHelp());
    el.panel.addEventListener('click', (e) => this.panelClick(e));

    // canvas
    const cv = this.canvas;
    this.ptrs = new Map(); this.pinch = null;
    cv.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') { this.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (this.ptrs.size === 2) { const [a, b] = [...this.ptrs.values()]; this.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }; this.pinchT = performance.now(); this.down = null; if (this.held?.drag) this.setHeld(null); return; } if (this.ptrs.size > 2) return; } this.onCanvasDown(e); });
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
    if (k === ' ') { e.preventDefault(); if (e.repeat) return; if (this.phase === 'plan') this.ctrl.holdStart(true); else this.ctrl.togglePause(); }
    else if (k === 'h' || k === 'H') this.ctrl.hourglass();
    else if (k >= '1' && k <= '6') this.buy(+k - 1);
    else if (k === 'r' || k === 'R') this.rotateCurrent();
    else if (k === 'b' || k === 'B') this.showBook();
    else if (k === 'f' || k === 'F') this.ctrl.fast(true);
  }

  onCanvasDown(e) {
    if (e.button !== 0) return;
    this.el.menu.hidden = true;
    const uid = this.scene.pieceAt(e.clientX, e.clientY);
    this.down = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, uid, moved: false, camera: false };
  }

  dragEnd() { if (this.held) { this.held = null; this.scene.setGhost?.(null, null, 0); this.hlSig = ''; } this.el.dock.classList.remove('selling'); this.el.sell.classList.remove('hot'); }

  onMove(e) {
    if (this.ptrs?.has(e.pointerId)) {
      this.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.pinch && this.ptrs.size === 2) { const [a, b] = [...this.ptrs.values()]; const nd = Math.hypot(a.x - b.x, a.y - b.y) || 1, mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2; this.scene.zoom?.(this.pinch.d / nd); this.scene.cameraNudge?.(mx - this.pinch.mx, my - this.pinch.my); this.pinch.d = nd; this.pinch.mx = mx; this.pinch.my = my; this.pinchT = performance.now(); return; }
    }
    const d = this.down, sd = this.sd;
    if (sd && !sd.moved && Math.hypot(e.clientX - sd.x, e.clientY - sd.y) > 9) {
      sd.moved = true;
      if (this.canEdit()) { this.held = { src: 'shop', idx: sd.idx, drag: true }; this.closeCard(); } // no info card while dragging: it would cover the board
    }
    if (d) {
      if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 7) {
        d.moved = true;
        if (d.uid && this.canEdit()) { this.held = { src: 'board', uid: d.uid, drag: true }; this.closeCard(); }
        else d.camera = true;
      }
      if (d.camera) { if (e.shiftKey || e.buttons & 4) this.scene.cameraNudge?.(e.clientX - d.lx, e.clientY - d.ly); else this.scene.pan?.(e.clientX - d.lx, e.clientY - d.ly); } // one finger / mouse pans; two fingers (or shift-drag) spin
      d.lx = e.clientX; d.ly = e.clientY;
    }
    this.pointer = { x: e.clientX, y: e.clientY };
    const selling = this.held?.src === 'board';
    this.el.dock.classList.toggle('selling', !!selling);
    if (selling) { const l = this.layoutOf(this.held.uid); if (l) this.setText('sellv', this.el.sellv, `+${this.game.sellValue(l)} 🪙`); this.el.sell.classList.toggle('hot', !!document.elementFromPoint(e.clientX, e.clientY)?.closest('#sell')); }
    const over = document.elementFromPoint(e.clientX, e.clientY) === this.canvas;
    this.hover = over ? this.scene.cellAt(e.clientX, e.clientY) : null; this.overCanvas = over;
  }

  onUp(e) {
    if (e.pointerType === 'touch' && (this.pinch || this.ptrs?.size > 0 || performance.now() - (this.pinchT || -1e9) < 300)) { this.down = null; this.sd = null; this.dragEnd(); return; }
    const sd = this.sd, d = this.down, held = this.held; this.sd = null; this.down = null;
    const overCanvas = document.elementFromPoint(e.clientX, e.clientY) === this.canvas;
    if (sd) {
      if (!sd.moved) { this.recipeOpen = false; this.shopSel = this.shopSel === sd.idx ? null : sd.idx; this.select(null, true); this.refresh(true); return; }
      this.dragEnd();
      if (held && overCanvas) this.buyAt(sd.idx, this.scene.cellAt(e.clientX, e.clientY), this.scene.groundPoint?.(e.clientX, e.clientY), true); else this.refresh(true);
      return;
    }
    if (held?.src === 'board') {
      const overSell = !!document.elementFromPoint(e.clientX, e.clientY)?.closest('#sell');
      this.dragEnd();
      if (overSell) { this.sellUid(held.uid); return; }
      const c = overCanvas ? this.scene.cellAt(e.clientX, e.clientY) : null; const l = this.layoutOf(held.uid);
      if (c && l && !(l.q === c.q && l.r === c.r) && this.canEdit()) { if (!this.game.move(held.uid, c.q, c.r) && this.game.err) this.toast(this.game.err, true); this.afterEdit(); }
      this.refresh(true); return;
    }
    if (!d || !overCanvas) return;
    if (!d.moved) {
      const uid = this.scene.pieceAt(e.clientX, e.clientY);
      this.shopSel = null;
      const pend = this.pendingTile; this.setPendingTile(null);
      if (uid) this.select(uid);
      else {
        const c = this.scene.cellAt(e.clientX, e.clientY); const l = c && this.game.inLayout(c.q, c.r);
        if (c && !l && !this.game.owns(c.q, c.r)) { this.select(null); this.tapTile(c, pend); }
        else this.select(l ? l.uid : null);
      }
    }
  }
  setPendingTile(c) { this.pendingTile = c; this.scene.setPendingTile?.(c); }
  /** Tap a locked tile once to mark it (shows the price), tap it again to buy it. */
  tapTile(c, pend) {
    const g = this.game;
    if (!g.canBuyTile(c.q, c.r)) { this.toast('Expand from tiles you already own', true); return; }
    if (!this.canEdit()) return this.lockedToast();
    const cost = g.tileCost();
    if (pend && pend.q === c.q && pend.r === c.r) { if (g.buyTile(c.q, c.r)) { this.toast(`Tile bought (-${cost} 🪙)`); this.afterEdit(); } else this.toast(g.err || 'Cannot buy', true); return; }
    this.setPendingTile({ q: c.q, r: c.r }); this.toast(g.meta.gold >= cost ? `New tile: ${cost} 🪙. Tap it again to buy.` : `New tile: ${cost} 🪙 (not enough gold yet)`);
  }

  // ------------------------------------------------------------------ actions
  buyAt(idx, cell, gp, dragged) {
    if (!this.canEdit()) return this.lockedToast();
    const l = this.game.buy(idx, cell?.q, cell?.r, undefined, gp?.x, gp?.z);
    if (!l) { this.toast(this.game.err || 'Cannot buy', true); this.refresh(true); return; }
    this.shopSel = null; this.select(dragged ? null : l.uid, true); this.afterEdit();
  }
  buy(i) { // keyboard 1-6: buy next to the king
    if (!this.game.meta.shop[i]) return;
    this.buyAt(i, null);
  }
  rotateCurrent() {
    if (!this.selected) return;
    if (!this.canEdit()) return this.lockedToast();
    if (!this.game.rotate(this.selected)) return this.toast(this.game.err || 'Cannot rotate', true);
    this.afterEdit();
  }
  sellUid(uid) {
    const l = this.layoutOf(uid); if (!l || !this.canEdit()) return;
    const v = this.game.sellValue(l), relic = this.pdef(l.id)?.relic; this.game.sell(uid); this.select(null); this.toast(relic ? 'Relic picked up. It waits above the shop.' : `Sold for ${v} gold`); this.afterEdit();
  }
  panelClick(e) {
    const tg = e.target.closest('[data-tag]'); if (tg) { this.tagHighlight(tg.dataset.tag); return; }
    const b = e.target.closest('[data-a]'); if (!b || b.disabled) return;
    const a = b.dataset.a;
    if (a === 'close') { this.select(null, true); this.shopSel = null; this.refresh(true); }
    else if (a === 'rec') { this.recipeOpen = !this.recipeOpen; this.sigs.panel = ''; this.refresh(true); }
    else if (a === 'buy') { if (this.shopSel != null) this.buyAt(this.shopSel, null); }
    else if (a === 'rot') this.rotateCurrent();
  }
  tagHighlight(tag) {
    const n = this.meta.layout.filter((l) => this.pdef(l.id)?.tags?.includes(tag)).length;
    this.tagHl = { tag, until: performance.now() + 2200 }; this.hlSig = '';
    this.toast(n ? `${n} ${tag} piece${n > 1 ? 's' : ''} on the board` : `No ${tag} pieces on the board yet`, !n);
  }
  afterEdit() { this.ctrl.save(); this.refresh(true); }
  select(uid, silent) { if (uid !== this.selected) this.recipeOpen = false; this.selected = uid; if (uid != null) this.shopSel = null; this.scene.setSelected?.(uid); if (!silent) this.refresh(true); }
  closeCard() { this.shopSel = null; this.recipeOpen = false; this.select(null, true); this.refresh(true); }
  cancelAll() { this.dragEnd(); this.shopSel = null; this.select(null, true); this.scene.setGhost?.(null, null, 0); this.scene.setHighlights?.([]); this.refresh(true); }

  // ------------------------------------------------------------------ per-frame update
  /** st = { phase, speed, view } */
  update(st) {
    const wasPlan = this.phase === 'plan'; this.phase = st.phase; this.speed = st.speed;
    const fight = st.phase !== 'plan'; this.root.classList.toggle('fight', fight);
    if (fight && wasPlan) { this.shopSel = null; this.held = null; this.select(null, true); this.recipeOpen = false; for (const m of [...this.el.modals.children]) if (!m.classList.contains('kingsel')) m.remove(); this.el.menu.hidden = true; this.refresh(true); }
    this.el.panel.classList.toggle('dragging', !!this.held?.drag); // the info card stays out of the way while dragging
    const g = this.game, m = this.meta, v = st.view, el = this.el;
    const target = g.target();
    // gold + round
    const gold = Math.floor(m.gold);
    if (this.cache.gold !== gold) { if (this.cache.gold != null && gold > this.cache.gold) { el.gold.classList.remove('pop'); void el.gold.offsetWidth; el.gold.classList.add('pop'); } this.cache.gold = gold; el.goldB.textContent = gold; }
    this.setText('round', el.round.querySelector('b'), String(m.round));
    this.setText('target', el.round.querySelector('span'), `${st.phase === 'plan' ? target : Math.max(0, Math.ceil(target - st.view.t))}s`); // counts down during the fight
    // king
    const k = v.king, hpPct = Math.max(0, k.hp / k.maxHp) * 100, shMax = Math.max(1, g.run.king.shieldMax || 1);
    this.setStyle('hp', el.hp, 'width', hpPct + '%');
    this.setStyle('sh', el.sh, 'width', Math.min(100, (k.shield / shMax) * 100) + '%');
    this.setText('hpTxt', el.hpTxt, `👑 ${Math.ceil(k.hp)}/${k.maxHp}${k.shield > 0.5 ? ' 🛡' + Math.ceil(k.shield) : ''}${k.heal > 0 && k.hp < k.maxHp ? `  ⏳+${Math.ceil(Math.min(k.heal, k.maxHp - k.hp))}` : ''}`);
    // mana
    const mx = v.maxMana ?? g.run.maxMana, mn = v.mana ?? g.run.mana;
    this.setStyle('mana', el.mana, 'width', Math.max(0, Math.min(100, (mn / mx) * 100)) + '%');
    this.setText('mTxt', el.mTxt, `💠 ${Math.floor(mn)}/${Math.floor(mx)}  (+${g.run.manaRegen.toFixed(1)}/s)`);
    // buttons: Start and the hourglass share one spot (building: Start; fighting: hourglass)
    const starting = st.phase === 'plan' || st.phase === 'winding' || st.phase === 'unwinding';
    el.start.hidden = !starting; el.glass.hidden = starting;
    const wait = st.phase === 'plan' && this.offerPending() && !this.needKing();
    this.setText('startIco', el.start.firstElementChild, wait ? '🎁' : '▶');
    this.setText('startLbl', el.start.lastElementChild, wait ? 'PICK' : 'HOLD');
    this.setStyle('wind', el.start, 'cssText', `--p:${(st.wind || 0).toFixed(3)}`);
    el.start.classList.toggle('winding', st.phase === 'winding');
    el.pause.hidden = st.phase !== 'run' && st.phase !== 'paused';
    this.setText('pause', el.pause, st.phase === 'paused' ? '▶' : '⏸');
    el.speed.classList.toggle('on', st.speed > 1);
    const ready = g.charged() && (st.phase === 'run' || st.phase === 'paused');
    const prog = st.phase === 'rewinding' ? 1 : Math.min(1, g.run.t / target);
    this.setStyle('ring', el.glass, 'cssText', `--p:${prog.toFixed(3)}`);
    el.glass.classList.toggle('ready', ready); el.glass.disabled = !ready;
    // shop affordability
    const locked = !this.canEdit(); el.shop.classList.toggle('locked', locked);
    for (const s of el.shop.querySelectorAll('.shopslot')) { const id = s.dataset.id; s.classList.toggle('poor', !s.classList.contains('sold') && m.gold < this.game.priceOf(id)); s.classList.toggle('match', !!id && m.layout.some((l) => this.game.isPartner(id, l.id))); }
    const rr = el.shop.querySelector('.rerollslot'); if (rr) rr.classList.toggle('poor', m.gold < this.rerollCost());
    this.updateFlow();
    const pend = this.offerPending() || this.needKing();
    this.updateOwned();
    const rr0 = el.shop.querySelector('.rerollslot'); if (rr0) { this.setText('rrc', rr0.lastElementChild, `🪙${this.rerollCost()}`); }
    this.refresh(false);
    this.trackOwned();
    this.updateHints();
    // panel dynamic parts
    this.updatePanelDynamic();
  }

  // ------------------------------------------------------------------ shop / panel
  refresh(force) {
    const m = this.meta;
    const sig = m.shop.join(',') + '|' + (m.keep || []).map(Boolean).join('') + '|' + m.rolls + '|' + m.king + '|' + m.rolls + '|' + m.round + '|' + this.shopSel + '|' + (this.held?.idx ?? '');
    if (force || this.sigs.sb !== sig) { this.sigs.sb = sig; this.renderShop(); }
    this.renderPanel();
  }
  renderShop() {
    const g = this.game, m = this.meta;
    let html = m.shop.map((id, i) => {
      if (!id) return `<div class="slot shopslot sold" data-i="${i}"><span class="ic">·</span></div>`;
      const d = this.pdef(id); if (!d) return '';
      const sel = this.shopSel === i ? ' held' : '';
      if (d.relic) return `<button class="slot shopslot relicslot r${this.rarity(id)}${sel}" data-i="${i}" data-id="${id}"><span class="ic">${this.icon(id)}</span><span class="nm">${esc(d.name)}</span><span class="co">Place</span></button>`;
      return `<button class="slot shopslot r${this.rarity(id)}${sel}" data-i="${i}" data-id="${id}"><span class="k">${i + 1}</span><span class="ic">${this.icon(id)}</span><span class="nm">${esc(d.name)}</span><span class="co">🪙${g.priceOf(id)}</span><span class="hold${m.keep?.[i] ? ' on' : ''}" data-hold="${i}" title="Hold: keep this card through rerolls">📌</span>${d.kingOnly ? `<span class="ko" style="--kc:${this.kingColor(d.kingOnly)}">♛</span>` : ''}</button>`;
    });
    // unplaced relics get their own row above the shop
    const relics = html.filter((_, i) => this.pdef(m.shop[i])?.relic), rest = html.filter((_, i) => !this.pdef(m.shop[i])?.relic && !(i >= g.shopSlots()));
    html = rest.join('');
    html = `<button class="slot rerollslot" title="Reroll shop"><span class="ic">🎲</span><span>🪙${this.rerollCost()}</span></button>` + html;
    this.el.shop.innerHTML = (relics.length ? `<div class="relicrow">${relics.join('')}</div>` : '') + html;
    this.cache.gold = null;
  }
  buffSig(p) { return p ? JSON.stringify(p.buffs) : ''; }
  rarBadge(id) { return `<span class="rar r${this.rarity(id)}">${this.rname(id)}</span>`; }
  manaLines(id, p) {
    const d = this.pdef(id), out = [];
    if (d.mana > 0) { const c = p ? this.game.manaCost(p) : d.mana; out.push(`💠 Spends <b>${fmt(c)}</b> mana per ${d.attack?.type === 'heal' ? 'heal' : 'cast'}${p && c < d.mana - 0.01 ? ` <span class="buff">(base ${d.mana})</span>` : ''}; fizzles if the pool is empty.`); }
    else if (d.mana === 0) out.push('💠 Costs no mana.');
    if (d.pool != null || d.manaRegen) out.push(`💠 Mana pool <b>+${fmt(d.pool || 0)}</b>${d.manaRegen ? `, refills <b>+${fmt(d.manaRegen)}</b>/s faster` : ''}.`);
    const mc = d.adj?.stats?.manaCost; if (mc) out.push(`💠 Neighbours spend <b>${Math.round(-mc * 100)}%</b> less mana.`);
    return out.length ? `<div class="note mana">${out.join('<br>')}</div>` : '';
  }
  statsHtml(d, lvl = 1, buffs = {}) {
    return Object.keys(d.stats || {}).map((key) => {
      const base = d.stats[key]; const lv = (key === 'hp' || key === 'dmg' || key === 'heal') ? 1 + 0.5 * (lvl - 1) : 1; const buff = buffs[key] || 0;
      return `<div>${LABEL[key] || key}: <b>${fmt(base * lv * (1 + buff))}</b>${buff ? ` <span class="buff">${buff > 0 ? '+' : ''}${Math.round(buff * 100)}%</span>` : ''}</div>`;
    }).join('');
  }
  descHtml(t) { return esc(t || '').replace(/\*/g, '<span class="star">★</span>'); }
  healNote(d) { return d.attack?.type === 'heal' || d.kingBuff?.regen || /(heals?|mends?) the king|king (heals|health)/i.test(d.desc || '') ? `<div class="note">⏳ Healing is rare: it arrives only when time rewinds, at most ${Math.round(HEAL_CAP * 100)}% of the king's health per round.</div>` : ''; }
  spaces(d) { const n = d.shape?.length || 1; return n > 1 ? `<span class="sp">⬡ ${n} spaces</span>` : ''; }
  /** Recipe view: partners are shown, results are black silhouettes until the player has owned them. */
  recipesHtml(id) {
    const rs = this.recipesWith(id);
    if (!rs.length) return '<div class="note">Nothing combines with this piece. It is already as grand as it gets.</div>';
    return '<div class="rlist">' + rs.map((r) => {
      const others = [...r.ins]; others.splice(others.indexOf(id), 1);
      const out = r.out, known = this.owned.has(out);
      const res = known ? `<span class="rout r${this.rarity(out)}"><span>${this.icon(out)}</span><small>${esc(this.name(out))}</small></span>` : `<span class="rout sil r${this.rarity(out)}"><span class="silic">${this.icon(out)}</span><small>???</small></span>`;
      const ing = others.map((o) => `<span class="plus">+</span><span class="rin${this.owned.has(o) ? '' : ' dim'}"><span>${this.icon(o)}</span><small>${esc(this.name(o))}</small></span>`).join('');
      return `<div class="rrow"><span class="rin">${this.icon(id)}</span>${ing}<span class="arrow">→</span>${res}</div>`;
    }).join('') + '</div>';
  }
  renderPanel() {
    const g = this.game, el = this.el.panel;
    if (this.selected && !this.layoutOf(this.selected)) { this.selected = null; this.scene.setSelected?.(null); }
    let sig = '', mode = '';
    const locked = !this.canEdit();
    if (this.shopSel != null) { const id = this.meta.shop[this.shopSel]; if (!id) this.shopSel = null; else { mode = 'shop'; sig = 'H' + this.shopSel + id + (locked ? 1 : 0) + (this.meta.gold >= g.priceOf(id) ? 1 : 0); } }
    if (!mode && this.selected) { const l = this.layoutOf(this.selected), p = g.run.pieces.find((x) => x.uid === this.selected); if (l) { const pl = g.planCombos(); mode = 'sel'; sig = 'S' + l.uid + l.id + l.lvl + l.rot + this.buffSig(p) + this.tagSig(p) + (p ? 1 : 0) + (locked ? 1 : 0) + pl.map((c) => c.uids.join('>')).join() + pl.blocked.map((c) => c.uids.join('x')).join(); } }
    if (!mode) { if (!el.hidden) { el.hidden = true; el.innerHTML = ''; } this.sigs.panel = ''; return; }
    sig += (this.recipeOpen ? 'R' + this.owned.size : '');
    if (this.sigs.panel === sig && !el.hidden) return;
    this.sigs.panel = sig; el.hidden = false;
    const head = (id, extra, sub) => { const d = this.pdef(id); return `<button class="x" data-a="close">✕</button><div class="hd"><span class="big">${this.icon(id)}</span><div><div class="ttl">${esc(d.name)} ${extra} ${this.rarBadge(id)} ${this.koBadge(d)}</div><div class="sub">${sub}</div></div><button class="anvil${this.recipeOpen ? ' on' : ''}" data-a="rec" title="Recipes" aria-label="Recipes">${ANVIL}</button></div>${this.tagChips(d.tags)}`; };
    if (mode === 'shop') {
      const id = this.meta.shop[this.shopSel], d = this.pdef(id), price = g.priceOf(id);
      const body = this.recipeOpen ? this.recipesHtml(id) : `<div class="desc">${this.descHtml(d.desc)}</div><div class="stats">${this.statsHtml(d)}</div>${this.researchNote(id, d)}${this.adjLine(d, 1)}${this.scaleLine(d, null)}${this.perAdjLine(d, null)}${this.manaLines(id)}${this.healNote(d)}`;
      el.innerHTML = `${head(id, '', `${esc(d.relic ? 'relic' : d.kind || '')}${d.arc && d.arc < 360 ? ' · arc ' + d.arc + '°' : ''}${d.solid ? ' · blocks enemies' : ''} ${this.spaces(d)}`)}${body}<div class="acts"><button class="btn primary" data-a="buy" ${locked || this.meta.gold < price ? 'disabled' : ''}>${d.relic ? 'Place on the board' : `Buy · 🪙${price}`}</button></div>`;
      return;
    }
    const l = this.layoutOf(this.selected), d = this.pdef(l.id), p = g.run.pieces.find((x) => x.uid === l.uid);
    const kb = d.kingBuff ? `<div class="note">${p?.ring1 ? '✔ Touching the king: ' : 'King aura (place next to king): '}${Object.entries(d.kingBuff).map(([k, v]) => k === 'regen' ? `+${fmt(v * (1 + 0.35 * (l.lvl - 1)) * REGEN_HEAL)} health at rewind` : `${k} ${fmt(v * (1 + 0.35 * (l.lvl - 1)))}`).join(', ')}</div>` : '';
    const arc = d.arc && d.arc < 360 ? `<div class="sub">Attack arc ${d.arc}° · facing ${l.rot * 60}°</div>` : '';
        const plan = g.planCombos(); const pc = plan.find((c) => c.uids.includes(l.uid)), bl = plan.blocked.find((c) => c.uids.includes(l.uid));
    const fuse = pc ? `<div class="note fuse">✨ After this fight: ${pc.uids.map((u) => this.icon(this.layoutOf(u)?.id)).join(' + ')} fuse into <b>${this.owned.has(pc.out) ? esc(this.name(pc.out)) : '???'}</b> ${this.rarBadge(pc.out)}</div>` : bl ? `<div class="note warn">⚠ Could fuse into a ${this.rname(bl.out)} piece, but it needs more free room (${this.pdef(bl.out).shape?.length || 1} spaces).</div>` : '';
    const body = this.recipeOpen ? this.recipesHtml(l.id) : `<div class="desc">${this.descHtml(d.desc)}</div><div class="stats">${this.statsHtml(d, l.lvl, p?.buffs)}</div>${arc}${this.groundLine(l, d)}${this.foodLine(l, d)}${this.researchNote(l.id, d)}${this.adjLine(d, l.lvl)}${this.scaleLine(d, p)}${this.perAdjLine(d, p)}${kb}${this.manaLines(l.id, p)}${this.healNote(d)}${fuse}`;
    el.innerHTML = `${head(l.id, '', `${esc(d.relic ? 'relic' : d.kind || '')} · <span id="php"></span> ${this.spaces(d)}`)}${body}<div class="acts"><button class="btn" data-a="rot" ${locked ? 'disabled' : ''}>⟳ Rotate</button></div>`;
  }
  tagSig(p) { if (!p) return ''; const a = [].concat(p.def?.perAdj || []); return a.map((x) => this.game.tagCount?.(p, x.tag) ?? 0).join('.'); }
  perAdjLine(d, p) {
    const arr = [].concat(d.perAdj || []); if (!arr.length) return '';
    return arr.map((x) => {
      const parts = Object.entries(x.stats || {}).map(([k, v]) => `${LABEL[k] || k} ${v > 0 ? '+' : ''}${Math.round(v * 100)}%`).join(', ');
      const n = p ? this.game.tagCount?.(p, x.tag) : null;
      return `<div class="note tagnote">${THEME_ICON[x.tag] || ROLE_ICON[x.tag] || '◆'} <b>${parts}</b> for each adjacent <b>${esc(x.tag)}</b> piece${x.max ? ` (up to ${x.max})` : ''}${n != null ? ` · <b>${n}</b> now` : ''}.</div>`;
    }).join('');
  }
  /** Food this piece has eaten (or borrows from a tree). Portions it cannot use stay hidden. */
  foodLine(l, d) {
    const p = this.game.run.pieces.find((x) => x.uid === l.uid), list = p?.food ? Object.entries(p.food) : usableFood(d, l.food);
    return list.length ? `<div class="note food">${list.map(([k, n]) => `${this.icon(k)} ${FOODS[k].text(n)}`).join(' · ')}</div>` : '';
  }
  groundLine(l, d) {
    if (d.coin) return `<div class="note food">Worth ${this.game.sellValue(l)} 🪙 right now.</div>`;
    if (d.grave) return `<div class="note food">Grave level ${l.tomb || 0} / ${GRAVE_MAX}: +${Math.round((l.tomb || 0) * GRAVE_STEP * 100)}% health and damage.</div>`;
    return '';
  }
  scaleLine(d, p) {
    return (d.adjScale || []).map((s) => { const n = p ? p.nbrs.filter((e) => e.p.def.tags?.includes(s.per)).length : null; return n == null ? '' : `<div class="note tagnote">${n} ${esc(s.per)}${n === 1 ? '' : 's'} touching → every ${esc(s.give)} gets ${Object.entries(s.stats).map(([k, v]) => `${LABEL[k] || k} +${Math.round(v * n * 100)}%`).join(', ')}.</div>`; }).join('');
  }
  adjLine(d, lvl) {
    if (!d.adj) return '';
    const parts = Object.entries(d.adj.stats || {}).filter(([k]) => k !== 'manaCost').map(([k, v]) => `${LABEL[k] || k} ${v > 0 ? '+' : ''}${Math.round(v * 100 * (1 + 0.35 * (lvl - 1)))}%`);
    const tg = d.adj.tags?.length ? ' (' + d.adj.tags.join('/') + ' pieces only)' : '';
    if (!parts.length) return '';
    const where = (d.adj.to || 'all') === 'all' ? 'all neighbours' : '<span class="star">★</span> spaces';
    return `<div class="note">${d.relic ? 'Also buffs' : 'Buffs'} ${where}: ${parts.join(', ')}${d.adj.kinds ? ' (' + d.adj.kinds.join('/') + ')' : ''}${tg}</div>`;
  }
  updatePanelDynamic() {
    if (this.el.panel.hidden || !this.selected) return;
    const l = this.layoutOf(this.selected); if (!l) return;
    const hpEl = this.el.panel.querySelector('#php'); const p = this.game.run.pieces.find((x) => x.uid === l.uid);
    if (hpEl) { const t = p ? `HP ${Math.ceil(p.hp)}/${Math.ceil(p.maxHp)}` : 'destroyed this run'; if (hpEl.textContent !== t) hpEl.textContent = t; }
  }
  showManaHelp() {
    const m = this.modal(`<h2>💠 Mana</h2><p>One pool shared by every piece. Each piece you place makes the pool a little bigger, and it slowly refills by itself.</p><p><b>Casters</b> (mages, clerics, lightning rods…) spend mana every time they act. With an empty pool the action <b>fizzles</b> and the turn is wasted.</p><p><b>Mana Crystals</b> and <b>Fonts</b> enlarge and refill the pool; <b>Conduits</b> make neighbours spend less.</p><div class="acts"><button class="btn primary" data-ok>Got it</button></div>`);
    m.querySelector('[data-ok]').onclick = () => m.remove();
  }

  // ------------------------------------------------------------------ ghost, highlights, tethers (every frame)
  updateHints() {
    const h = this.held, sc = this.scene, g = this.game;
    const hl = []; const seen = new Set();
    const mark = (q, r, color) => { const k = H.key(q, r); if (!seen.has(k)) { seen.add(k); hl.push({ q, r, color }); } };
    const tethers = [];
    const plan = g.planCombos();
    for (const c of plan.blocked) for (const u of c.uids) { const l = this.layoutOf(u); if (l) for (const f of g.cellsOf(l)) mark(f.q, f.r, 0xff7755); }
    // subject of tethers: the piece being dragged / tapped, wherever it is (or would land)
    let subj = null; // {id, uid, x, z}
    if (h) {
      let id, rot = 0, ownUid = -1, spot = null;
      if (h.src === 'shop') id = this.meta.shop[h.idx]; else { const l = this.layoutOf(h.uid); id = l?.id; rot = l?.rot || 0; ownUid = h.uid; }
      if (id) {
        const hv = this.hover && g.owns(this.hover.q, this.hover.r) && !(this.hover.q === 0 && this.hover.r === 0) ? this.hover : null;
        const gp = this.pointer && this.overCanvas ? sc.groundPoint?.(this.pointer.x, this.pointer.y) : null;
        let valid = true;
        if (h.src === 'shop') { spot = hv || gp ? g.placementFor(id, hv?.q, hv?.r, undefined, gp?.x, gp?.z) : null; if (spot) rot = spot.rot; }
        else if (hv) { const me = this.layoutOf(ownUid), there = g.inLayout(hv.q, hv.r);
          valid = !g.fixed(me) && !(there && there !== me && g.fixed(there)) && (g.footprintFree(id, hv.q, hv.r, rot, ownUid) || (g.cellsOf(me).length === 1 && !!there && g.cellsOf(there).length === 1)); spot = { q: hv.q, r: hv.r, rot }; }
        sc.setGhost?.(id, spot, rot, valid); sc.setHover?.(spot ? { q: spot.q, r: spot.r } : null);
        this._ghostSpot = spot ? { id, q: spot.q, r: spot.r, rot } : null;
        const fp = spot ? g.footprint(id, spot.q, spot.r, rot) : null;
        if (fp) subj = { id, uid: ownUid, x: fp.reduce((a, c) => a + H.cellX(c.q, c.r), 0) / fp.length, z: fp.reduce((a, c) => a + H.cellZ(c.q, c.r), 0) / fp.length };
        else if (ownUid >= 0) { const p = g.run.pieces.find((x) => x.uid === ownUid); if (p) subj = { id, uid: ownUid, x: p.x, z: p.z }; }
        if (fp) { const near = new Set(); for (const c of fp) for (const [dq, dr] of H.DIRS) near.add(H.key(c.q + dq, c.r + dr)); this._near = near; } else this._near = null;
      }
    } else if (this.selected) {
      const l = this.layoutOf(this.selected), p = g.run.pieces.find((x) => x.uid === this.selected);
      if (l && p) subj = { id: l.id, uid: l.uid, x: p.x, z: p.z };
      this._near = null;
    } else if (this.shopSel != null) {
      const id = this.meta.shop[this.shopSel];
      if (id) for (const l of this.meta.layout) if (g.isPartner(id, l.id)) for (const f of g.cellsOf(l)) mark(f.q, f.r, 0xb98cff);
    }
    if (subj) {
      const near = this._near || (() => { const l = subj.uid >= 0 ? this.layoutOf(subj.uid) : null; if (!l) return null; const s = new Set(); for (const c of g.cellsOf(l)) for (const [dq, dr] of H.DIRS) s.add(H.key(c.q + dq, c.r + dr)); return s; })();
      for (const l of this.meta.layout) {
        if (l.uid === subj.uid || !g.isPartner(subj.id, l.id)) continue;
        const p = g.run.pieces.find((x) => x.uid === l.uid); if (!p) continue;
        const touching = near && g.cellsOf(l).some((c) => near.has(H.key(c.q, c.r)));
        tethers.push({ ax: subj.x, az: subj.z, bx: p.x, bz: p.z, color: touching ? 0xffd34d : 0xb98cff, strong: !!touching });
        if (!touching) for (const f of g.cellsOf(l)) mark(f.q, f.r, 0xb98cff);
      }
      if (tethers.length > 24) tethers.length = 24;
    }
    if (this.tagHl) { if (this.tagHl.until < performance.now()) { this.tagHl = null; } else for (const l of this.meta.layout) if (this.pdef(l.id)?.tags?.includes(this.tagHl.tag)) for (const f of g.cellsOf(l)) mark(f.q, f.r, 0x59ffd0); }
    // pieces already set to fuse after the fight: a faint gold thread between them (no pulsing cells)
    for (const c of plan) { if (subj && c.uids.includes(subj.uid)) continue; const ps = c.uids.map((u) => g.run.pieces.find((x) => x.uid === u)).filter(Boolean); for (let i = 1; i < ps.length && tethers.length < 24; i++) tethers.push({ ax: ps[0].x, az: ps[0].z, bx: ps[i].x, bz: ps[i].z, color: 0xffd34d, strong: true, faint: true }); }
    sc.setTethers?.(tethers);
    // ★ spaces: shown only for the held / tapped piece; a star flashes briefly when a piece lands on a space it benefits from
    const stars = new Map(); const addStars = (list, fl) => { for (const c of list) { const k = H.key(c.q, c.r); if (!stars.has(k) || fl) stars.set(k, { q: c.q, r: c.r, flash: !!fl }); } };
    if (this._ghostSpot && this.held) addStars(g.affectedCells(this._ghostSpot.id, this._ghostSpot.q, this._ghostSpot.r, this._ghostSpot.rot));
    else if (this.selected) { const l = this.layoutOf(this.selected); if (l) addStars(g.affectedCells(l.id, l.q, l.r, l.rot)); }
    const now = performance.now(), pairs = new Set(), cellOf = new Map();
    for (const l of this.meta.layout) for (const c of g.cellsOf(l)) cellOf.set(H.key(c.q, c.r), l);
    for (const l of this.meta.layout) {
      const d = this.pdef(l.id), a = d.adj; if (!a || (a.to || 'all') === 'all') continue;
      for (const c of g.affectedCells(l.id, l.q, l.r, l.rot)) {
        const t = cellOf.get(H.key(c.q, c.r)); if (!t || t.uid === l.uid) continue; const td = this.pdef(t.id);
        if (a.kinds && !a.kinds.includes(td.kind)) continue; if (a.ids && !a.ids.includes(t.id)) continue; if (a.tags && !(td.tags || []).some((x) => a.tags.includes(x))) continue;
        const key = l.uid + '>' + t.uid + '@' + c.q + ',' + c.r + ',' + l.q + ',' + l.r + ',' + l.rot; pairs.add(key);
        if (this._pairs && !this._pairs.has(key)) this._flashes.set(H.key(c.q, c.r), { q: c.q, r: c.r, until: now + 1100 });
      }
    }
    this._pairs = pairs;
    for (const [k, f] of this._flashes) { if (f.until < now) this._flashes.delete(k); else addStars([f], true); }
    sc.setStars?.([...stars.values()]);
    const sig = hl.map((x) => x.q + ',' + x.r + x.color).join(';');
    if (sig !== this.hlSig) { this.hlSig = sig; sc.setHighlights?.(hl); }
  }
  hideTip() { this.el.tip.hidden = true; }

  // ------------------------------------------------------------------ v2 flow: king select, offers, owned row
  updateFlow() {
    const m = this.meta, md = this.el.modals;
    const need = this.needKing();
    this.root.classList.toggle('noking', need);
    if (need) { if (!md.querySelector('.kingsel')) this.showKingSelect(); return; }
    md.querySelector('.kingsel')?.remove();
    if (this.lastKingId !== m.king) { this.lastKingId = m.king; this.scene.setKing?.(this.kdef()); }
    if (!localStorage.getItem(TUT_KEY) && !md.firstChild) { this.showHelp(true); return; }
    const o = m.offer;
    const sig = o ? o.type + o.round + (o.choices || []).join() + (o.rerolled ? 'r' : '') : '';
    if (sig !== this.offerSig) { this.offerSig = sig; this.offerDismissed = false; this.offerSel = null; md.querySelector('.offermodal')?.remove(); }
    const om = md.querySelector('.offermodal');
    if (!o) { om?.remove(); return; }
    if (om) { const rr = om.querySelector('[data-reroll]'); if (rr) rr.disabled = !!o.rerolled || m.gold < REROLL_OFFER; return; }
    if (!this.offerDismissed && this.phase === 'plan' && !md.firstChild) this.showOffer();
  }
  updateOwned() {
    const m = this.meta, el = this.el, k = this.kdef(), g = this.game;
    const sig = (m.king || '') + '|' + (m.relics || []).map((r) => r.id).join() + '|' + (m.boons || []).map((b) => b.id + b.lvl).join();
    if (this.sigs.own !== sig) {
      this.sigs.own = sig;
      el.kBadge.innerHTML = m.king ? this.kingFace(m.king) : '♛';
      el.kBadge.style.setProperty('--kc', css(k?.color)); el.kBadge.style.setProperty('--ka', css(k?.accent, '#ffe3a0'));
      const R = g.data.relics || {}, B = g.data.boons || {};
      el.oRow.innerHTML = (m.relics || []).map((r) => `<button class="oi rl r${R[r.id]?.rarity ?? 0}" data-o="relic" data-id="${esc(r.id)}" aria-label="${esc(R[r.id]?.name || r.id)}">${ART.has('relic_' + r.id) ? this.icon('relic_' + r.id) : R[r.id]?.icon || '🏺'}</button>`).join('')
        + (m.boons || []).map((b) => `<button class="oi bn" data-o="boon" data-id="${esc(b.id)}" aria-label="${esc(B[b.id]?.name || b.id)}">${B[b.id]?.icon || '✦'}<sup>${b.lvl}</sup></button>`).join('');
    }
    el.kBadge.hidden = !m.king;
    const o = m.offer, show = !!o && this.offerDismissed && !this.needKing();
    if (el.bOffer.hidden === show) el.bOffer.hidden = !show;
    if (o) this.setText('bo', el.bOffer, o.type === 'relic' ? '🏺 Choose a relic' : '🎁 Choose a boon');
  }
  /** Modal that the player cannot dismiss by tapping outside. */
  stickyModal(html, cls) { const m = this.modal(html); m.classList.add(cls); const c = m.cloneNode(true); m.replaceWith(c); return c; }

  showKingSelect() {
    const g = this.game, m = this.meta, best = m.best?.round || 1;
    const ul = g.unlockedKings?.();
    const kings = Object.values(g.data.kings).sort((a, b) => (a.unlock || 0) - (b.unlock || 0));
    const open = (k) => (ul ? ul.some((x) => (x?.id ?? x) === k.id) : (k.unlock || 0) <= best);
    if (!this.kingSel || !kings.some((k) => k.id === this.kingSel && open(k))) this.kingSel = (kings.find(open) || {}).id || null;
    const card = (k) => {
      const ok = open(k), start = (k.start || []).map((s) => this.icon(s.id)).join(' ');
      return `<button class="kcard${ok ? '' : ' lock'}${this.kingSel === k.id ? ' sel' : ''}" data-k="${esc(k.id)}" style="--kc:${css(k.color)};--ka:${css(k.accent, '#ffe3a0')}">
        <span class="kh"><span class="kcrown">${ok ? this.kingFace(k.id) : '🔒'}</span><span class="kn"><b>${esc(k.name)}</b><small>${esc(k.title || '')}</small></span>${ok ? '' : `<span class="ku">Reach round ${k.unlock}<br><small>best ${best}</small></span>`}</span>
        <span class="kt">${esc(k.throne || k.desc || '')}</span>
        ${this.powerHtml(k)}
        <span class="ks"><span>❤ ${k.hp ?? '?'}</span><span>⚡ ${k.zap ?? '?'}</span><span>💠 ${this.startMana(k)}</span><span>🪙 ${k.startGold ?? '?'}</span>${start ? `<span class="kst">${start}</span>` : ''}</span>
        ${this.tagChips(k.favors, false)}</button>`;
    };
    const m2 = this.stickyModal(`<h2>Choose your king</h2>${this.kingBanner ? `<p class="kbn">${esc(this.kingBanner)}</p>` : ''}<p class="dimp">Best: round ${best} · each king bends the rules of the throne.</p><div class="klist">${kings.map(card).join('')}</div><div class="acts"><button class="btn" data-archive>🏰 Archive${g.profile?.chests.length ? ` <b class="count">${g.profile.chests.length}</b>` : ''}</button><button class="btn primary" data-go ${this.kingSel ? '' : 'disabled'}>Crown this king</button></div>`, 'kingsel');
    const sel = (id) => { this.kingSel = id; for (const c of m2.querySelectorAll('.kcard')) c.classList.toggle('sel', c.dataset.k === id); this.scene.setKing?.(this.kdef(id)); };
    m2.querySelector('.klist').addEventListener('click', (e) => {
      const c = e.target.closest('.kcard'); if (!c) return;
      if (c.classList.contains('lock')) { const k = this.kdef(c.dataset.k); return this.toast(`Reach round ${k.unlock} to unlock (best: ${best})`, true); }
      sel(c.dataset.k);
    });
    m2.querySelector('[data-archive]').onclick = () => showArchive(this);
    m2.querySelector('[data-go]').onclick = () => {
      if (!this.kingSel) return;
      const r = g.chooseKing(this.kingSel, 1 + Math.floor(Math.random() * 1e9));
      if (r === false || !this.meta.king) return this.toast(g.err || 'Cannot choose that king', true);
      this.kingBanner = ''; this.kingSel = null; m2.remove(); this.cancelAll(); this.ctrl.save(); this.refresh(true);
    };
    if (this.kingSel) this.scene.setKing?.(this.kdef(this.kingSel));
  }
  powerHtml(k) { return k.power ? `<span class="power" style="--kc:${css(k.color)}"><b>◎ ${esc(k.power.name)}</b> ${esc(k.power.text)}</span>` : ''; }
  /** What the Hungry King has swallowed so far. */
  bellyHtml(k) {
    const b = this.meta.belly; if (k.power?.type !== 'devour' || !b) return '';
    const food = Object.entries(b.food || {}).map(([id, n]) => `${this.icon(id)}×${n}`).join(' ');
    return `<div class="note food">Eaten so far: +${b.hp || 0} health from pieces${food ? ` · ${food}` : ''}</div>`;
  }
  startMana(k) { return (k.mana ?? 20) + (k.mods?.manaPool || 0) + (k.start || []).reduce((a, s) => a + (this.pdef(s.id)?.pool || 0), 0); }
  branchHtml(k) { return (k.branches || []).length ? `<p class="dimp">Build paths:</p>${k.branches.map((b) => `<div class="note branch"><b>${esc(b.name)}</b><br>${esc(b.desc)}</div>`).join('')}` : ''; }
  showKingInfo() {
    const k = this.kdef(); if (!k) return;
    const mods = [['❤ HP', k.hp], ['⚡ King damage', k.zap], ['⏱ Zap rate', k.zapRate], ['🛡 Armor', k.mods?.kingArmor ? Math.round(k.mods.kingArmor * 100) + '%' : null], ['💠 Mana pool', this.startMana(k)], ['💠 Mana regen', k.mods?.manaRegen ? (k.mods.manaRegen > 0 ? '+' : '') + k.mods.manaRegen + '/s' : null], ['🪙 Start gold', k.startGold]].filter((x) => x[1] != null).map(([a, v]) => `<div>${a}: <b>${fmt(v)}</b></div>`).join('');
    const m = this.modal(`<h2 style="color:${css(k.accent, '#ffe3a0')}">${this.kingFace(this.meta.king)} ${esc(k.name)}</h2><p class="dimp">${esc(k.title || '')}</p><p>${esc(k.desc || '')}</p><div class="note throne" style="--kc:${css(k.color)}"><b>Style</b><br>${esc(k.throne || '')}</div>${this.powerHtml(k)}${this.bellyHtml(k)}<div class="stats kstats">${mods}</div>${this.branchHtml(k)}${(k.favors || []).length ? `<p class="dimp">Shop favours:</p>${this.tagChips(k.favors, false)}` : ''}<div class="acts"><button class="btn primary" data-ok>Close</button></div>`);
    m.querySelector('[data-ok]').onclick = () => m.remove();
  }
  showOwned(kind, id) {
    const d = (kind === 'relic' ? this.game.data.relics : this.game.data.boons)?.[id]; if (!d) return;
    const lvl = kind === 'boon' ? this.meta.boons?.find((b) => b.id === id)?.lvl || 1 : 0;
    const desc = typeof d.desc === 'function' ? d.desc(lvl) : d.desc;
    const tag = kind === 'relic' ? `<span class="rar r${d.rarity ?? 0}">${RARITIES[d.rarity ?? 0]}</span> relic` : `Boon · level <b>${lvl}</b>/${d.maxLvl || 3}`;
    const m = this.modal(`<div class="hd2"><span class="big">${kind === 'relic' && ART.has('relic_' + id) ? this.icon('relic_' + id) : d.icon || '✦'}</span><div><h2>${esc(d.name)}</h2><div class="dimp">${tag}</div></div></div>${this.tagChips(d.tags, false)}<p>${esc(desc || '')}</p><div class="acts"><button class="btn primary" data-ok>Close</button></div>`);
    m.querySelector('[data-ok]').onclick = () => m.remove();
  }
  showOffer() {
    const o = this.meta.offer, g = this.game, m = this.meta; if (!o) return;
    const isRelic = o.type === 'relic', pool = (isRelic ? g.data.relics : g.data.boons) || {};
    const cards = (o.choices || []).map((id, i) => {
      const d = pool[id]; if (!d) return '';
      let head, desc, rc;
      if (isRelic) { rc = d.rarity ?? 0; head = `<span class="rar r${rc}">${RARITIES[rc]}</span>`; desc = d.desc; }
      else { const lv = m.boons?.find((b) => b.id === id)?.lvl || 0; rc = 2; head = lv ? `<span class="lvl">Lv ${lv} → ${lv + 1}</span>` : '<span class="lvl new">New · Lv 1</span>'; desc = typeof d.desc === 'function' ? d.desc(lv + 1) : d.desc; }
      return `<button class="ocard r${rc}" data-i="${i}"><span class="oic">${isRelic && ART.has('relic_' + id) ? this.icon('relic_' + id) : d.icon || '✦'}</span><span class="ob"><span class="on"><b>${esc(d.name)}</b> ${head}</span>${this.tagChips(d.tags, false)}<span class="od">${esc(desc || '')}</span>${isRelic && this.pdef('relic_' + id) ? `<span class="od">⬡ ${this.pdef('relic_' + id).shape?.length || 1} space(s)${this.pdef('relic_' + id).solid ? ' · blocks enemies' : ''}${this.adjLine(this.pdef('relic_' + id), 1)}</span>` : ''}</span></button>`;
    }).join('');
    const mo = this.stickyModal(`<h2>${isRelic ? '🏺 Choose a relic' : '🎁 Choose a boon'}</h2><p class="dimp">${isRelic ? 'A relic is a piece: after picking, drag it from the row above the shop onto the board. It works while it stands there.' : 'Boons grow stronger each time you pick them.'} Round ${o.round ?? m.round}.</p><div class="olist">${cards}</div><div class="acts"><button class="btn" data-later>Later</button><button class="btn" data-reroll>🎲 Reroll · 🪙${REROLL_OFFER}</button><button class="btn primary" data-take disabled>Pick one</button></div>`, 'offermodal');
    const take = mo.querySelector('[data-take]'), rr = mo.querySelector('[data-reroll]');
    rr.disabled = !!o.rerolled || m.gold < REROLL_OFFER;
    mo.querySelector('.olist').addEventListener('click', (e) => {
      const c = e.target.closest('.ocard'); if (!c) return; this.offerSel = +c.dataset.i;
      for (const x of mo.querySelectorAll('.ocard')) x.classList.toggle('sel', x === c);
      take.disabled = false; take.textContent = 'Take ' + (pool[o.choices[this.offerSel]]?.name || '');
    });
    take.onclick = () => {
      if (this.offerSel == null) return;
      const id = o.choices[this.offerSel];
      if (g.pickOffer(this.offerSel) === false) return this.toast(g.err || 'Cannot pick that', true);
      this.toast(`${pool[id]?.icon || ''} ${pool[id]?.name || id}`); this.offerSig = ''; mo.remove(); this.ctrl.save(); this.refresh(true);
    };
    rr.onclick = () => {
      if (!g.rerollOffer?.()) return this.toast(`Reroll needs ${REROLL_OFFER} gold (one per offer)`, true);
      this.ctrl.save(); this.offerSig = '';
    };
    mo.querySelector('[data-later]').onclick = () => { this.offerDismissed = true; mo.remove(); };
  }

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
  closeModal() { const m = this.el.modals.lastChild; if (!m) return false; if (m.classList.contains('kingsel')) return true; if (m.classList.contains('offermodal')) this.offerDismissed = true; m.remove(); return true; }
  modal(html) { const m = document.createElement('div'); m.className = 'modal'; m.innerHTML = `<div class="card">${html}</div>`; m.addEventListener('pointerdown', (e) => { if (e.target === m) m.remove(); }); this.el.modals.appendChild(m); return m; }
  showHelp(first) {
    const m = this.modal(`<h2>⏳ Time of Kings</h2><ol><li><b>Pick a king.</b> Each has its own health, damage and mana, starting pieces, unique pieces and favoured tags. <b>His wounds carry over between rounds and he never heals on his own</b>: only a few rare pieces, relics and boons mend him, a little at each rewind.</li><li><b>Build:</b> tap a shop item for info, <b>drag</b> it onto a hex to buy. Drag a piece to the sell area to sell. Tap a <b>tag</b> (<span class="tag static"><span>🔥</span>fire</span>) to light up matching pieces; many pieces grow stronger next to the right tags. Reroll starts at 2 🪙 each round and goes up by 3 each time (2, 5, 8…); tap a card's 📌 to <b>hold</b> it through rerolls. You can only build <i>before</i> a fight. You start with only the six hexes around the king: <b>tap a dark hex, then tap it again</b> to buy it (5 🪙, then 7, 9…).</li><li><b>Fight:</b> hold ▶ (bottom middle) for 2 seconds and survive until the countdown ends. Hold ⏩ to fight at triple speed. Each enemy pays gold only the first time you kill it, and clearing a round pays a bonus that grows every round. The <b>⏳ hourglass</b> then rewinds time, keeping gold and board. Recipe partners side by side (<span style="color:#ffd34d">gold</span> glow) <b>fuse after the fight</b>.</li><li><b>Choose:</b> from round 3 you get <b>boons</b> (level up when re-picked) and <b>relics</b>, which you place on the board like pieces. Reroll once for 🪙15. Start unlocks after you choose.</li><li>Each king has a <b>ground power</b> on the six hexes around the throne; tap the portrait to read it.</li><li><b>Food</b> beside a hero is eaten when the fight starts and buffs that hero for good; the buffs carry into fusions.</li><li>Winning rounds earns <b>crowns</b>, king XP and chests. Open them in the <b>🏰 Royal Archive</b> (menu) and research pieces to improve them in every future game.</li><li>One shared <b>💠 mana</b> pool feeds casters. <b>If the king falls the run ends</b>: you keep your best round and pick a king again; higher best rounds unlock more kings.</li></ol><div class="acts"><button class="btn primary" data-ok>Got it</button></div>`);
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
    const body = outs.filter((o) => !f || this.name(o).toLowerCase().includes(f) || groups.get(o).some((r) => r.ins.some((x) => this.name(x).toLowerCase().includes(f)))).map((o) => {
      const d = this.pdef(o) || {}; const rs = groups.get(o);
      const known = have(o);
      return `<div class="rg${known ? '' : ' lock'}"><div class="h"><span class="big${known ? '' : ' silic'}">${this.icon(o)}</span><div><b>${known ? esc(d.name || o) : '???'}</b> ${this.rarBadge(o)}</div></div><div class="d">${known ? esc(d.desc || '') : 'Fuse it once to reveal it.'}</div>${rs.map((r) => `<div class="rp">${r.ins.map((x) => ing(x)).join(' + ')} → ${this.icon(o)}</div>`).join('')}</div>`;
    }).join('');
    const existing = this.el.modals.querySelector('.bookmodal');
    const html = `<h2>📖 Recipes (${outs.length})</h2><div class="book"><input placeholder="Filter by name…" value="${esc(filter)}" />${body || '<p>Nothing matches.</p>'}</div><div class="acts"><button class="btn" data-x>Close</button></div>`;
    if (existing) { existing.querySelector('.card').innerHTML = html; } else { const m = this.modal(html); m.classList.add('bookmodal'); }
    const m = this.el.modals.querySelector('.bookmodal'); const inp = m.querySelector('input');
    m.querySelector('[data-x]').onclick = () => m.remove();
    inp.oninput = () => { const v = inp.value; this.showBook(v); const n = this.el.modals.querySelector('.bookmodal input'); n.focus(); n.setSelectionRange(v.length, v.length); };
  }
}
