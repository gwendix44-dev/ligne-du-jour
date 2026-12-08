// Notifications : un rappel par tâche. Limite honnête : une PWA ne peut pas garantir
// des rappels ponctuels si Android économise la batterie ou si l'appli est fermée.
import { S } from './store.js';
import { addDays, today, nowMin, fmt, dow } from './util.js';
import { getDay } from './engine.js';
import { TYPES } from './data.js';

let reg = null, timers = [];
export async function registerSW() {
  if (!('serviceWorker' in navigator)) return null;
  try { const had = !!navigator.serviceWorker.controller; let rl = false; navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !rl) { rl = true; location.reload(); } }); reg = await navigator.serviceWorker.register('sw.js'); document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => { }); }); await navigator.serviceWorker.ready; } catch (e) { console.warn('SW', e); }
  return reg;
}
export const supported = () => 'Notification' in window && 'serviceWorker' in navigator;
export const permission = () => ('Notification' in window ? Notification.permission : 'unsupported');
export async function askPermission() {
  if (!('Notification' in window)) return 'unsupported';
  const r = await Notification.requestPermission(); scheduleReminders(); return r;
}
export async function notifyNow(title, body, opts = {}) {
  if (permission() !== 'granted') return;
  try { const r = reg || await navigator.serviceWorker.ready; r.showNotification(title, { body, icon: 'icon-192.png', badge: 'icon-192.png', vibrate: [120, 60, 120], ...opts }); } catch { }
}
const hasTrigger = () => typeof window.TimestampTrigger === 'function' && reg && 'showTrigger' in Notification.prototype;

function fire(task, when, tag, speakNow) {
  const title = `${fmt(task.start)} · ${task.title}`;
  const body = task.note || `${task.dur} min. C'est le moment.`;
  if (hasTrigger()) {
    try { reg.showNotification(title, { body, tag, icon: 'icon-192.png', badge: 'icon-192.png', vibrate: [120, 60, 120], showTrigger: new TimestampTrigger(when) }); return; } catch { }
  }
  const delay = when - Date.now(); if (delay < 0 || delay > 2 ** 31 - 1) return;
  timers.push(setTimeout(async () => {
    const t = task; // l'état peut avoir changé : on relit
    notifyNow(title, body, { tag });
    if (S().settings.spoken && document.visibilityState === 'visible') { const v = await import('./voice.js'); v.speakTask(t); }
  }, delay));
}

export function scheduleReminders() {
  timers.forEach(clearTimeout); timers = [];
  const st = S().settings;
  if (!st.notif || permission() !== 'granted') return;
  const nowTs = Date.now();
  for (const date of [today(), addDays(today(), 1)]) {
    const d = getDay(date, date === today()) || null; if (!d) continue;
    const [y, m, dd] = date.split('-').map(Number);
    for (const t of d.tasks) {
      if (t.done || st.notifTypes[t.type] === false) continue;
      const when = new Date(y, m - 1, dd, 0, 0, 0).getTime() + t.start * 60000;
      if (when <= nowTs + 5000) continue;
      fire(t, when, 'task-' + t.id);
    }
    // jeudi soir : montage non terminé avant la sortie du samedi
    if (dow(date) === 4) {
      const mt = d.tasks.find(x => x.tag === 'montage' && !x.done);
      const when = new Date(y, m - 1, dd, 20, 30).getTime();
      if (mt && when > nowTs) fire({ start: 20 * 60 + 30, title: 'Montage pas fini ?', note: 'La vidéo sort samedi : termine l\'export ce soir ou demain.', dur: 0 }, when, 'thu-' + date);
    }
  }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') scheduleReminders(); });
