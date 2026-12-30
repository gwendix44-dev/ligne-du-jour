// Introduction animée (4 étapes)
import { S, update } from './store.js';
import { h } from './ui.js';
import { icon, hero } from './art.js';
import { fmt, parseHM, dstr, addDays, today } from './util.js';
import { askPermission, supported, permission, scheduleReminders } from './notify.js';
import { sfx, buzz, confetti } from './fx.js';

export function openOnboarding(done) {
  const ov = h('div', { class: 'onb', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Bienvenue' });
  const data = { name: S().name, wake: S().settings.wake, last: '' };
  let step = 0;
  const steps = [
    () => [h('div', { class: 'onb-art', html: hero ? hero() : '' }), h('h1', {}, 'Ta journée, heure par heure.'), h('p', {}, 'Un programme déjà prêt, des tâches à cocher, des rappels à l\'heure et une assistante vocale pour te remettre sur la voie.'), h('div', { class: 'field' }, h('label', {}, 'Ton prénom'), (() => { const i = h('input', { class: 'input', value: data.name, autocomplete: 'off', 'aria-label': 'Ton prénom' }); i.oninput = () => { data.name = i.value.trim() || 'Ouinon'; }; return i; })())],
    () => [h('div', { class: 'onb-ic', 'data-t': 'morning', html: icon('sun', 44) }), h('h1', {}, 'Tu te lèves à quelle heure ?'), h('p', {}, 'Tout le programme se cale là-dessus. Tu pourras le changer jour par jour.'), (() => { const i = h('input', { class: 'input big', type: 'time', 'aria-label': 'Heure de lever', value: fmt(data.wake) }); i.onchange = () => { data.wake = parseHM(i.value); }; return i; })()],
    () => [h('div', { class: 'onb-ic', 'data-t': 'edit', html: icon('youtube', 44) }), h('h1', {}, 'Ta dernière vidéo ?'), h('p', {}, 'Pour savoir si ça fait longtemps. Une vidéo par semaine, publiée le samedi.'), (() => { const i = h('input', { class: 'input big', type: 'date', 'aria-label': 'Date de la dernière vidéo', max: today() }); i.onchange = () => { data.last = i.value; }; return i; })(), h('button', { class: 'btn ghost sm', onclick: () => { data.last = ''; next(); } }, 'Je ne sais plus')],
    () => [h('div', { class: 'onb-ic', 'data-t': 'social', html: icon('bell', 44) }), h('h1', {}, 'Un rappel par tâche'), h('p', {}, supported() ? 'Autorise les notifications pour être prévenu à l\'heure de chaque créneau. Sur Android, installe aussi l\'appli sur l\'écran d\'accueil.' : 'Les notifications ne sont pas disponibles ici. Installe l\'appli depuis Chrome sur Android pour les activer.'),
      supported() && permission() === 'default' ? h('button', { class: 'btn block', onclick: async e => { const r = await askPermission(); e.currentTarget.textContent = r === 'granted' ? 'Rappels activés' : 'Refusé, tu pourras changer ça dans les réglages'; } }, 'Autoriser les rappels') : null],
  ];
  const dots = h('div', { class: 'onb-dots' }, ...steps.map(() => h('i')));
  const body = h('div', { class: 'onb-body' });
  const btn = h('button', { class: 'btn big', onclick: () => next() });
  function render(dir = 1) {
    body.innerHTML = ''; body.className = 'onb-body'; void body.offsetWidth; body.classList.add(dir > 0 ? 'in-r' : 'in-l');
    steps[step]().filter(Boolean).forEach(e => body.append(e));
    [...dots.children].forEach((d, i) => d.classList.toggle('on', i === step));
    btn.textContent = step === steps.length - 1 ? 'Commencer' : 'Continuer';
  }
  function next() {
    sfx.pop(); buzz(10);
    if (step < steps.length - 1) { step++; render(1); return; }
    update(st => {
      st.name = data.name; st.settings.wake = data.wake; st.onboarded = true;
      if (data.last) st.lastPublished = data.last;
      for (const k of Object.keys(st.days)) delete st.days[k];
    });
    confetti({ count: 60 });
    ov.classList.add('out'); setTimeout(() => { ov.remove(); done(); }, 420);
  }
  ov.append(dots, body, btn);
  document.body.append(ov); render();
}
