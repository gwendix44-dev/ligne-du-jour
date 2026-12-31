// Icônes dessinées sur mesure (grille 24, trait arrondi) + illustrations ferroviaires
const P = {
  sun: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.6M12 18.9v2.6M2.5 12h2.6M18.9 12h2.6M5.3 5.3l1.9 1.9M16.8 16.8l1.9 1.9M18.7 5.3l-1.9 1.9M7.2 16.8l-1.9 1.9"/>',
  bowl: '<path d="M3.5 11h17a8.5 8.5 0 0 1-17 0z"/><path d="M8.5 3.5c-.9 1.4 1 2 0 3.5M12.5 3c-.9 1.4 1 2 0 3.5M16.5 3.5c-.9 1.4 1 2 0 3.5"/>',
  dumbbell: '<path d="M6.5 7v10M3.5 9.5v5M17.5 7v10M20.5 9.5v5M6.5 12h11"/>',
  clapper: '<rect x="3" y="9" width="18" height="11" rx="2.5"/><path d="M3.4 9 6 4l4.4 1.4L8 9M10.6 5.4 15 4l-2.4 5M15 4l4.6 1.2-2.2 3.8"/><path d="m10.5 12.8 4 2.2-4 2.2z" fill="currentColor"/>',
  heart: '<path d="M12 20.5s-8-4.7-8-10.6A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 8 2.3c0 5.9-8 10.6-8 10.6z"/>',
  code: '<path d="m8 7.5-4.5 4.5L8 16.5M16 7.5l4.5 4.5-4.5 4.5M13.6 5.5l-3.2 13"/>',
  tree: '<path d="M12 21v-6.5"/><path d="M12 14.5c-4.2 0-6.5-2.8-6.5-6.2a6.5 6.5 0 0 1 13 0c0 3.4-2.3 6.2-6.5 6.2z"/><path d="M12 17.5l2.5-2"/>',
  box: '<rect x="3.5" y="4" width="17" height="5" rx="1.5"/><path d="M5 9v9.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V9M10 13h4"/>',
  sliders: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  play: '<circle cx="12" cy="12" r="9"/><path d="m10.2 8.4 5.4 3.6-5.4 3.6z" fill="currentColor"/>',
  moon: '<path d="M20 14.3A8.6 8.6 0 0 1 9.7 4a8.6 8.6 0 1 0 10.3 10.3z"/><path d="M16 4.2v2.4M14.8 5.4h2.4"/>',
  train: '<rect x="4.5" y="3.5" width="15" height="14" rx="4"/><path d="M4.5 11h15M8.5 17.5l-2 3M15.5 17.5l2 3"/><circle cx="8.5" cy="14.2" r=".9" fill="currentColor"/><circle cx="15.5" cy="14.2" r=".9" fill="currentColor"/><path d="M9.5 6.7h5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  chat: '<path d="M4 5.5h16v10H9.5L5 19v-3.5H4z"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>',
  check: '<path d="m5 12.8 4.2 4.2L19 7.2"/>',
  chart: '<path d="M5 20V11M12 20V4M19 20v-6"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="3.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M18.5 5.5l-1.7 1.7M7.2 16.8l-1.7 1.7"/>',
  today: '<rect x="3.5" y="4.5" width="17" height="16" rx="4"/><path d="M3.5 9.5h17"/><path d="m9 15 2.2 2.2L15.5 13"/>',
  film: '<rect x="3" y="4.5" width="18" height="15" rx="3.5"/><path d="M8 4.5v15M16 4.5v15M3 9.5h5M3 14.5h5M16 9.5h5M16 14.5h5"/>',
  bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.2 1 2V16h5.2v-.2c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"/>',
  left: '<path d="m14.5 5.5-6.5 6.5 6.5 6.5"/>', right: '<path d="m9.5 5.5 6.5 6.5-6.5 6.5"/>', down: '<path d="m5.5 9.5 6.5 6.5 6.5-6.5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5.3l3.3 2"/>',
  timer: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.5 1.5M9.5 2.8h5M12 2.8v3.2"/>',
  x: '<path d="m6 6 12 12M18 6 6 18"/>',
  briefcase: '<rect x="3.5" y="7.5" width="17" height="12" rx="3"/><path d="M9 7.5V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1.5M3.5 13h17"/>',
  bolt: '<path d="M13 2.8 5.5 13.2h5.8L10.3 21.2 18.5 10.6h-5.9z"/>',
  star: '<path d="m12 3.2 2.7 5.6 6.1.8-4.5 4.2 1.2 6-5.5-3-5.5 3 1.2-6L3.2 9.6l6.1-.8z"/>',
  bed: '<path d="M3.5 18.5V6M3.5 14h17v4.5M20.5 14v-2.2a3 3 0 0 0-3-3H11.5V14"/><circle cx="7.3" cy="10.8" r="1.9"/>',
  camera: '<path d="M4 8.5h3l1.6-2.5h6.8L17 8.5h3a1 1 0 0 1 1 1V18a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9.5a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.3" r="3.6"/>',
  dice: '<rect x="3.5" y="3.5" width="17" height="17" rx="4.5"/><circle cx="8.5" cy="8.5" r="1.2" fill="currentColor"/><circle cx="15.5" cy="8.5" r="1.2" fill="currentColor"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/><circle cx="8.5" cy="15.5" r="1.2" fill="currentColor"/><circle cx="15.5" cy="15.5" r="1.2" fill="currentColor"/>',
  bell: '<path d="M6 16.5v-5a6 6 0 0 1 12 0v5l1.5 2h-15zM10 21h4"/>',
  download: '<path d="M12 4v11m0 0-4-4m4 4 4-4M4.5 19.5h15"/>',
  upload: '<path d="M12 15V4m0 0L8 8m4-4 4 4M4.5 19.5h15"/>',
  trash: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l.8 12.5h9.4L17.5 7M10 11v5M14 11v5"/>',
  pencil: '<path d="m4 20 1-4.2L16.3 4.5a2 2 0 0 1 2.8 0l.4.4a2 2 0 0 1 0 2.8L8.2 19z"/><path d="m14.5 6.3 3.2 3.2"/>',
  swap: '<path d="M4 8h14l-3.5-3.5M20 16H6l3.5 3.5"/>',
  phoneoff: '<rect x="7" y="3" width="10" height="18" rx="3"/><path d="M3.5 3.5l17 17"/>',
  trophy: '<path d="M7.5 4h9v5.5a4.5 4.5 0 0 1-9 0zM7.5 6H4.5c0 3 1 4.5 3.3 4.8M16.5 6h3c0 3-1 4.5-3.3 4.8M12 14v3.5M8.5 20.5h7M9.5 17.5h5v3h-5z"/>',
  list: '<path d="M8.5 6.5h12M8.5 12h12M8.5 17.5h12"/><circle cx="4.5" cy="6.5" r="1.2" fill="currentColor"/><circle cx="4.5" cy="12" r="1.2" fill="currentColor"/><circle cx="4.5" cy="17.5" r="1.2" fill="currentColor"/>',
  send: '<path d="M20.5 3.5 10 14M20.5 3.5l-6.5 17-4-6.5-6.5-4z"/>',
  speaker: '<path d="M4 9.5v5h3.5l5 4v-13l-5 4zM16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/>',
  skip: '<path d="m5 5.5 9 6.5-9 6.5zM18 5.5v13"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.6v.1"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  refresh: '<path d="M20 11.5A8 8 0 0 0 5.5 7M4 4v4h4M4 12.5A8 8 0 0 0 18.5 17M20 20v-4h-4"/>',
  flame: '<path d="M12 2.5c.6 3.2 5.5 5.5 5.5 11a5.5 5.5 0 0 1-11 0c0-2 .9-3.4 1.9-4.4.2 1.4 1 2.2 1.8 2.5C10 8.8 10.4 5.2 12 2.5z" fill="currentColor" stroke="none"/><path d="M12 21a2.8 2.8 0 0 1-2.8-2.9c0-1.6 1.6-2.4 2.8-4.4 1.2 2 2.8 2.8 2.8 4.4A2.8 2.8 0 0 1 12 21z" fill="#fff" stroke="none" opacity=".85"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
  note: '<path d="M6 3.5h9l3.5 3.5v13.5H6z"/><path d="M14.5 3.5V7.5h4M9 12h6M9 16h6"/>',
  pin: '<path d="M12 21s7-5.6 7-11a7 7 0 0 0-14 0c0 5.4 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  tiktok: '<path d="M14 3.5v11.2a3.7 3.7 0 1 1-3.7-3.7M14 3.5c.3 2.4 1.9 4 4.5 4.2"/>',
  insta: '<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17" cy="7" r=".9" fill="currentColor"/>',
  youtube: '<rect x="2.8" y="5.5" width="18.4" height="13" rx="4"/><path d="m10.2 9.2 4.6 2.8-4.6 2.8z" fill="currentColor"/>',
};
// types de tâche -> icône
export const TYPE_ICON = { morning: 'sun', meal: 'bowl', sport: 'dumbbell', edit: 'clapper', social: 'heart', project: 'code', walk: 'tree', tidy: 'box', chill: 'play', night: 'moon', travel: 'train', work: 'briefcase', busy: 'calendar' };

export function icon(name, size) {
  const s = size ? ` width="${size}" height="${size}"` : '';
  return `<svg viewBox="0 0 24 24"${s} fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || ''}</svg>`;
}

// Illustrations : trait fin, une seule épaisseur, ink + un point d'accent.
// Elles reprennent le motif de l'appli : la ligne verticale et ses stations.
const ST = 'style="stroke:var(--ink);stroke-width:1.75;stroke-linecap:round;stroke-linejoin:round;fill:none"';
const LN = 'style="stroke:var(--line-2);stroke-width:1.75;stroke-linecap:round;fill:none"';
const AC = 'style="fill:var(--accent)"';
const RG = 'style="fill:var(--bg);stroke:var(--ink);stroke-width:1.75"';
const TX = 'style="font:400 11px var(--f-mono);fill:var(--ink-3)"';

// Accueil : une journée vue comme un indicateur, trois stations passées, une en cours
export function hero() {
  const rows = [[22, '07:30', 70, 1], [52, '09:00', 92, 1], [82, '10:30', 58, 1], [112, '12:00', 84, 0], [142, '14:00', 66, 0]];
  const dots = rows.map(([y, t, w, d]) => `<text x="38" y="${y + 4}" text-anchor="end" ${TX}>${t}</text>` + (d ? `<circle cx="58" cy="${y}" r="5.5" ${AC}/>` : `<circle cx="58" cy="${y}" r="5" ${RG}/>`) + `<path d="M74 ${y}h${w}" ${d ? ST : LN}/>`).join('');
  return `<svg viewBox="0 0 200 164" role="img" aria-label="Une journée en cinq étapes, trois déjà faites"><path d="M58 22v90" style="stroke:var(--accent);stroke-width:2;stroke-linecap:round"/><path d="M58 112v30" ${LN}/>${dots}</svg>`;
}

// États vides : même langage, un motif par liste
export function emptyArt(kind) {
  const k = {
    day: `<path d="M50 20v80" ${LN} stroke-dasharray="1 7"/><circle cx="50" cy="26" r="5" ${RG}/><circle cx="50" cy="60" r="5" ${RG}/><circle cx="50" cy="94" r="5" ${RG}/><path d="M68 26h46M68 60h30M68 94h40" ${LN}/>`,
    video: `<rect x="30" y="24" width="100" height="58" rx="6" ${ST}/><path d="m72 41 20 12-20 12z" ${ST}/><path d="M30 98h100" ${LN}/><circle cx="62" cy="98" r="5" ${AC}/>`,
    idea: `<circle cx="42" cy="32" r="5" ${AC}/><circle cx="42" cy="62" r="5" ${RG}/><circle cx="42" cy="92" r="5" ${RG}/><path d="M60 32h58M60 62h44M60 92h52" ${ST}/>`,
  }[kind] || '';
  return `<svg viewBox="0 0 160 120" aria-hidden="true">${k}</svg>`;
}

// Silhouettes de séance : une ligne, pas de mascotte
export function buddy(kind = 'push') {
  const floor = `<path d="M10 106h140" ${LN}/>`;
  const head = (x, y) => `<circle cx="${x}" cy="${y}" r="8" ${ST}/>`;
  const k = {
    push: `<g class="bd-push">${head(36, 66)}<path d="M45 72 128 88M46 73v31M128 88l6 16" ${ST}/></g>${floor}`,
    plank: `<g class="bd-plank">${head(34, 72)}<path d="M43 78 128 86M44 79v25M30 104h22M128 86l8 18" ${ST}/></g>${floor}`,
    jump: `<g class="bd-jump">${head(80, 22)}<path d="M80 31v38M80 40 58 22M80 40l22-18M80 69 66 98M80 69l14 29" ${ST}/></g><ellipse class="bd-shadow" cx="80" cy="106" rx="20" ry="3" style="fill:var(--ink)"/>`,
    core: `<g class="bd-core">${head(60, 62)}<path d="M67 68 104 98M104 98l22-24M126 74l14 24M68 70l-8 6" ${ST}/></g>${floor}`,
  }[kind] || '';
  return `<svg viewBox="0 0 160 120" aria-hidden="true">${k}</svg>`;
}
