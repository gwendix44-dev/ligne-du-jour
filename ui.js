// Briques d'interface : création DOM, feuilles, toasts, célébrations
import { icon } from './art.js';
import { springAnim, SPR, buzz, sfx, confetti, reduced } from './fx.js';

export function h(tag, attrs = {}, ...kids) {
  const SVGT = ['svg', 'circle', 'path', 'g', 'rect', 'line', 'polyline', 'polygon', 'ellipse', 'text', 'defs', 'linearGradient', 'stop', 'clipPath'];
  const isSvg = SVGT.includes(tag);
  const el = isSvg ? document.createElementNS('http://www.w3.org/2000/svg', tag) : document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') isSvg ? el.setAttribute('class', v) : (el.className = v);
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k === 'style') el.setAttribute('style', v);
    else if (k === 'html') el.innerHTML = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'data') Object.assign(el.dataset, v);
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
  for (const c of kids.flat(Infinity)) { if (c == null || c === false) continue; el.append(c.nodeType ? c : document.createTextNode(c)); }
  return el;
}
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const ico = (name, size) => { const d = document.createElement('span'); d.style.display = 'contents'; d.innerHTML = icon(name, size); return d.firstElementChild; };
export const frag = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };

// ---------- Toasts ----------
let toastBox;
export function toast(msg, { icon: ic = 'check', type, action, onAction, action2, onAction2, ms = 3200 } = {}) {
  toastBox = toastBox || document.body.appendChild(h('div', { class: 'toasts', role: 'status', 'aria-live': 'polite' }));
  const t = h('div', { class: 'toast', ...(type ? { 'data-t': type } : {}) },
    h('span', { class: 'tic', html: icon(ic) }), h('span', {}, msg),
    action2 ? h('button', { onclick: () => { onAction2 && onAction2(); close(); } }, action2) : null,
    action ? h('button', { onclick: () => { onAction && onAction(); close(); } }, action) : null);
  toastBox.append(t);
  const close = () => { t.classList.add('out'); setTimeout(() => t.remove(), 300); };
  setTimeout(close, ms); return close;
}

// ---------- Feuilles (bottom sheets), avec bouton retour d'Android ----------
const stack = [];
let ignorePop = 0;
export function openSheet({ title, build, cls = '', onClose, grab = true }) {
  const veil = h('div', { class: 'veil' });
  const inner = h('div', { class: 'inner' });
  const head = title ? h('div', { class: 'head' }, h('h2', {}, title), h('button', { class: 'iconbtn', 'aria-label': 'Fermer', onclick: () => api.close(), html: icon('x') })) : null;
  const handle = h('div', { class: 'grab', 'aria-hidden': 'true' });
  const sheet = h('div', { class: 'sheet ' + cls, role: 'dialog', 'aria-modal': 'true', 'aria-label': title || 'Fenêtre' }, grab ? handle : null, head, inner);
  document.body.append(veil, sheet);
  const api = {
    el: sheet, inner, closed: false,
    close(fromPop) {
      if (api.closed) return; api.closed = true;
      const i = stack.indexOf(api); if (i >= 0) stack.splice(i, 1);
      if (!fromPop) { ignorePop++; history.back(); }
      veil.classList.remove('show');
      springAnim(sheet, [{ transform: tf(0) }, { transform: tf(110) }], { kind: 'soft' });
      setTimeout(() => { veil.remove(); sheet.remove(); onClose && onClose(); }, reduced() ? 10 : 260);
    },
  };
  const wide = matchMedia('(min-width:820px)').matches;
  const tf = p => wide ? `translateY(calc(50% + ${p}%))` : `translateY(${p}%)`;
  build(inner, api);
  history.pushState({ sheet: true }, ''); stack.push(api);
  requestAnimationFrame(() => { veil.classList.add('show'); springAnim(sheet, [{ transform: tf(105) }, { transform: tf(0) }], { kind: 'pop' }); });
  veil.addEventListener('click', () => api.close());
  // glisser pour fermer
  let y0 = null, dy = 0;
  handle.addEventListener('pointerdown', e => { y0 = e.clientY; dy = 0; handle.setPointerCapture(e.pointerId); sheet.style.transition = 'none'; });
  handle.addEventListener('pointermove', e => { if (y0 == null) return; dy = Math.max(0, e.clientY - y0); sheet.style.transform = wide ? `translateY(calc(50% + ${dy}px))` : `translateY(${dy}px)`; });
  const end = () => { if (y0 == null) return; y0 = null; if (dy > 110) api.close(); else { sheet.style.transform = ''; springAnim(sheet, [{ transform: wide ? `translateY(calc(50% + ${dy}px))` : `translateY(${dy}px)` }, { transform: tf(0) }], { kind: 'pop' }); } };
  handle.addEventListener('pointerup', end); handle.addEventListener('pointercancel', end);
  return api;
}
addEventListener('popstate', () => { if (ignorePop > 0) { ignorePop--; return; } const top = stack[stack.length - 1]; if (top) top.close(true); });
addEventListener('keydown', e => { if (e.key === 'Escape') { const top = stack[stack.length - 1]; top && top.close(); } });
export const closeAllSheets = () => [...stack].forEach(s => s.close());

// ---------- Boîte de confirmation ----------
export function confirmBox({ title, text, ok = 'Confirmer', danger = false }) {
  return new Promise(res => {
    let answered = false;
    openSheet({
      title, onClose: () => { if (!answered) res(false); },
      build: (inner, api) => {
        inner.append(h('p', { class: 'muted' }, text),
          h('div', { class: 'row' }, h('button', { class: 'btn ghost grow', onclick: () => { answered = true; res(false); api.close(); } }, 'Annuler'),
            h('button', { class: 'btn grow' + (danger ? ' coral' : ''), onclick: () => { answered = true; res(true); api.close(); } }, ok)));
      },
    });
  });
}

// ---------- Célébration (niveau, badge) ----------
export function celebrate({ title, text, type = 'morning', ic = 'trophy', big = true }) {
  const ov = h('div', { class: 'celebrate', 'data-t': type, role: 'alertdialog' },
    h('div', { class: 'box' }, h('div', { class: 'medal', html: icon(ic) }), h('h2', {}, title), h('p', {}, text), h('button', { class: 'btn', onclick: () => ov.remove() }, 'Super !')));
  document.body.append(ov);
  buzz([20, 40, 20, 40, 60]); sfx.level();
  const r = ov.querySelector('.medal').getBoundingClientRect();
  confetti({ x: r.left + r.width / 2, y: r.top + r.height / 2, count: big ? 90 : 40, power: 13 });
  ov.addEventListener('click', e => { if (e.target === ov) ov.remove(); });
  return ov;
}

// ---------- Chiffres qui défilent (minuteurs) ----------
export function rollDigits(text) {
  const wrap = h('span', { class: 'rolldigits', style: { display: 'inline-flex', alignItems: 'center', fontVariantNumeric: 'tabular-nums' } });
  const cols = [];
  for (const ch of text) {
    if (/\d/.test(ch)) {
      const col = h('span', { style: { display: 'inline-block', height: '1em', width: '.62em', overflow: 'hidden', position: 'relative' } });
      const strip = h('span', { style: { display: 'block', transition: 'transform .45s var(--spring-pop)', willChange: 'transform' } }, ...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => h('span', { style: { display: 'block', height: '1em', lineHeight: '1em', textAlign: 'center' } }, String(n))));
      col.append(strip); wrap.append(col); cols.push(strip);
    } else wrap.append(h('span', { style: { width: '.3em', textAlign: 'center' } }, ch));
  }
  const set = t => { let i = 0; for (const ch of t) if (/\d/.test(ch)) { cols[i++].style.transform = `translateY(${-(+ch)}em)`; } };
  wrap.set = set; set(text); wrap.setAttribute('role', 'timer'); return wrap;
}

// ---------- Segmenté avec pastille animée ----------
export function segmented(options, value, onChange) {
  const root = h('div', { class: 'seg', role: 'tablist' });
  const pill = h('span', { class: 'pill' }); root.append(pill);
  const btns = options.map(o => h('button', { role: 'tab', 'aria-pressed': String(o.v === value), onclick: () => { value = o.v; place(); onChange(o.v); } }, o.l));
  root.append(...btns);
  const place = () => { btns.forEach((b, i) => b.setAttribute('aria-pressed', String(options[i].v === value))); const i = options.findIndex(o => o.v === value); const b = btns[i]; if (!b) return; pill.style.width = b.offsetWidth + 'px'; pill.style.transform = `translateX(${b.offsetLeft - 4}px)`; };
  requestAnimationFrame(() => { pill.style.transition = 'none'; place(); requestAnimationFrame(() => pill.style.transition = ''); });
  new ResizeObserver(() => { pill.style.transition = 'none'; place(); requestAnimationFrame(() => pill.style.transition = ''); }).observe(root);
  return root;
}
