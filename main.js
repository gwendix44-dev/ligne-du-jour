import { S, on, flush, update } from './store.js';
import { $, h, toast, closeAllSheets } from './ui.js';
import { icon } from './art.js';
import { applyMotionPrefs, setupSprings, vt, reduced } from './fx.js';
import { registerSW, scheduleReminders } from './notify.js';
import { openAssistant, setHooks } from './voice.js';
import { runCatchup, getDay, checkProgress, ensureAdvent, regenerateFuture, importSchedule } from './engine.js';
import { today } from './util.js';
import { WORK_V, WORK_TEXT } from './work.js';
import { openAdd, openCatchup, openTempted } from './sheets.js';
import { openFocus, openWorkout } from './timer.js';
import { renderToday } from './today.js';
import { renderPlanning } from './planning.js';
import { renderVideos } from './videos.js';
import { renderStats } from './stats.js';
import { renderSettings, applyColors } from './settings.js';
import { openOnboarding } from './onboarding.js';

const TABS = [
  { k: 'today', label: "Aujourd'hui", ic: 'today', fn: renderToday },
  { k: 'plan', label: 'Semaine', ic: 'calendar', fn: renderPlanning },
  { k: 'videos', label: 'Vidéos', ic: 'film', fn: renderVideos },
  { k: 'stats', label: 'Progrès', ic: 'chart', fn: renderStats },
];
const RENDER = { settings: renderSettings, ...Object.fromEntries(TABS.map(t => [t.k, t.fn])) };
let ctx = { tab: 'today' }, root, nav, fab;

function buildShell() {
  const app = $('#app'); app.innerHTML = '';
  root = h('main', { class: 'shell', id: 'main' });
  const mk = t => h('button', { class: 'tab', 'data-tab': t.k, 'aria-label': t.label, onclick: () => go(t.k) }, h('span', { html: icon(t.ic) }), h('small', {}, t.label));
  nav = h('nav', { class: 'nav', 'aria-label': 'Navigation' }, mk(TABS[0]), mk(TABS[1]),
    h('button', { class: 'orb', 'aria-label': 'Parler à l\'assistante', onclick: () => openAssistant({ autoListen: true }), html: icon('mic') }),
    mk(TABS[2]), mk(TABS[3]), h('span', { class: 'spacer' }), h('button', { class: 'tab', 'data-tab': 'settings', 'aria-label': 'Réglages', onclick: () => go('settings') }, h('span', { html: icon('gear') }), h('small', {}, 'Réglages')));
  fab = h('button', { class: 'fab', onclick: () => openAdd({}), 'aria-label': 'Ajouter une tâche' }, h('span', { class: 'plus', html: icon('plus') }));
  app.append(root, nav, fab);
}
function mark() {
  nav.querySelectorAll('.tab').forEach(b => b.toggleAttribute('aria-current', b.dataset.tab === ctx.tab) || (b.dataset.tab === ctx.tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
  nav.querySelectorAll('.tab').forEach(b => { if (b.dataset.tab === ctx.tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  fab.classList.toggle('hidden', ctx.tab === 'settings');
}
function draw(enter) {
  const sy = scrollY;
  RENDER[ctx.tab](root, { ...ctx, enter });
  mark();
  if (!enter) scrollTo(0, sy);
}
function go(tab, extra = {}) {
  const same = tab === ctx.tab;
  closeAllSheets();
  const apply = () => { ctx = { tab, ...extra }; draw(true); scrollTo(0, 0); };
  if (same && !Object.keys(extra).length) { scrollTo({ top: 0, behavior: reduced() ? 'auto' : 'smooth' }); return; }
  vt(apply);
  try { history.replaceState(null, '', '#' + tab); } catch { }
}
// Le bouton d'ajout s'efface quand on fait défiler vers le bas, pour ne pas masquer les cases à cocher
let lastY = 0; addEventListener('scroll', () => { const y = scrollY; if (fab) fab.classList.toggle('away', y > lastY + 4 && y > 160); if (y < lastY - 4 || y < 160) fab && fab.classList.remove('away'); lastY = y; }, { passive: true });
document.addEventListener('navigate', e => { const { tab, ...rest } = e.detail || {}; go(tab, rest); });
let raf = 0;
document.addEventListener('data-changed', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { draw(false); scheduleReminders(); }); });

function startAssistantHooks() {
  const cur = () => { const d = getDay(today(), false); return d && d.tasks.find(t => !t.done && t.start + t.dur > new Date().getHours() * 60 + new Date().getMinutes()); };
  setHooks({
    openTimer: mode => openFocus({ mode: mode === 'quick' ? 'quick' : 'focus', task: cur(), date: today() }),
    openWorkout: id => { const t = (getDay(today(), false)?.tasks || []).find(x => x.workout && !x.done); openWorkout(id || t?.workout || 'A', { date: today(), taskId: t?.id }); },
    close: () => closeAllSheets(),
  });

}

function afterStart() {
  if (S().planV !== 8) { regenerateFuture(); update(st => { st.planV = 8; }, { silent: true }); }
  if (S().workV !== WORK_V) { importSchedule(WORK_TEXT, { replace: true }); update(st => { st.workV = WORK_V; }, { silent: true }); }
  ensureAdvent();
  const info = runCatchup();
  if (info && info.moved && info.moved.length) setTimeout(() => openCatchup(info), 900);
  checkProgress();
}
let hiddenAt = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hiddenAt = Date.now(); flush(); return; }
  scheduleReminders();
  if (hiddenAt && Date.now() - hiddenAt > 20 * 60e3 && S().settings.antiScroll && S().onboarded) setTimeout(openTempted, 300);
  hiddenAt = 0;
});

async function boot() {
  applyMotionPrefs(); setupSprings(); applyColors();
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener?.('change', applyMotionPrefs);
  buildShell(); startAssistantHooks();
  const hash = location.hash.slice(1); if (RENDER[hash]) ctx = { tab: hash };
  const start = () => { afterStart(); draw(true); scheduleReminders(); };
  const b = $('.boot'); if (b) { b.classList.add('out'); setTimeout(() => b.remove(), 500); }
  if (!S().onboarded) { draw(false); openOnboarding(() => { start(); }); } else start();
  registerSW();
  // minuit passé : nouveau jour
  let lastDay = today(); setInterval(() => { if (today() !== lastDay) { lastDay = today(); afterStart(); draw(false); } }, 30000);
}
window.addEventListener('error', e => console.error('app error', e.message));
boot();
