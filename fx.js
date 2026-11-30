// Effets : ressorts réels (CSS linear()), confettis, vibrations, sons, FLIP
import { S } from './store.js';
import { TYPES } from './data.js';

// ---------- Mouvement réduit ----------
export function reduced() {
  const m = S().settings.motion;
  if (m === 'off') return true; if (m === 'on') return false;
  return matchMedia('(prefers-reduced-motion: reduce)').matches;
}
export function applyMotionPrefs() {
  document.documentElement.classList.toggle('reduce', S().settings.motion === 'off');
  document.documentElement.classList.toggle('motion', S().settings.motion === 'on');
}

// ---------- Ressorts ----------
const cache = new Map();
// Simule un ressort amorti (0 → 1) et le convertit en easing CSS linear()
export function spring(stiffness = 260, damping = 22, mass = 1) {
  const key = `${stiffness}|${damping}|${mass}`;
  if (cache.has(key)) return cache.get(key);
  const w0 = Math.sqrt(stiffness / mass), z = damping / (2 * Math.sqrt(stiffness * mass));
  const pos = t => z < 1
    ? 1 - Math.exp(-z * w0 * t) * (Math.cos(w0 * Math.sqrt(1 - z * z) * t) + (z * w0 / (w0 * Math.sqrt(1 - z * z))) * Math.sin(w0 * Math.sqrt(1 - z * z) * t))
    : 1 - Math.exp(-w0 * t) * (1 + w0 * t);
  let T = 0.1; for (let t = 0.02; t < 3; t += 0.02) if (Math.abs(1 - pos(t)) > 0.003) T = t + 0.02;
  const n = 48, pts = [];
  for (let i = 0; i <= n; i++) pts.push(+pos(T * i / n).toFixed(4));
  pts[n] = 1;
  const out = { easing: `linear(${pts.join(',')})`, duration: Math.round(T * 1000) };
  cache.set(key, out); return out;
}
export const SPR = { soft: () => spring(300, 30), pop: () => spring(380, 22), bounce: () => spring(420, 15), slow: () => spring(160, 20) };

export function setupSprings() {
  if (!CSS.supports('animation-timing-function', 'linear(0, 1)')) return;
  const r = document.documentElement.style;
  r.setProperty('--spring-soft', SPR.soft().easing);
  r.setProperty('--spring-pop', SPR.pop().easing);
  r.setProperty('--spring-bounce', SPR.bounce().easing);
}
// Anime avec un ressort ; keyframes sur transform/opacity uniquement
export function springAnim(el, keyframes, { kind = 'pop', delay = 0, fill = 'both', duration } = {}) {
  if (!el) return null;
  if (reduced()) return el.animate(keyframes.length ? [keyframes[keyframes.length - 1]] : [], { duration: 1, fill: 'forwards' });
  const sp = SPR[kind](); return el.animate(keyframes, { duration: duration || sp.duration, easing: sp.easing, delay, fill });
}

// ---------- FLIP : les éléments voisins glissent vers leur nouvelle place ----------
export function flip(container, mutate, keySel = '[data-id]') {
  const before = new Map();
  container.querySelectorAll(keySel).forEach(el => before.set(el.dataset.id, el.getBoundingClientRect()));
  mutate();
  if (reduced()) return;
  container.querySelectorAll(keySel).forEach(el => {
    const old = before.get(el.dataset.id); if (!old) return;
    const now = el.getBoundingClientRect(); const dx = old.left - now.left, dy = old.top - now.top;
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
    springAnim(el, [{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { kind: 'soft' });
  });
}

// ---------- Transition de vue partagée ----------
export function vt(fn, name, el) {
  if (!document.startViewTransition || reduced()) { fn(); return Promise.resolve(); }
  if (el && name) el.style.viewTransitionName = name;
  const t = document.startViewTransition(() => { fn(); });
  t.ready.catch(() => { }); t.updateCallbackDone.catch(() => { });
  const fin = t.finished.catch(() => { }).finally(() => { if (el) el.style.viewTransitionName = ''; });
  return fin;
}

// ---------- Vibrations ----------
export function buzz(p = 12) { try { if (S().settings.haptics && navigator.vibrate) navigator.vibrate(p); } catch { } }

// ---------- Sons doux (WebAudio, aucun fichier) ----------
let ac;
export function tone(seq) {
  if (!S().settings.sound) return;
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === 'suspended') ac.resume();
    let t = ac.currentTime;
    for (const [f, d, v = .06, type = 'sine'] of seq) {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type; o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .015); g.gain.exponentialRampToValueAtTime(.0001, t + d);
      o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d + .02); t += d * .7;
    }
  } catch { }
}
export const sfx = {
  check: () => tone([[660, .12], [990, .18]]),
  done: () => tone([[523, .14], [659, .14], [784, .14], [1047, .3]]),
  pop: () => tone([[440, .08, .05]]),
  tick: () => tone([[880, .05, .03]]),
  level: () => tone([[392, .14], [523, .14], [659, .14], [784, .14], [1047, .4, .07]]),
  end: () => tone([[784, .2], [659, .2], [523, .35]]),
};

// ---------- Confettis (canvas 2D) ----------
const cv = () => document.getElementById('fx');
let parts = [], raf = 0, ctx, W = 0, Hh = 0, dpr = 1;
function size() { const c = cv(); dpr = Math.min(2, devicePixelRatio || 1); W = innerWidth; Hh = innerHeight; c.width = W * dpr; c.height = Hh * dpr; ctx = c.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
addEventListener('resize', () => { if (parts.length) size(); });
function loop(t0) {
  ctx.clearRect(0, 0, W, Hh);
  parts = parts.filter(p => p.life > 0 && p.y < Hh + 40);
  for (const p of parts) {
    p.vy += p.g; p.vx *= p.drag; p.vy *= p.drag; p.x += p.vx; p.y += p.vy; p.rot += p.vr; p.life -= 1;
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.globalAlpha = Math.min(1, p.life / 20); ctx.fillStyle = p.color;
    if (p.shape === 0) ctx.fillRect(-p.s, -p.s * .5, p.s * 2, p.s);
    else if (p.shape === 1) { ctx.beginPath(); ctx.arc(0, 0, p.s * .8, 0, 7); ctx.fill(); }
    else { ctx.beginPath(); ctx.moveTo(0, -p.s); ctx.lineTo(p.s, p.s); ctx.lineTo(-p.s, p.s); ctx.closePath(); ctx.fill(); }
    ctx.restore();
  }
  if (parts.length) raf = requestAnimationFrame(loop); else { raf = 0; ctx.clearRect(0, 0, W, Hh); }
}
export function typeColors(type) {
  const base = getComputedStyle(document.documentElement).getPropertyValue('--c-' + type).trim() || TYPES[type]?.color || '#FF6B5B';
  return [base, '#FFC21A', '#ffffff', base, '#FF4FA3'];
}
export function confetti({ x = innerWidth / 2, y = innerHeight / 2, count = 36, colors = ['#FF6B5B', '#FFC21A', '#8B5CF6', '#43C85B', '#2F7BFF', '#FF4FA3'], power = 9, spread = Math.PI * 2, angle = -Math.PI / 2 } = {}) {
  if (reduced()) return;
  if (!ctx) size();
  for (let i = 0; i < count; i++) {
    const a = angle + (Math.random() - .5) * spread, v = power * (.4 + Math.random() * .8);
    parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: .32, drag: .985, rot: Math.random() * 6, vr: (Math.random() - .5) * .35, s: 3 + Math.random() * 4.5, life: 70 + Math.random() * 50, color: colors[i % colors.length], shape: (Math.random() * 3) | 0 });
  }
  if (!raf) raf = requestAnimationFrame(loop);
}
export function fireworks() {
  if (reduced()) return;
  for (let i = 0; i < 6; i++) setTimeout(() => confetti({ x: innerWidth * (.15 + Math.random() * .7), y: innerHeight * (.2 + Math.random() * .3), count: 38, power: 8 }), i * 260);
  setTimeout(() => confetti({ x: innerWidth / 2, y: innerHeight * .85, count: 90, power: 16, spread: 1.2 }), 100);
}
