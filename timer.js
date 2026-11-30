// Minuteurs : concentration 25/5, « juste 2 minutes », défi 5 min, séance de sport guidée
import { h, rollDigits, toast, celebrate } from './ui.js';
import { icon, buddy } from './art.js';
import { S, update } from './store.js';
import { buzz, sfx, confetti, springAnim, typeColors, reduced } from './fx.js';
import { EXERCISES, WORKOUTS, buildWorkout } from './data.js';
import { toggleTask, checkProgress, addTask, getDay, findSlot } from './engine.js';
import { today, nowMin, pad, fmtDur } from './util.js';
import { notifyNow } from './notify.js';

const C = 2 * Math.PI * 112;
let active = null;

function overlay(type) {
  const ring = h('svg', { viewBox: '0 0 260 260', class: 'tm-ring', 'aria-hidden': 'true' },
    h('circle', { cx: 130, cy: 130, r: 112, fill: 'none', stroke: 'color-mix(in oklab,var(--c) 22%,#fffdf8)', 'stroke-width': 18 }),
    h('circle', { class: 'arc', cx: 130, cy: 130, r: 112, fill: 'none', stroke: 'var(--c)', 'stroke-width': 18, 'stroke-linecap': 'round', 'stroke-dasharray': C, 'stroke-dashoffset': 0, transform: 'rotate(-90 130 130)' }));
  const digits = rollDigits('00:00');
  const dwrap = h('div', { class: 'tm-digits' }, digits);
  const label = h('div', { class: 'tm-label' }), sub = h('div', { class: 'tm-sub' }), stage = h('div', { class: 'tm-stage' });
  const ctrl = h('div', { class: 'tm-ctrl' });
  const close = h('button', { class: 'iconbtn', 'aria-label': 'Fermer', html: icon('x') });
  const ov = h('div', { class: 'timer-ov', 'data-t': type || 'project', role: 'dialog', 'aria-modal': 'true' },
    h('div', { class: 'tm-top' }, close, label),
    h('div', { class: 'tm-body' }, stage, h('div', { class: 'tm-dial' }, ring, dwrap), sub), ctrl);
  document.body.append(ov);
  springAnim(ov, [{ opacity: 0, transform: 'scale(1.04)' }, { opacity: 1, transform: 'none' }], { kind: 'soft' });
  return { ov, arc: ring.querySelector('.arc'), digits, label, sub, stage, ctrl, close };
}
let wakeLock = null;
async function lockScreen() { try { if ('wakeLock' in navigator) wakeLock = await navigator.wakeLock.request('screen'); } catch { } }
function unlock() { try { wakeLock && wakeLock.release(); } catch { } wakeLock = null; }
const mmss = s => `${pad(Math.floor(s / 60))}:${pad(Math.max(0, Math.floor(s % 60)))}`;

// Moteur : décompte basé sur l'heure réelle (survit aux ralentis de l'onglet)
function countdown(ui, secs, onEnd, { onTick } = {}) {
  let end = Date.now() + secs * 1000, paused = false, left = secs, raf = 0, lastShown = '';
  const frame = () => {
    if (!paused) left = Math.max(0, (end - Date.now()) / 1000);
    const txt = mmss(Math.ceil(left)); if (txt !== lastShown) { ui.digits.set(txt); lastShown = txt; onTick && onTick(Math.ceil(left)); }
    ui.arc.style.strokeDashoffset = C * (1 - left / secs);
    if (left <= 0 && !paused) { cancelAnimationFrame(raf); onEnd(); return; }
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  return {
    pause() { paused = true; }, resume() { if (!paused) return; paused = false; end = Date.now() + left * 1000; },
    toggle() { paused ? this.resume() : this.pause(); return paused; },
    add(s) { end += s * 1000; left += s; }, stop() { cancelAnimationFrame(raf); }, get paused() { return paused; }, get left() { return left; },
  };
}
const ctrlBtn = (ic, label, fn, cls = '') => h('button', { class: 'tm-btn ' + cls, onclick: fn, 'aria-label': label }, h('span', { html: icon(ic) }), h('b', {}, label));

// ---------- Concentration 25 / 5 ----------
export function openFocus({ task, date, mode = 'focus', onDone } = {}) {
  if (active) return; const type = task?.type || 'project';
  const ui = overlay(type); active = ui; lockScreen();
  const cfg = mode === 'breath' ? { work: 60, rest: 0, name: 'Respiration' } : mode === 'quick' ? { work: 120, rest: 0, name: 'Juste 2 minutes' } : mode === 'challenge' ? { work: 300, rest: 0, name: 'Défi de 5 minutes' } : { work: 25 * 60, rest: 5 * 60, name: 'Concentration' };
  let cycle = 1, cd, phase = 'work';
  const end = () => { cd && cd.stop(); unlock(); active = null; ui.ov.remove(); };
  ui.close.onclick = () => { if (cd && cd.left > 5 && phase === 'work' && mode === 'focus') { toast('Minuteur arrêté', { icon: 'timer' }); } end(); };
  const breathe = () => { ui.stage.innerHTML = ''; ui.stage.append(h('div', { class: 'breathe' }, h('i'), h('i'), h('i'))); };
  const startWork = () => {
    phase = 'work'; ui.stage.innerHTML = ''; ui.stage.append(h('div', { class: 'tm-task' }, h('span', { class: 'ico', html: icon(task ? ({ edit: 'clapper', sport: 'dumbbell', project: 'code' }[type] || 'timer') : 'timer') }), h('b', {}, task ? task.title : cfg.name)));
    ui.label.textContent = mode === 'focus' ? `Concentration · cycle ${cycle}` : cfg.name;
    ui.sub.textContent = mode === 'breath' ? 'Inspire 4 secondes, expire 6 secondes.' : mode === 'quick' ? 'Juste deux minutes. Après, tu décides.' : mode === 'challenge' ? 'Cinq minutes chrono, sans téléphone.' : 'Un seul sujet. Le téléphone reste face cachée.';
    if (mode === 'breath') breathe();
    cd = countdown(ui, cfg.work, workDone);
    ui.ctrl.innerHTML = ''; ui.ctrl.append(
      ctrlBtn('pause', 'Pause', e => { const p = cd.toggle(); e.currentTarget.querySelector('b').textContent = p ? 'Reprendre' : 'Pause'; e.currentTarget.querySelector('span').innerHTML = icon(p ? 'play' : 'pause'); }, 'main'),
      ctrlBtn('skip', 'Terminer', () => { cd.stop(); workDone(); }));
  };
  const workDone = () => {
    sfx.end(); buzz([30, 60, 30]);
    if (document.hidden) notifyNow('Minuteur terminé', mode === 'focus' ? 'Cycle terminé : prends ta pause récompense.' : 'Temps écoulé !');
    if (mode === 'quick') {
      update(st => { st.counters.twoMin++; });
      ui.stage.innerHTML = ''; ui.ctrl.innerHTML = ''; ui.label.textContent = 'Bien joué';
      ui.sub.textContent = 'Le plus dur, c\'est de commencer. Tu continues avec un cycle de 25 minutes ?';
      ui.digits.set('00:00'); confetti({ count: 50 });
      ui.ctrl.append(ctrlBtn('bolt', 'Continuer (25 min)', () => { end(); openFocus({ task, date, mode: 'focus' }); }, 'main'), ctrlBtn('check', 'C\'est bon', () => { end(); }));
      return;
    }
    if (mode === 'challenge' || mode === 'breath') { end(); onDone && onDone(); return; }
    update(st => { st.focus.cycles++; st.focus.minutes += 25; st.xp += 15; });
    confetti({ count: 60 }); const p = checkProgress(); p.newBadges.forEach(b => toast('Badge : ' + b.name, { icon: b.icon }));
    // pause récompense
    phase = 'rest'; ui.label.textContent = 'Pause récompense'; ui.sub.textContent = 'Lève-toi, bois de l\'eau, regarde par la fenêtre. Pas de scroll.'; breathe();
    cd = countdown(ui, cfg.rest, () => { sfx.end(); buzz([40, 80, 40]); cycle++; startWork(); });
    ui.ctrl.innerHTML = ''; ui.ctrl.append(ctrlBtn('skip', 'Passer la pause', () => { cd.stop(); cycle++; startWork(); }, 'main'), ctrlBtn('x', 'Arrêter', end));
  };
  startWork();
}

// ---------- Séance de sport guidée ----------
export function openWorkout(id, { date = today(), taskId } = {}) {
  if (active) return; const w = WORKOUTS[id]; if (!w) return;
  const steps = buildWorkout(id); const total = steps.reduce((a, s) => a + s.secs, 0);
  const ui = overlay('sport'); active = ui; lockScreen();
  let i = 0, cd; const done = () => { cd && cd.stop(); unlock(); active = null; ui.ov.remove(); };
  ui.close.onclick = done;
  const bar = h('div', { class: 'wk-bar' }, h('i')); ui.ov.querySelector('.tm-top').append(bar);
  const bi = bar.firstChild;
  const show = () => {
    const s = steps[i]; const ex = EXERCISES[s.ex]; const rest = s.kind === 'rest';
    ui.ov.classList.toggle('rest', rest);
    ui.label.textContent = `${w.name} · ${s.label}`;
    ui.stage.innerHTML = '';
    ui.stage.append(rest ? h('div', { class: 'breathe small' }, h('i'), h('i')) : h('div', { class: 'bud bud-' + ex.kind, html: buddy(ex.kind) }),
      h('h2', { class: 'wk-name' }, rest ? 'Repos' : ex.name),
      h('p', { class: 'wk-tip' }, rest ? `Ensuite : ${EXERCISES[s.next || s.ex].name}` : ex.tip));
    ui.sub.textContent = `Étape ${i + 1} sur ${steps.length}`;
    let elapsedBefore = steps.slice(0, i).reduce((a, x) => a + x.secs, 0);
    bi.style.transform = `scaleX(${elapsedBefore / total})`;
    if (!rest) { sfx.pop(); buzz(20); }
    cd = countdown(ui, s.secs, next, { onTick: left => { if (left <= 3 && left > 0) { sfx.tick(); } bi.style.transform = `scaleX(${(elapsedBefore + s.secs - left) / total})`; } });
  };
  const next = () => { cd.stop(); i++; if (i >= steps.length) return finish(); show(); };
  const finish = () => {
    sfx.done(); buzz([40, 80, 40, 80, 120]);
    update(st => { st.workoutsDone = (st.workoutsDone || 0) + 1; });
    let tid = taskId; const d = getDay(date);
    let t = d && (d.tasks.find(x => x.id === tid) || d.tasks.find(x => x.tag === 'sport' && !x.done));
    if (!t && d) { const sl = findSlot(d.tasks, 30, 6 * 60, 1440, Math.max(nowMin(), 6 * 60), true); t = addTask(date, { title: 'Séance : ' + w.name, type: 'sport', start: sl ?? 14 * 60, dur: 30, imp: true, extra: { tag: 'sport' } }); }
    if (t && !t.done) toggleTask(date, t.id, true);
    const p = checkProgress();
    ui.stage.innerHTML = ''; ui.ctrl.innerHTML = ''; ui.label.textContent = 'Séance terminée';
    ui.stage.append(h('div', { class: 'bud bud-jump', html: buddy('jump') }), h('h2', { class: 'wk-name' }, 'Bravo, c\'est fait'), h('p', { class: 'wk-tip' }, `${w.name} : ${fmtDur(Math.round(total / 60))} d'effort. Bois de l'eau et étire-toi.`));
    ui.digits.set('00:00'); ui.arc.style.strokeDashoffset = 0; ui.sub.textContent = '';
    confetti({ count: 100, power: 14, colors: typeColors('sport') }); bi.style.transform = 'scaleX(1)';
    ui.ctrl.append(ctrlBtn('check', 'Terminer', () => { done(); p.newBadges.forEach(b => setTimeout(() => celebrate({ title: b.name, text: b.desc, type: b.t, ic: b.icon }), 200)); document.dispatchEvent(new CustomEvent('data-changed')); }, 'main'));
  };
  ui.ctrl.append(ctrlBtn('pause', 'Pause', e => { const p = cd.toggle(); e.currentTarget.querySelector('b').textContent = p ? 'Reprendre' : 'Pause'; e.currentTarget.querySelector('span').innerHTML = icon(p ? 'play' : 'pause'); }, 'main'), ctrlBtn('skip', 'Suivant', next));
  show();
}
