// État de l'appli : tout reste en local (localStorage). Aucun serveur, aucun compte.
import { today, debounce } from './util.js';
import { SEED_IDEAS } from './data.js';
import { uid } from './util.js';

const KEY = 'ligne-du-jour.v1';

export const defaultSettings = () => ({
  wake: 540, bed: 1440, sportDays: [1, 3, 5, 0],
  insta1: 'Train', insta2: 'Avion', advent: true, lunch: false, tidy: false, durations: { projet: 30, douche: 20, bkf: 15, gouter: 10, diner: 30, prep: 5, sortie: 60, sport: 30, lunch: 45 },
  notif: true, notifTypes: {}, spoken: false, sound: true, haptics: true, motion: 'auto',
  geminiKey: '', model: 'gemini-flash-latest', voiceURI: '', rate: 1.02, pitch: 1.12,
  colors: {}, theme: 'auto', antiScroll: true, assistantName: 'Lia', muted: false,
});
const fresh = () => ({
  v: 1, createdAt: today(), name: 'Ouinon', onboarded: false,
  settings: defaultSettings(),
  days: {}, xp: 0, badges: {}, videos: [], ideas: SEED_IDEAS.map(i => ({ id: uid(), ...i, at: Date.now() })),
  sleep: {}, challenges: {}, focus: { cycles: 0, minutes: 0 }, weeklyGoals: {}, counters: { resisted: 0, scrolled: 0, twoMin: 0 },
  videoGoal: 4, lastPublished: null, lastOpen: Date.now(), lastCatchup: null, bestStreak: 0, chat: [], dismissed: {}, profile: {}, trips: [], body: { poids: [], taille: [], water: {} },
});

let state;
try {
  const raw = localStorage.getItem(KEY);
  state = raw ? JSON.parse(raw) : fresh();
  const f = fresh();
  for (const k of Object.keys(f)) if (state[k] === undefined) state[k] = f[k];
  state.settings = { ...defaultSettings(), ...state.settings };
  state.settings.durations = { ...defaultSettings().durations, ...(state.settings.durations || {}) };
  if (state.settings.insta1 === 'Compte 1') state.settings.insta1 = 'Train';
  if (state.settings.insta2 === 'Compte 2') state.settings.insta2 = 'Avion';
  state.counters = { ...f.counters, ...state.counters };
  state.focus = { ...f.focus, ...state.focus };
} catch (e) { console.warn('Données illisibles, nouvel état', e); state = fresh(); }

const subs = new Set();
const persist = debounce(() => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { console.warn('Sauvegarde impossible', e); } }, 250);

export const S = () => state;
export function update(fn, { silent = false } = {}) { fn(state); persist(); if (!silent) subs.forEach(f => f(state)); }
export const on = fn => { subs.add(fn); return () => subs.delete(fn); };
export function flush() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { } }
export function exportData() { return JSON.stringify(state, null, 1); }
export function importData(json) {
  const d = JSON.parse(json);
  if (!d || typeof d !== 'object' || !d.days || !d.settings) throw new Error('Fichier invalide');
  state = { ...fresh(), ...d, settings: { ...defaultSettings(), ...d.settings } };
  flush(); subs.forEach(f => f(state));
}
export function resetAll() { state = fresh(); flush(); location.reload(); }
addEventListener('pagehide', flush);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
