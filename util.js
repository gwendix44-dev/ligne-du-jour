// Utilitaires : dates, temps (en minutes depuis minuit), formats français
export const pad = n => String(n).padStart(2, '0');
export const dstr = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const pd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (s, n) => { const d = pd(s); d.setDate(d.getDate() + n); return dstr(d); };
export const dow = s => pd(s).getDay(); // 0 = dimanche
export const epochDay = s => { const d = pd(s); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); };
export const nowMin = () => { const n = new Date(); return n.getHours() * 60 + n.getMinutes() + n.getSeconds() / 60; };
export const today = () => dstr();
export const weekStart = s => { const w = (dow(s) + 6) % 7; return addDays(s, -w); }; // lundi
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
export const fmt = m => { m = Math.round(m); if (m >= 1440) m -= 1440; return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`; };
export const fmtDur = m => m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? pad(m % 60) : ''}`;
export const parseHM = s => { const [h, m] = String(s).split(':').map(Number); return (h || 0) * 60 + (m || 0); };
export const DAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
export const DAYS_S = ['dim', 'lun', 'mar', 'mer', 'jeu', 'ven', 'sam'];
export const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
export const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
export const longDate = s => { const d = pd(s); return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`; };
export const shortDate = s => { const d = pd(s); return `${DAYS_S[d.getDay()]} ${d.getDate()}`; };
export const daysBetween = (a, b) => epochDay(b) - epochDay(a);
export const weekKey = s => weekStart(s);
export const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
export const rnd = a => a[Math.floor(Math.random() * a.length)];
export const seeded = (str) => { let h = 2166136261; for (const c of str) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 100000) / 100000; }; };
export const plural = (n, s, p) => n > 1 ? (p || s + 's') : s;
export const greeting = () => { const h = new Date().getHours(); return h < 5 ? 'Bonne nuit' : h < 12 ? 'Bonjour' : h < 18 ? 'Bonjour' : 'Bonsoir'; };
