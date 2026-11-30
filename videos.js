// Écran « Vidéos » : production YouTube (colonnes) + banque d'idées
import { S, update } from './store.js';
import { h, openSheet, toast, segmented, confirmBox } from './ui.js';
import { icon, emptyArt } from './art.js';
import { STAGES, NETWORKS } from './data.js';
import { checkProgress, lastPublishedDays, getDay, toggleTask } from './engine.js';
import { today, addDays, dow, uid, longDate, cap, pd, shortDate, dstr, daysBetween } from './util.js';
import { flip, confetti, fireworks, sfx, buzz, springAnim, reduced } from './fx.js';
import { celebrate } from './ui.js';
import { openAdd, changed, navigate } from './sheets.js';
import { listenOnce, canListen } from './voice.js';

const nextSaturday = () => { const d = dow(today()); return addDays(today(), d === 6 ? 7 : (6 - d)); };
const FORMATS = ['Compilation', 'Trip report', 'Autre'];

export function renderVideos(root, ctx) {
  root.className = 'screen videos' + (ctx.enter ? ' enter' : ''); root.innerHTML = '';
  let idx = 0; const I = el => { el.style.setProperty('--i', idx++); return el; };
  const sub = ctx.sub || 'prod';
  root.append(I(h('header', { class: 'top' }, h('div', { class: 'who' }, h('div', {}, h('div', { class: 'kicker' }, 'Chaîne & réseaux'), h('h1', {}, sub === 'prod' ? 'Vidéos' : 'Idées'))))));
  root.append(I(segmented([{ v: 'prod', l: 'Production' }, { v: 'ideas', l: 'Idées' }], sub, v => navigate('videos', { sub: v }))));
  const body = h('div', { class: 'vbody' }); root.append(I(body));
  if (sub === 'prod') prod(body); else ideas(body, root);
}

// ---------- Production ----------
function prod(body) {
  const s = S(); const lp = lastPublishedDays();
  const now = new Date(); const month = v => v && new Date(v).getMonth() === now.getMonth() && new Date(v).getFullYear() === now.getFullYear();
  const made = s.videos.filter(v => month(v.editedAt) || month(v.publishedAt)).length; const goal = s.videoGoal;
  const C = 2 * Math.PI * 30;
  body.append(h('section', { class: 'card vhead' },
    h('div', { class: 'vring' }, h('svg', { viewBox: '0 0 76 76' }, h('circle', { cx: 38, cy: 38, r: 30, fill: 'none', stroke: 'var(--line)', 'stroke-width': 9 }), h('circle', { cx: 38, cy: 38, r: 30, fill: 'none', stroke: 'var(--c-edit)', 'stroke-width': 9, 'stroke-linecap': 'round', 'stroke-dasharray': C, 'stroke-dashoffset': C * (1 - Math.min(1, made / Math.max(1, goal))), transform: 'rotate(-90 38 38)' })), h('b', {}, `${made}`)),
    h('div', { class: 'grow' }, h('h3', {}, 'Vidéos montées ce mois'), h('p', { class: 'muted', style: { fontWeight: 700, fontSize: '14px' } }, `Objectif : ${goal}`),
      lp == null || lp > 7 ? h('p', { class: 'warnline' }, h('i', { html: icon('bell', 15) }), lp == null ? 'Aucune vidéo publiée enregistrée' : `Dernière vidéo il y a ${lp} jours`) : h('p', { class: 'okline' }, h('i', { html: icon('check', 15) }), `Dernière vidéo il y a ${lp} ${lp > 1 ? 'jours' : 'jour'}`)),
    h('div', { class: 'goalstep' }, h('button', { 'aria-label': 'Objectif moins', onclick: () => { update(st => { st.videoGoal = Math.max(1, st.videoGoal - 1); }); changed(); } }, '−'), h('button', { 'aria-label': 'Objectif plus', onclick: () => { update(st => { st.videoGoal = Math.min(12, st.videoGoal + 1); }); changed(); } }, '+'))));
  body.append(h('div', { class: 'sec-title' }, h('h2', {}, 'Pipeline'), h('button', { class: 'btn sm', onclick: () => openVideo(null), html: `${icon('plus')} Nouvelle vidéo` })));
  const board = h('div', { class: 'board' }); body.append(board);
  const draw = () => {
    board.innerHTML = '';
    STAGES.forEach((st, si) => {
      const vids = S().videos.filter(v => v.stage === si);
      const col = h('div', { class: 'col', 'data-s': si }, h('div', { class: 'colhead' }, h('b', {}, st.label), h('span', {}, String(vids.length))));
      vids.forEach(v => col.append(card(v, si)));
      if (!vids.length) col.append(h('div', { class: 'colempty' }, si === 0 ? 'Ajoute une idée' : '—'));
      board.append(col);
    });
  };
  const card = (v, si) => h('div', { class: 'vcard', 'data-id': v.id, 'data-t': 'edit', role: 'button', tabindex: 0, onclick: () => openVideo(v.id), onkeydown: e => { if (e.key === 'Enter') openVideo(v.id); } },
    h('b', {}, v.title), h('small', {}, `${v.format || 'Vidéo'}${v.target && si < 4 ? ' · sortie ' + shortDate(v.target) : ''}`),
    si < 4 ? h('button', { class: 'adv', 'aria-label': `Passer à l'étape ${STAGES[si + 1].label}`, onclick: e => { e.stopPropagation(); advance(v.id, board, draw); }, html: icon('right') }) : h('span', { class: 'pubmark', html: icon('check', 16) }));
  draw();
  if (!S().videos.length) body.insertBefore(h('div', { class: 'empty' }, h('span', { html: emptyArt('video') }), h('h3', {}, 'Aucune vidéo en cours'), h('p', {}, 'Ajoute ta prochaine vidéo : compilation ou trip report.')), board);
}

function advance(id, board, draw) {
  let published = false, edited = false;
  flip(board, () => {
    update(st => { const v = st.videos.find(x => x.id === id); if (!v || v.stage >= 4) return; v.stage++; if (v.stage >= 3 && !v.editedAt) { v.editedAt = Date.now(); edited = true; st.xp += 40; } if (v.stage === 4 && !v.publishedAt) { v.publishedAt = Date.now(); published = true; st.xp += 100; } }, { silent: true });
    draw();
  });
  sfx.pop(); buzz(15);
  const v = S().videos.find(x => x.id === id); const el = board.querySelector(`[data-id="${id}"]`);
  if (el) springAnim(el, [{ transform: 'scale(.9)' }, { transform: 'scale(1.05)', offset: .6 }, { transform: 'scale(1)' }], { kind: 'bounce' });
  if (edited) { confetti({ count: 40, colors: ['#8B5CF6', '#FFC21A', '#fff'] }); toast('Montage terminé : +40 points', { icon: 'clapper', type: 'edit' }); }
  if (published) {
    fireworks(); sfx.done();
    const d = getDay(today(), false); const t = d && d.tasks.find(x => x.tag === 'ytpub' && !x.done); if (t) toggleTask(today(), t.id, true);
    const p = checkProgress(); setTimeout(() => celebrate({ title: 'Vidéo publiée !', text: `« ${v.title} » est en ligne. +100 points.`, type: 'edit', ic: 'youtube' }), 500);
    p.newBadges.forEach((b, i) => setTimeout(() => celebrate({ title: b.name, text: b.desc, type: b.t, ic: b.icon }), 1400 + i * 400));
  } else if (edited) checkProgress();
  changed(true);
}

function openVideo(id) {
  const v = id ? S().videos.find(x => x.id === id) : null;
  const draft = v ? { ...v } : { title: '', format: 'Compilation', target: nextSaturday(), stage: 0, note: '' };
  openSheet({
    title: v ? 'Vidéo' : 'Nouvelle vidéo', cls: 'wide', build: (inner, api) => {
      const title = h('input', { class: 'input', placeholder: 'Titre de travail', value: draft.title }); title.oninput = () => draft.title = title.value;
      const fmts = h('div', { class: 'seg' }, ...FORMATS.map(f => h('button', { 'aria-pressed': String(draft.format === f), onclick: e => { draft.format = f; fmts.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.textContent === f))); } }, f)));
      const date = h('input', { class: 'input', type: 'date', value: draft.target || '' }); date.onchange = () => draft.target = date.value;
      const note = h('textarea', { class: 'input', placeholder: 'Notes : plans, musique, idées de miniature…' }); note.value = draft.note || ''; note.oninput = () => draft.note = note.value;
      const stages = h('div', { class: 'stagepick' }, ...STAGES.map((st, i) => h('button', { 'aria-pressed': String(draft.stage === i), disabled: v && v.stage === 4 && i < 4, onclick: () => { draft.stage = i; stages.querySelectorAll('button').forEach((b, j) => b.setAttribute('aria-pressed', String(j === i))); } }, st.label)));
      inner.append(h('div', { class: 'field' }, h('label', {}, 'Titre'), title), h('div', { class: 'field' }, h('label', {}, 'Format'), fmts), h('div', { class: 'field' }, h('label', {}, 'Étape'), stages), h('div', { class: 'field' }, h('label', {}, 'Date de sortie visée'), date), h('div', { class: 'field' }, h('label', {}, 'Notes'), note),
        h('div', { class: 'row' }, v ? h('button', { class: 'btn ghost grow', style: { color: 'var(--c-sport)' }, onclick: async () => { api.close(); update(st => { st.videos = st.videos.filter(x => x.id !== id); }); changed(); }, html: `${icon('trash')} Supprimer` }) : null,
          h('button', { class: 'btn grow', onclick: () => {
            if (!draft.title.trim()) { title.focus(); return toast('Donne un titre à ta vidéo', { icon: 'info' }); }
            let pub = false, edt = false;
            update(st => {
              if (v) { const x = st.videos.find(z => z.id === id); const old = x.stage; Object.assign(x, { title: draft.title.trim(), format: draft.format, target: draft.target, note: draft.note, stage: draft.stage }); if (x.stage >= 3 && !x.editedAt) { x.editedAt = Date.now(); edt = true; st.xp += 40; } if (x.stage === 4 && !x.publishedAt) { x.publishedAt = Date.now(); pub = true; st.xp += 100; } }
              else { const x = { id: uid(), title: draft.title.trim(), format: draft.format, target: draft.target, note: draft.note, stage: draft.stage, createdAt: Date.now() }; if (x.stage >= 3) { x.editedAt = Date.now(); } if (x.stage === 4) x.publishedAt = Date.now(); st.videos.unshift(x); }
            });
            api.close(); sfx.pop(); const p = checkProgress(); if (pub) { fireworks(); celebrate({ title: 'Vidéo publiée !', text: '+100 points', type: 'edit', ic: 'youtube' }); } p.newBadges.forEach(b => celebrate({ title: b.name, text: b.desc, type: b.t, ic: b.icon })); changed();
          }, html: `${icon('check')} Enregistrer` })));
      if (!v) setTimeout(() => title.focus(), 350);
    },
  });
}

// ---------- Idées ----------
function ideas(body, root) {
  let net = 'youtube', filter = 'all';
  const input = h('input', { class: 'input', placeholder: 'Une idée de vidéo ou de post…', 'aria-label': 'Nouvelle idée', enterkeyhint: 'done' });
  const mic = h('button', { class: 'iconbtn', 'aria-label': 'Dicter une idée', html: icon('mic'), onclick: () => { if (!canListen) return toast('Dictée indisponible ici', { icon: 'mic' }); mic.style.background = 'var(--c-sport)'; mic.style.color = '#fff'; listenOnce({ onInterim: t => { input.value = t; }, onFinal: t => { input.value = t; add(); }, onEnd: () => { mic.style.background = ''; mic.style.color = ''; } }); } });
  const nets = h('div', { class: 'netpick' }, ...Object.entries(NETWORKS).map(([k, n]) => h('button', { 'aria-pressed': String(k === net), 'data-n': k, onclick: () => { net = k; nets.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.n === k))); } }, h('i', { html: icon(n.icon, 16) }), n.label)));
  const list = h('div', { class: 'ideas' });
  const filters = h('div', { class: 'ass-chips' }, ...[['all', 'Tout'], ...Object.entries(NETWORKS).map(([k, n]) => [k, n.label])].map(([k, l]) => h('button', { class: 'chip', 'aria-pressed': String(k === filter), onclick: e => { filter = k; filters.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', 'false')); e.currentTarget.setAttribute('aria-pressed', 'true'); draw(); } }, l)));
  const add = () => { const v = input.value.trim(); if (!v) return input.focus(); update(st => { st.ideas.unshift({ id: uid(), net, text: v, at: Date.now() }); }, { silent: true }); input.value = ''; sfx.pop(); buzz(10); flip(list, draw); const first = list.querySelector('.idea'); first && springAnim(first, [{ transform: 'translateY(-16px) scale(.9)', opacity: 0 }, { transform: 'none', opacity: 1 }], { kind: 'pop' }); };
  input.addEventListener('keydown', e => { if (e.key === 'Enter') add(); });
  const surprise = h('button', { class: 'btn block', 'data-t': 'morning', onclick: roll, html: `${icon('dice')} Surprends-moi` });
  const stage = h('div', { class: 'roll hidden' });
  body.append(h('section', { class: 'card addidea' }, h('div', { class: 'row' }, h('div', { class: 'grow' }, input), mic, h('button', { class: 'btn sm', onclick: add, 'aria-label': 'Ajouter' }, 'Ajouter')), nets), surprise, stage, filters, list);
  function draw() {
    list.innerHTML = ''; const items = S().ideas.filter(i => filter === 'all' || i.net === filter);
    if (!items.length) { list.append(h('div', { class: 'empty' }, h('span', { html: emptyArt('idea') }), h('h3', {}, 'Aucune idée ici'), h('p', {}, 'Note tout ce qui te passe par la tête, tu trieras plus tard.'))); return; }
    items.forEach(i => { const n = NETWORKS[i.net] || NETWORKS.youtube; list.append(h('div', { class: 'idea', 'data-id': i.id, style: { '--nc': n.color } }, h('span', { class: 'nb', html: icon(n.icon, 20) }), h('div', { class: 'grow' }, h('b', {}, i.text), h('small', {}, n.label)), h('button', { class: 'btn soft sm', 'data-t': 'edit', onclick: () => plan(i) }, 'Planifier'), h('button', { class: 'iconbtn', style: { width: '38px', height: '38px', borderRadius: '13px' }, 'aria-label': 'Supprimer', onclick: () => { flip(list, () => { update(st => { st.ideas = st.ideas.filter(x => x.id !== i.id); }, { silent: true }); draw(); }); }, html: icon('trash', 18) }))); });
  }
  function plan(i) {
    const pre = { youtube: `Monter la vidéo ${i.text} 3 heures`, tiktok: `Tourner un TikTok ${i.text} 30 min`, insta: `Photo Instagram ${i.text} 15 min` }[i.net] || i.text;
    if (i.net === 'youtube' && !S().videos.some(v => v.title === i.text)) update(st => { st.videos.unshift({ id: uid(), title: i.text, format: /trip/i.test(i.text) ? 'Trip report' : /compil/i.test(i.text) ? 'Compilation' : 'Autre', target: nextSaturday(), stage: 0, note: '', createdAt: Date.now() }); }, { silent: true });
    openAdd({ text: pre });
  }
  function roll() {
    const items = S().ideas.filter(i => filter === 'all' || i.net === filter); if (!items.length) return toast('Ajoute d\'abord une idée', { icon: 'bulb' });
    stage.classList.remove('hidden'); stage.innerHTML = ''; const slot = h('div', { class: 'slot-roll' }); stage.append(slot); sfx.pop();
    const pick = items[Math.floor(Math.random() * items.length)]; let n = 0; const total = reduced() ? 1 : 14;
    const step = () => { const it = n < total ? items[Math.floor(Math.random() * items.length)] : pick; slot.textContent = it.text; slot.classList.toggle('final', n >= total); if (n < total) { sfx.tick(); buzz(5); n++; setTimeout(step, 50 + n * 12); } else { springAnim(slot, [{ transform: 'scale(.8)' }, { transform: 'scale(1)' }], { kind: 'bounce' }); confetti({ x: innerWidth / 2, y: innerHeight * .4, count: 30, power: 8 }); stage.append(h('button', { class: 'btn block coral', onclick: () => plan(pick), html: `${icon('calendar')} Planifier cette idée` })); } };
    step();
  }
  draw();
}
