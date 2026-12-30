// Effets : ressorts amortis (CSS linear()), vibrations, sons, FLIP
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
// Ressorts amortis : ils se posent sans rebondir
export const SPR = { soft: () => spring(320, 36), pop: () => spring(360, 34), bounce: () => spring(360, 34), slow: () => spring(200, 30) };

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

// ---------- Retours visuels de réussite ----------
// Pas de confettis : la réussite se voit sur la ligne du jour et dans le message.
export function typeColors(type) { return [getComputedStyle(document.documentElement).getPropertyValue('--c-' + type).trim() || TYPES[type]?.color || '#1F5C4A']; }
export function confetti() { }
export function fireworks() { }
